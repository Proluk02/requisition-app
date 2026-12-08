<?php

namespace App\Console\Commands;

use App\Models\PaymentRequest;
use App\Models\Requisition;
use App\Models\User;
use App\Notifications\AdminDailyGlobalReportNotification;
use App\Notifications\DailyWorkflowReportNotification;
use Illuminate\Console\Command;

class SendDailyWorkflowDigest extends Command
{
    protected $signature = 'requisitions:send-daily-digest';

    protected $description = 'Envoie à 07h00 chaque situation individuelle aux utilisateurs et un rapport global complet avec copie à l’Admin.';

    public function handle(): int
    {
        $since = now()->subDay();
        $reportDate = now()->format('d/m/Y');

        $users = User::query()
            ->where('status', 'active')
            ->whereNotNull('email')
            ->with('roles')
            ->get();

        $sent = 0;
        $dispatchLog = [];

        // 1. Rapports individuels pour chaque collaborateur (hors Admin technique qui reçoit le rapport global ci-dessous)
        foreach ($users as $user) {
            if ($user->hasRole('admin') || $user->role === 'admin') {
                continue;
            }

            $pending = $this->getPendingForUser($user);
            $approvedUpdates = $this->getSituationUpdatesForUser($user, $since);
            $prSummary = $this->getPaymentRequestsSummaryForUser($user, $since);

            if (empty($pending) && empty($approvedUpdates) && empty($prSummary)) {
                continue;
            }

            $roleLabel = $this->formatRoleLabel($user);

            $user->notify(new DailyWorkflowReportNotification(
                recipientName: $user->name,
                roleLabel: $roleLabel,
                pendingRequisitions: $pending,
                approvedUpdates: $approvedUpdates,
                paymentRequestsSummary: $prSummary,
                reportDate: $reportDate
            ));

            $refs = collect($pending)
                ->merge($approvedUpdates)
                ->pluck('numero')
                ->merge(collect($prSummary)->pluck('voucher_number'))
                ->filter()
                ->unique()
                ->values()
                ->implode(', ');

            $dispatchLog[] = [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $roleLabel,
                'pending_count' => count($pending),
                'updates_count' => count($approvedUpdates),
                'pr_count' => count($prSummary),
                'references' => $refs,
            ];

            $sent++;
        }

        // 2. Rapport Global + Copie des envois pour tous les Admins actifs
        $admins = $users->filter(fn (User $u) => $u->hasRole('admin') || $u->role === 'admin');

        if ($admins->isNotEmpty()) {
            $globalData = $this->buildAdminGlobalReportData($since);

            foreach ($admins as $admin) {
                $admin->notify(new AdminDailyGlobalReportNotification(
                    adminName: $admin->name,
                    reportDate: $reportDate,
                    globalStats: $globalData['stats'],
                    delayedRequisitions: $globalData['delayed'],
                    allPendingRequisitions: $globalData['pending'],
                    treatedRequisitions24h: $globalData['treated24h'],
                    paymentRequestsSummary: $globalData['paymentRequests'],
                    dispatchLog: $dispatchLog
                ));
                $sent++;
            }
        }

        $this->info("{$sent} rapport(s) quotidien(s) envoyé(s) avec succès (dont ".$admins->count().' rapport(s) global(aux) Admin).');

        return self::SUCCESS;
    }

