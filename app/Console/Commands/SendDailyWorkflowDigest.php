<?php

namespace App\Console\Commands;

use App\Models\PaymentRequest;
use App\Models\Requisition;
use App\Models\User;
use App\Notifications\DailyWorkflowReportNotification;
use Illuminate\Console\Command;

class SendDailyWorkflowDigest extends Command
{
    protected $signature = 'requisitions:send-daily-digest';

    protected $description = 'Envoie à 07h00 un email consolidé unique par utilisateur (dossiers en attente, validés par les supérieurs et Payment Requests).';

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

        foreach ($users as $user) {
            $pending = $this->getPendingForUser($user);
            $approvedUpdates = $this->getApprovedUpdatesForUser($user, $since);
            $prSummary = $this->getPaymentRequestsSummaryForUser($user, $since);

            if (empty($pending) && empty($approvedUpdates) && empty($prSummary)) {
                continue;
            }

            $user->notify(new DailyWorkflowReportNotification(
                recipientName: $user->name,
                roleLabel: $this->formatRoleLabel($user),
                pendingRequisitions: $pending,
                approvedUpdates: $approvedUpdates,
                paymentRequestsSummary: $prSummary,
                reportDate: $reportDate
            ));

            $sent++;
        }

        $this->info("{$sent} rapport(s) quotidien(s) envoyé(s) avec succès.");

        return self::SUCCESS;
    }

    private function getPendingForUser(User $user): array
    {
        $matched = collect();

        $pmProjectId = $user->managedPamProjectId() ?? ($user->project_id ? (string) $user->project_id : null);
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

    private function getApprovedUpdatesForUser(User $user, $since): array
    {
        $query = Requisition::with('user:id,name')
            ->where('is_archived', false)
            ->where('updated_at', '>=', $since)
            ->orderByDesc('updated_at');

        if ($user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('dso')) {
            $query->where('user_id', $user->id)
                ->whereIn('status', [
                    'visa_mp',
                    'visa_pam',
                    'controle_finance',
                    'visa_admin',
                    'ready_for_payment_request',
                    'pr_draft',
                    'completed',
                    'returned_to_beneficiary',
                ]);
        } elseif ($user->hasRole('project_manager')) {
            $query->where('project_id', $user->project_id)
                ->whereIn('status', ['visa_mp', 'visa_pam', 'controle_finance', 'visa_admin', 'ready_for_payment_request', 'pr_draft', 'completed']);
        } elseif ($user->hasRole('finance')) {
            $query->whereIn('status', ['visa_pam', 'controle_finance', 'visa_admin', 'ready_for_payment_request', 'pr_draft', 'completed']);
        } elseif ($user->hasRole('admin_manager')) {
            $pamProjectId = $user->managedPamProjectId();
            $query->where(function ($q) use ($pamProjectId) {
                $q->whereIn('status', ['visa_admin', 'ready_for_payment_request', 'pr_draft', 'completed']);
                if ($pamProjectId) {
                    $q->orWhere(function ($sub) use ($pamProjectId) {
                        $sub->where('project_id', $pamProjectId)
                            ->whereIn('status', ['visa_mp', 'visa_pam', 'controle_finance', 'visa_admin', 'ready_for_payment_request', 'pr_draft', 'completed']);
                    });
                }
            });
        } elseif ($user->hasRole('director')) {
            $query->whereIn('status', ['ready_for_payment_request', 'pr_draft', 'completed']);
        } elseif ($user->hasRole('purchaser')) {
            $query->where('nature_requisition', 'Achat')
                ->where('status', 'completed');
        } else {
            return [];
        }

        return $query->get()->map(fn (Requisition $r) => $this->formatRequisitionRow($r))->values()->all();
    }

    private function getPaymentRequestsSummaryForUser(User $user, $since): array
    {
        if ($user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('dso')) {
            return [];
        }

        $query = PaymentRequest::with(['requisition:id,numero_requisition,nature_requisition', 'project:id,name'])
            ->where('updated_at', '>=', $since)
            ->orderByDesc('updated_at');

        if ($user->hasRole('project_manager')) {
            $query->where('project_id', $user->project_id);
        } elseif ($user->hasRole('purchaser')) {
            $query->whereHas('requisition', fn ($q) => $q->where('nature_requisition', 'Achat'));
        } elseif (! ($user->hasRole('finance') || $user->hasRole('admin_manager') || $user->hasRole('director') || $user->hasRole('admin'))) {
            return [];
        }

        return $query->get()->map(fn (PaymentRequest $pr) => [
            'voucher_number' => $pr->voucher_number,
            'requisition_numero' => $pr->requisition?->numero_requisition ?? '—',
            'projet' => $pr->project?->name ?? '—',
            'payable_to' => $pr->payable_to_name,
            'montant' => number_format((float) $pr->total_amount, 2, ',', ' ').' '.($pr->currency === 'FC' ? 'CDF' : $pr->currency),
            'statut' => $pr->is_locked ? 'Validé & Verrouillé' : 'Brouillon',
        ])->values()->all();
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