    private function buildAdminGlobalReportData($since): array
    {
        $terminalStatuses = ['completed', 'decaisse', 'cloture', 'rejetee', 'archived_unprocessed'];

        $allActiveRequisitions = Requisition::with('user:id,name')
            ->where('is_archived', false)
            ->orderByDesc('is_urgent')
            ->orderBy('created_at')
            ->get();

        $pendingModels = $allActiveRequisitions
            ->filter(fn (Requisition $r) => ! in_array($r->status, $terminalStatuses, true));

        $delayedModels = $pendingModels
            ->filter(fn (Requisition $r) => $r->updated_at && $r->updated_at->diffInHours(now()) >= 48);

        $treated24hModels = $allActiveRequisitions
            ->filter(fn (Requisition $r) => $r->updated_at && $r->updated_at->gte($since) && ! in_array($r->status, ['draft', 'urgent_direction'], true))
            ->sortByDesc('updated_at');

        $prModels = PaymentRequest::with(['requisition:id,numero_requisition,nature_requisition', 'project:id,name'])
            ->where(function ($q) use ($since) {
                $q->where('is_locked', false)
                    ->orWhere('updated_at', '>=', $since);
            })
            ->orderByDesc('updated_at')
            ->get();

        $delayed = $delayedModels->map(function (Requisition $r) {
            $row = $this->formatRequisitionRow($r);
            $hours = (int) $r->updated_at->diffInHours(now());
            $days = intdiv($hours, 24);
            $remHours = $hours % 24;
            $row['retard'] = $days > 0 ? "{$days}j {$remHours}h" : "{$hours}h";

            return $row;
        })->values()->all();

        $pending = $pendingModels->map(fn (Requisition $r) => $this->formatRequisitionRow($r))->values()->all();
        $treated24h = $treated24hModels->map(fn (Requisition $r) => $this->formatRequisitionRow($r))->values()->all();

        $paymentRequests = $prModels->map(function (PaymentRequest $pr) {
            $isOverdue = ! $pr->is_locked && $pr->draft_deadline_at && $pr->draft_deadline_at->isPast();

            return [
                'voucher_number' => $pr->voucher_number,
                'requisition_numero' => $pr->requisition?->numero_requisition ?? '—',
                'projet' => $pr->project?->name ?? '—',
                'payable_to' => $pr->payable_to_name,
                'montant' => number_format((float) $pr->total_amount, 2, ',', ' ').' '.($pr->currency === 'FC' ? 'CDF' : $pr->currency),
                'is_locked' => (bool) $pr->is_locked,
                'is_overdue' => (bool) $isOverdue,
                'statut' => $pr->is_locked
                    ? 'Validé & Verrouillé'
                    : ($isOverdue ? 'Brouillon HORS DÉLAI' : 'Brouillon en cours'),
            ];
        })->values()->all();

        return [
            'stats' => [
                'pending_count' => count($pending),
                'delayed_count' => count($delayed),
                'treated_24h_count' => count($treated24h),
                'pr_count' => count($paymentRequests),
            ],
            'delayed' => $delayed,
            'pending' => $pending,
            'treated24h' => $treated24h,
            'paymentRequests' => $paymentRequests,
        ];
    }

    private function getPendingForUser(User $user): array
    {
        $matched = collect();

        if ($user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('dso')) {
            $matched = $matched->merge(
                Requisition::with('user:id,name')
                    ->where('is_archived', false)
                    ->where('user_id', $user->id)
                    ->where('status', 'returned_to_beneficiary')
                    ->get()
            );
        }

        $pmProjectId = $this->resolveProjectManagerProjectId($user);
        if ($pmProjectId !== null && $user->canActAsRole('project_manager', $pmProjectId)) {
            $pmItems = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where('project_id', $pmProjectId)
                ->where(function ($q) {
                    $q->whereIn('status', [
                        'draft',
                        'urgent_direction',
                        'returned_to_project_manager',
                        'returned_to_finance',
                        'returned_to_admin_manager',
                        'returned_to_urgent_initiator',
                    ])->orWhere(function ($prQ) {
                        $prQ->whereRaw('LOWER(TRIM(nature_requisition)) = ?', ['service'])
                            ->whereIn('status', ['ready_for_payment_request', 'pr_draft']);
                    });
                })
                ->get();

            $matched = $matched->merge($pmItems);
        }

        if ($user->canActAsRole('finance')) {
            $matched = $matched->merge(
                Requisition::with('user:id,name')
                    ->where('is_archived', false)
                    ->where('status', 'visa_mp')
                    ->get()
            );
        }

        if ($user->canActAsRole('admin_manager')) {
            $pamProjectId = $user->managedPamProjectId();
            $matched = $matched->merge(
                Requisition::with('user:id,name')
                    ->where('is_archived', false)
                    ->whereIn('status', ['visa_pam', 'controle_finance'])
                    ->when($pamProjectId, fn ($q) => $q->where('project_id', '!=', $pamProjectId))
                    ->get()
            );
        }

        if ($user->canApproveAsDirector()) {
            $matched = $matched->merge(
                Requisition::with('user:id,name')
                    ->where('is_archived', false)
                    ->where('status', 'visa_admin')
                    ->get()
            );
        }

        if ($user->canActAsRole('purchaser')) {
            $matched = $matched->merge(
                Requisition::with('user:id,name')
                    ->where('is_archived', false)
                    ->whereRaw('LOWER(TRIM(nature_requisition)) = ?', ['achat'])
                    ->whereIn('status', ['ready_for_payment_request', 'pr_draft'])
                    ->get()
            );
        }

        return $matched
            ->unique('id')
            ->sortBy([
                ['is_urgent', 'desc'],
                ['created_at', 'asc'],
            ])
            ->map(fn (Requisition $r) => $this->formatRequisitionRow($r))
            ->values()
            ->all();
    }

    private function getSituationUpdatesForUser(User $user, $since): array
    {
        $matched = collect();

        if ($user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('dso')) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where('user_id', $user->id)
                ->where(function ($q) use ($since) {
                    $q->whereIn('status', [
                        'draft',
                        'urgent_direction',
                        'visa_mp',
                        'visa_pam',
                        'controle_finance',
                        'visa_admin',
                        'ready_for_payment_request',
                        'pr_draft',
                    ])->orWhere(function ($done) use ($since) {
                        $done->whereIn('status', ['completed', 'decaisse', 'cloture'])
                            ->where('updated_at', '>=', $since);
                    });
                })
                ->get();

            $matched = $matched->merge($items);
        }

        $pmProjectId = $this->resolveProjectManagerProjectId($user);
        if ($pmProjectId !== null && ($user->hasRole('project_manager') || $user->canActAsRole('project_manager', $pmProjectId))) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where('project_id', $pmProjectId)
                ->where(function ($q) use ($since) {
                    $q->whereIn('status', [
                        'visa_mp',
                        'visa_pam',
                        'controle_finance',
                        'visa_admin',
                        'ready_for_payment_request',
                        'pr_draft',
                    ])->orWhere(function ($done) use ($since) {
                        $done->whereIn('status', ['completed', 'decaisse', 'cloture'])
                            ->where('updated_at', '>=', $since);
                    });
                })
                ->get();

            $matched = $matched->merge($items);
        }

        if ($user->hasRole('finance') || $user->canActAsRole('finance')) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where(function ($q) use ($since) {
                    $q->whereIn('status', [
                        'visa_pam',
                        'controle_finance',
                        'visa_admin',
                        'ready_for_payment_request',
                        'pr_draft',
                    ])->orWhere(function ($done) use ($since) {
                        $done->whereIn('status', ['completed', 'decaisse', 'cloture'])
                            ->where('updated_at', '>=', $since);
                    });
                })
                ->get();

            $matched = $matched->merge($items);
        }

        if ($user->hasRole('admin_manager') || $user->canActAsRole('admin_manager')) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where(function ($q) use ($since) {
                    $q->whereIn('status', [
                        'visa_admin',
                        'ready_for_payment_request',
                        'pr_draft',
                    ])->orWhere(function ($done) use ($since) {
                        $done->whereIn('status', ['completed', 'decaisse', 'cloture'])
                            ->where('updated_at', '>=', $since);
                    });
                })
                ->get();

            $matched = $matched->merge($items);
        }

        if ($user->hasRole('director') || $user->canApproveAsDirector()) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->where(function ($q) use ($since) {
                    $q->whereIn('status', ['ready_for_payment_request', 'pr_draft'])
                        ->orWhere(function ($done) use ($since) {
                            $done->whereIn('status', ['completed', 'decaisse', 'cloture'])
                                ->where('updated_at', '>=', $since);
                        });
                })
                ->get();

            $matched = $matched->merge($items);
        }

        if ($user->hasRole('purchaser') || $user->canActAsRole('purchaser')) {
            $items = Requisition::with('user:id,name')
                ->where('is_archived', false)
                ->whereRaw('LOWER(TRIM(nature_requisition)) = ?', ['achat'])
                ->whereIn('status', ['completed', 'decaisse', 'cloture'])
                ->where('updated_at', '>=', $since)
                ->get();

            $matched = $matched->merge($items);
        }

        return $matched
            ->unique('id')
            ->sortByDesc('updated_at')
            ->map(fn (Requisition $r) => $this->formatRequisitionRow($r))
            ->values()
            ->all();
    }

    private function getPaymentRequestsSummaryForUser(User $user, $since): array
    {
        $baseQuery = fn () => PaymentRequest::with(['requisition:id,numero_requisition,nature_requisition,user_id', 'project:id,name'])
            ->where(function ($q) use ($since) {
                $q->where('is_locked', false)
                    ->orWhere('updated_at', '>=', $since);
            })
            ->orderByDesc('updated_at');

        $isGlobalViewer = $user->hasRole('finance')
            || $user->canActAsRole('finance')
            || $user->hasRole('admin_manager')
            || $user->canActAsRole('admin_manager')
            || $user->hasRole('director')
            || $user->canApproveAsDirector();

        $matched = collect();

        if ($isGlobalViewer) {
            $matched = $baseQuery()->get();
        } else {
            $pmProjectId = $this->resolveProjectManagerProjectId($user);
            if ($pmProjectId !== null && ($user->hasRole('project_manager') || $user->canActAsRole('project_manager', $pmProjectId))) {
                $matched = $matched->merge($baseQuery()->where('project_id', $pmProjectId)->get());
            }

            if ($user->hasRole('purchaser') || $user->canActAsRole('purchaser')) {
                $matched = $matched->merge(
                    $baseQuery()
                        ->whereHas('requisition', fn ($q) => $q->whereRaw('LOWER(TRIM(nature_requisition)) = ?', ['achat']))
                        ->get()
                );
            }

            if ($user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('dso')) {
                $matched = $matched->merge(
                    $baseQuery()
                        ->whereHas('requisition', fn ($q) => $q->where('user_id', $user->id))
                        ->get()
                );
            }
        }

        return $matched
            ->unique('id')
            ->map(fn (PaymentRequest $pr) => [
                'voucher_number' => $pr->voucher_number,
                'requisition_numero' => $pr->requisition?->numero_requisition ?? '—',
                'projet' => $pr->project?->name ?? '—',
                'payable_to' => $pr->payable_to_name,
                'montant' => number_format((float) $pr->total_amount, 2, ',', ' ').' '.($pr->currency === 'FC' ? 'CDF' : $pr->currency),
                'statut' => $pr->is_locked ? 'Validé & Verrouillé' : 'Brouillon',
            ])
            ->values()
            ->all();
    }

    private function resolveProjectManagerProjectId(User $user): ?string
    {
        if ($pamProjectId = $user->managedPamProjectId()) {
            return $pamProjectId;
        }

        if (($user->hasRole('project_manager') || $user->role === 'project_manager') && ! empty($user->project_id)) {
            return (string) $user->project_id;
        }

        $pmSource = $user->delegationSourceForRole('project_manager');
        if ($pmSource && ! empty($pmSource->project_id)) {
            return (string) $pmSource->project_id;
        }

        return null;
    }

    private function formatRequisitionRow(Requisition $r): array
    {
        $statut = match ($r->status) {
            'draft', 'urgent_direction' => 'Attente Visa MP',
            'visa_mp' => 'Attente Finances (FM)',
            'visa_pam', 'controle_finance' => 'Attente PAM',
            'visa_admin' => 'Attente Directrice',
            'ready_for_payment_request' => 'Approuvée — PR à établir',
            'pr_draft' => 'PR en brouillon',
            'completed' => 'PR Validé',
            'returned_to_beneficiary' => 'À corriger par l’initiateur',
            'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator' => 'À arbitrer par le PM',
            default => ucfirst(str_replace('_', ' ', $r->status)),
        };

        return [
            'id' => (string) $r->id,
            'numero' => $r->numero_requisition,
            'projet' => $r->projet,
            'nature' => $r->nature_requisition,
            'initiateur' => $r->user?->name ?? '—',
            'montant' => number_format((float) $r->montant_total, 2, ',', ' ').' '.$r->devise,
            'is_urgent' => (bool) $r->is_urgent,
            'statut' => $statut,
        ];
    }

    private function formatRoleLabel(User $user): string
    {
        $base = ucwords(str_replace('_', ' ', (string) $user->role));
        if (User::roleSupportsDelegation($user->role)) {
            $base .= $user->isAdjoint() ? ' — Adjoint' : ' — Titulaire';
        }
        if ($user->managedPamProjectId() !== null) {
            $base .= ' & Manager Projet';
        }

        return $base;
    }
}