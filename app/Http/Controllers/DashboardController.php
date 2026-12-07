<?php

namespace App\Http\Controllers;

use App\Models\BudgetLine;
use App\Models\CashRegister;
use App\Models\Demande;
use App\Models\Project;
use App\Models\Requisition;
use App\Models\Site;
use App\Models\SpecialSubmissionSession;
use App\Models\User;
use App\Services\BudgetEngagementService;
use App\Services\SubmissionWindowService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function __construct(
        private SubmissionWindowService $windowService,
        private BudgetEngagementService $budgetService
    ) {}

    public function index(Request $request)
    {
        $this->windowService->ensureDailyArchivingRan($this->budgetService);

        $user = $request->user();

        if ($user->hasRole('admin')) {
            $usersCount = User::count();
            $projectsCount = Project::count();
            $sitesCount = Site::count();
            $requisitionsCount = Requisition::count();

            return Inertia::render('Admin/Dashboard', [
                'stats' => [
                    'usersCount' => $usersCount,
                    'projectsCount' => $projectsCount,
                    'sitesCount' => $sitesCount,
                    'requisitionsCount' => $requisitionsCount,
                    'securityStatus' => '100% Conforme',
                ],
            ]);
        }

        if ($user->hasRole('project_manager')) {
            return $this->renderProjectManagerDashboard($user);
        }

        if ($user->hasRole('purchaser')) {
            return $this->renderPurchaserDashboard($user);
        }

        if ($user->hasRole('director')) {
            return $this->renderDirectorDashboard($request);
        }

        if ($user->hasRole('finance')) {
            return $this->renderFinanceDashboard($user);
        }

        if ($user->hasRole('admin_manager')) {
            return $this->renderAdminManagerDashboard($user);
        }

        if ($user->hasRole('coordinator')) {
            $user->load('site.projects');
            $site = $user->site;

            if ($site) {
                $stats = [
                    'projetsActifs' => $site->projects->count(),
                    'demandesEnCours' => Requisition::where('user_id', $user->id)
                        ->where('is_archived', false)
                        ->whereNotIn('status', [
                            'completed',
                            'decaisse',
                            'cloture',
                            'rejetee',
                            'archived_unprocessed',
                            'returned_to_beneficiary',
                        ])
                        ->count(),
                    'demandesRejetees' => Requisition::where('user_id', $user->id)
                        ->where('is_archived', false)
                        ->where('status', 'returned_to_beneficiary')
                        ->count(),
                ];

                $requisitions = Requisition::with(['project'])
                    ->where('user_id', $user->id)
                    ->latest()
                    ->take(10)
                    ->get()
                    ->map(fn ($r) => [
                        'id' => (string) $r->id,
                        'code' => $r->numero_requisition,
                        'motif' => $r->observation ?? $r->nature_requisition,
                        'projet' => $r->project?->name ?? $r->projet ?? 'N/A',
                        'montant' => (float) $r->montant_total,
                        'devise' => $r->devise,
                        'status' => $r->status,
                        'is_urgent' => (bool) $r->is_urgent,
                        'date' => $r->created_at->format('d/m/Y'),
                    ]);

                return Inertia::render('Coordinator/Dashboard', [
                    'site' => [
                        'name' => $site->name,
                        'location' => $site->location,
                        'projects' => $site->projects->map(fn ($p) => ['name' => $p->name, 'full_name' => $p->full_name]),
                    ],
                    'stats' => $stats,
                    'requisitions' => $requisitions,
                ]);
            }
        }

        if ($user->hasRole('beneficiary') || $user->hasRole('dso') || ($user->hasRole('coordinator') && ! $user->site_id)) {
            $requisitions = Requisition::with(['demandes.justificatifs', 'demandes.splits', 'signatures.user'])
                ->where('user_id', $user->id)
                ->orderByDesc('created_at')
                ->get();

            return Inertia::render('Staff/Dashboard', [
                'stats' => $this->buildStats($requisitions),
                'requisitions' => $this->buildRequisitionList($requisitions),
            ]);
        }

        return Inertia::render('Dashboard');
    }

    public function directorDashboard(Request $request)
    {
        $this->windowService->ensureDailyArchivingRan($this->budgetService);

        $user = $request->user();
        abort_unless(
            $user && ($user->hasRole('director') || $user->canApproveAsDirector()),
            403,
            'Accès réservé exclusivement à la Direction Générale ou à l’intérim officiel.'
        );

        return $this->renderDirectorDashboard($request);
    }

    private function renderPurchaserDashboard(User $user)
    {
        $canManagePr = $user->canActAsRole('purchaser');

        $approvedRequisitions = Requisition::with([
                'user',
                'project',
                'demandes.splits',
                'signatures.user',
                'paymentRequest:id,requisition_id,voucher_number,status,is_locked',
            ])
            ->where(function ($q) {
                $q->where('is_archived', false)->orWhereNull('is_archived');
            })
            ->whereIn('status', ['ready_for_payment_request', 'pr_draft', 'completed'])
            ->orderByDesc('updated_at')
            ->get();

        $requisitions = $approvedRequisitions
            ->filter(fn (Requisition $r) => strtolower(trim((string) $r->nature_requisition)) === 'achat')
            ->map(fn (Requisition $r) => [
                'id' => (string) $r->id,
                'numero' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'initiateurNom' => $r->user?->name ?? 'Inconnu',
                'caisse' => $r->caisse_decaissement ?? 'Caisse principale',
                'devise' => $r->devise,
                'montantTotal' => (float) $r->montant_total,
                'observation' => $r->observation,
                'is_urgent' => (bool) $r->is_urgent,
                'statusCode' => $r->status,
                'statusLabel' => $this->getUnifiedStatusLabel($r->status),
                'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                'lignesCount' => $r->demandes->count(),
                'payment_request_id' => $r->paymentRequest ? (string) $r->paymentRequest->id : null,
                'payment_request_voucher' => $r->paymentRequest?->voucher_number,
                'payment_request_locked' => (bool) ($r->paymentRequest?->is_locked ?? false),
                'can_manage_pr' => $canManagePr,
            ])
            ->values()
            ->all();

        // Permet d'informer l'Acheteur s'il existe des dossiers "Service" approuvés (gérés par le Manager de Projet)
        $servicePendingInfo = $approvedRequisitions
            ->filter(fn (Requisition $r) => strtolower(trim((string) $r->nature_requisition)) === 'service' && $r->status === 'ready_for_payment_request')
            ->map(fn (Requisition $r) => [
                'numero' => $r->numero_requisition,
                'projet' => $r->projet,
            ])
            ->values()
            ->all();

        return Inertia::render('Purchaser/Dashboard', [
            'requisitions' => $requisitions,
            'canManagePr' => $canManagePr,
            'servicePendingInfo' => $servicePendingInfo,
            'delegationInfo' => $this->buildDelegationInfo($user, 'purchaser'),
        ]);
    }

    private function renderProjectManagerDashboard(User $user)
    {
        $canActPm = $user->canActAsRole('project_manager', $user->project_id);

        $requisitionsQuery = Requisition::with([
                'user.site',
                'demandes.justificatifs',
                'demandes.splits',
                'signatures.user',
                'project',
                'paymentRequest:id,requisition_id,voucher_number,status,is_locked',
            ])
            ->where('project_id', $user->project_id)
            ->orderByDesc('created_at');

        if ($user->project_id === null) {
            $requisitionsQuery->whereRaw('1 = 0');
        }

        $requisitions = $requisitionsQuery->get();

        $budgetLines = BudgetLine::query()
            ->where('project_id', $user->project_id)
            ->get(['id', 'project_id', 'code', 'libelle', 'solde', 'devise', 'budget_initial', 'montant_engage', 'montant_decaisse'])
            ->keyBy(fn (BudgetLine $line) => BudgetLine::normalizeCode($line->code));

        $budgetTotalUSD = (float) $budgetLines->where('devise', 'USD')->sum('budget_initial');
        $budgetSoldeUSD = (float) $budgetLines->where('devise', 'USD')->sum('solde');
        $budgetConsommeUSD = max(0, $budgetTotalUSD - $budgetSoldeUSD);

        $budgetTotalFC = (float) $budgetLines->whereIn('devise', ['FC', 'CDF'])->sum('budget_initial');
        $budgetSoldeFC = (float) $budgetLines->whereIn('devise', ['FC', 'CDF'])->sum('solde');
        $budgetConsommeFC = max(0, $budgetTotalFC - $budgetSoldeFC);

        $activeRequisitions = $requisitions->where('is_archived', false);

        $pmStats = [
            'budget_total_usd' => $budgetTotalUSD,
            'budget_solde_usd' => $budgetSoldeUSD,
            'budget_consomme_usd' => $budgetConsommeUSD,
            'budget_total_fc' => $budgetTotalFC,
            'budget_solde_fc' => $budgetSoldeFC,
            'budget_consomme_fc' => $budgetConsommeFC,
            'req_en_attente' => $activeRequisitions->whereIn('status', ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'urgent_direction', 'returned_to_urgent_initiator'])->count(),
            'req_validees' => $activeRequisitions->whereNotIn('status', ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'rejetee', 'returned_to_beneficiary', 'returned_to_urgent_initiator', 'urgent_direction', 'archived_unprocessed'])->count(),
            'req_a_corriger' => $activeRequisitions->whereIn('status', ['returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator'])->count(),
        ];

        $projectUsers = User::where('project_id', $user->project_id)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        $projectSpecialSessions = $user->project_id
            ? SpecialSubmissionSession::with(['project:id,name', 'requester:id,name', 'director:id,name', 'financeUser:id,name'])
                ->where('project_id', $user->project_id)
                ->latest()
                ->take(10)
                ->get()
                ->map(fn (SpecialSubmissionSession $s) => $this->formatSpecialSession($s))
                ->all()
            : [];

        return Inertia::render('ProjectManager/Dashboard', [
            'requisitions' => $this->buildProjectManagerRequisitionList($requisitions, $user, $budgetLines, $canActPm),
            'budgetLines' => $budgetLines->values()->map(fn (BudgetLine $line) => [
                'id' => $line->id,
                'project_id' => $line->project_id,
                'code' => $line->code,
                'libelle' => $line->libelle,
                'normalizedCode' => BudgetLine::normalizeCode($line->code),
                'solde' => (float) $line->solde,
                'montant_engage' => (float) $line->montant_engage,
                'montant_decaisse' => (float) $line->montant_decaisse,
                'devise' => $line->devise,
                'budget_initial' => (float) $line->budget_initial,
            ])->all(),
            'cashRegisters' => CashRegister::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'devise']),
            'pmStats' => $pmStats,
            'projectUsers' => $projectUsers,
            'submissionWindow' => $this->windowService->getWindowInfo(),
            'canProjectSubmitNow' => $user->project_id ? $this->windowService->canProjectSubmit((string) $user->project_id) : false,
            'specialSessions' => $projectSpecialSessions,
            'delegationInfo' => $this->buildDelegationInfo($user, 'project_manager', $user->project_id),
        ]);
    }

    private function renderDirectorDashboard(Request $request)
    {
        $user = $request->user();
        $canActDirector = $user->canApproveAsDirector();
        $isInterim = (! $user->hasRole('director') && (bool) $user->is_director_interim) || $user->delegationSourceForRole('director') !== null;

        $selectedPeriod = $request->input('period', now()->format('Y-m'));
        [$year, $month] = explode('-', $selectedPeriod);

        $query = Requisition::with(['user', 'demandes.justificatifs', 'demandes.splits', 'signatures.user', 'project'])
            ->whereYear('created_at', (int) $year)
            ->whereMonth('created_at', (int) $month)
            ->orderByDesc('created_at');

        $allPeriodRequisitions = $query->get();

        $projectsStats = Project::all()->map(function ($p) use ($allPeriodRequisitions) {
            $projReqs = $allPeriodRequisitions->filter(fn ($r) => $r->project_id === $p->id || $r->projet === $p->name);

            return [
                'id' => $p->id,
                'name' => $p->name,
                'count' => $projReqs->count(),
                'total_usd' => (float) $projReqs->where('devise', 'USD')->sum('montant_total'),
                'total_fc' => (float) $projReqs->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
            ];
        });

        $finalStatuses = ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture'];

        $caissesStats = CashRegister::all()->map(function ($caisse) use ($allPeriodRequisitions, $finalStatuses) {
            $caisseReqs = $allPeriodRequisitions->filter(fn ($r) => $r->caisse_decaissement === $caisse->name);

            return [
                'caisse' => $caisse->name,
                'count' => $caisseReqs->count(),
                'total_usd' => (float) $caisseReqs->where('devise', 'USD')->sum('montant_total'),
                'decaisse_usd' => (float) $caisseReqs->whereIn('status', $finalStatuses)->where('devise', 'USD')->sum('montant_total'),
            ];
        });

        $decaisseesCount = $allPeriodRequisitions->whereIn('status', $finalStatuses)->count();
        $nonDecaisseesCount = $allPeriodRequisitions->whereNotIn('status', $finalStatuses)->count();

        $requisitionsList = $allPeriodRequisitions->map(function (Requisition $r) use ($finalStatuses, $canActDirector) {
            return [
                'id' => (string) $r->id,
                'numero' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'is_archived' => (bool) $r->is_archived,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'initiateurNom' => $r->user?->name ?? 'Inconnu',
                'initiateurRole' => $r->user?->role ?? 'Staff',
                'nature' => $r->nature_requisition,
                'devise' => $r->devise,
                'montantTotal' => (float) $r->montant_total,
                'caisseAttribuee' => $r->caisse_decaissement ?? 'Caisse principale',
                'observation' => $r->observation,
                'derniere_observation' => $r->derniere_observation,
                'is_urgent' => (bool) $r->is_urgent,
                'is_decaissee' => in_array($r->status, $finalStatuses, true),
                'is_delayed' => $this->isDelayed($r),
                'canDecide' => $canActDirector && ! $r->is_archived && $r->status === 'visa_admin',
                'statusCode' => $r->status,
                'workflowLevel' => $this->mapWorkflowLevel($r->status),
                'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                'date_paiement' => $r->date_paiement?->format('d/m/Y'),
                'date_livraison' => $r->date_livraison?->format('d/m/Y'),
                'signatures' => $this->formatSignatures($r->signatures),
                'lignes' => $r->demandes->map(fn ($d) => [
                    'id' => (string) $d->id,
                    'activite' => $d->activite,
                    'codeAllocation' => $d->code_allocation ?? $d->code_all_budget,
                    'nature' => $d->nature ?? $r->nature_requisition,
                    'quantiteOuDuree' => (float) ($d->quantite ?: $d->duree ?: 0),
                    'unite' => $d->unite ?? '',
                    'prixUnitaire' => (float) $d->frais_unitaire,
                    'frais' => (float) $d->frais_unitaire,
                    'total' => (float) $d->total_ligne,
                    'splits' => $d->splits->map(fn ($s) => [
                        'id' => (string) $s->id,
                        'code_allocation' => $s->code_allocation,
                        'libelle_allocation' => $s->libelle_allocation,
                        'montant' => (float) $s->montant,
                    ])->values()->all(),
                    'justificatifs' => $d->justificatifs->map(fn ($j) => [
                        'id' => (string) $j->id,
                        'nom' => $j->original_name ?? $j->description,
                        'description' => $j->description,
                        'date' => $j->date?->format('d/m/Y'),
                        'montant' => (float) ($j->montant ?? 0),
                        'fileUrl' => $j->file_path ? route('requisitions.justificatif.show', ['justificatif' => $j->id]) : null,
                    ])->values()->all(),
                ])->values()->all(),
            ];
        });

        $specialSessions = SpecialSubmissionSession::with(['project:id,name', 'requester:id,name', 'director:id,name', 'financeUser:id,name'])
            ->latest()
            ->take(20)
            ->get()
            ->map(fn (SpecialSubmissionSession $s) => $this->formatSpecialSession($s))
            ->all();

        return Inertia::render('Director/Dashboard', [
            'selectedPeriod' => $selectedPeriod,
            'projectsStats' => $projectsStats,
            'caissesStats' => $caissesStats,
            'decaisseesCount' => $decaisseesCount,
            'nonDecaisseesCount' => $nonDecaisseesCount,
            'requisitions' => $requisitionsList,
            'isInterim' => $isInterim,
            'canActAsDirector' => $canActDirector,
            'submissionWindow' => $this->windowService->getWindowInfo(),
            'specialSessions' => $specialSessions,
            'delegationInfo' => $user->hasRole('director') ? $this->buildDelegationInfo($user, 'director') : null,
        ]);
    }

    public function directorProjects(Request $request)
    {
        $user = $request->user();
        abort_unless($user && ($user->hasRole('director') || $user->canApproveAsDirector()), 403);

        $finalStatuses = ['completed', 'decaisse', 'cloture'];

        $projects = Project::all()->map(function ($p) use ($finalStatuses) {
            $reqs = Requisition::where('project_id', $p->id)->orWhere('projet', $p->name)->get();

            return [
                'id' => $p->id,
                'name' => $p->name,
                'full_name' => $p->full_name,
                'count' => $reqs->count(),
                'total_usd' => (float) $reqs->where('devise', 'USD')->sum('montant_total'),
                'total_fc' => (float) $reqs->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
                'decaisse_usd' => (float) $reqs->whereIn('status', $finalStatuses)->where('devise', 'USD')->sum('montant_total'),
                'en_attente_count' => $reqs->where('is_archived', false)->whereIn('status', [
                    'draft',
                    'returned_to_project_manager',
                    'returned_to_finance',
                    'returned_to_admin_manager',
                    'returned_to_urgent_initiator',
                    'visa_mp',
                    'visa_pam',
                    'controle_finance',
                    'visa_admin',
                    'urgent_direction',
                ])->count(),
            ];
        });

        return Inertia::render('Director/ProjectsSummary', [
            'projects' => $projects,
        ]);
    }

    public function directorUrgences(Request $request)
    {
        $user = $request->user();
        abort_unless($user && ($user->hasRole('director') || $user->canApproveAsDirector()), 403);

        $canActDirector = $user->canApproveAsDirector();

        $urgences = Requisition::with(['user', 'demandes.justificatifs', 'demandes.splits', 'project'])
            ->where('is_urgent', true)
            ->where('is_archived', false)
            ->whereNotIn('status', ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture', 'rejetee', 'archived_unprocessed'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($r) => [
                'id' => (string) $r->id,
                'numero' => $r->numero_requisition,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'demandeurNom' => $r->user?->name ?? 'Agent',
                'nature' => $r->nature_requisition,
                'montantTotal' => (float) $r->montant_total,
                'devise' => $r->devise,
                'status' => $r->status,
                'is_delayed' => $this->isDelayed($r),
                'dateSoumission' => $r->created_at?->format('d/m/Y H:i') ?? '',
                'observation' => $r->observation,
                'derniere_observation' => $r->derniere_observation,
                'canApprove' => $canActDirector && $r->status === 'visa_admin',
                'statusLabel' => $this->getUnifiedStatusLabel($r->status),
            ]);

        return Inertia::render('Director/UrgentRequisitions', [
            'urgences' => $urgences,
        ]);
    }

    public function finance(Request $request)
    {
        $this->windowService->ensureDailyArchivingRan($this->budgetService);

        abort_unless($request->user()?->hasRole('finance'), 403);

        return $this->renderFinanceDashboard($request->user());
    }

    private function renderFinanceDashboard(User $user)
    {
        $canActFinance = $user->canActAsRole('finance');

        $requisitions = Requisition::with(['user', 'demandes.justificatifs', 'demandes.splits', 'signatures.user', 'project'])
            ->orderByDesc('created_at')
            ->get();

        $allBudgetLinesModels = BudgetLine::with('project')->get();

        $budgetLinesByKey = [];
        foreach ($allBudgetLinesModels as $line) {
            $key = ($line->project_id ?? 'all').'_'.BudgetLine::normalizeCode($line->code);
            $budgetLinesByKey[$key] = $line;
            $budgetLinesByKey[BudgetLine::normalizeCode($line->code)] = $line;
        }

        $allBudgetLines = $allBudgetLinesModels->map(fn (BudgetLine $b) => [
            'id' => $b->id,
            'project_id' => $b->project_id,
            'project_name' => $b->project?->name ?? 'Général',
            'code' => $b->code,
            'libelle' => $b->libelle,
            'normalizedCode' => BudgetLine::normalizeCode($b->code),
            'solde' => (float) $b->solde,
            'montant_engage' => (float) $b->montant_engage,
            'montant_decaisse' => (float) $b->montant_decaisse,
            'devise' => $b->devise,
            'budget_initial' => (float) $b->budget_initial,
        ])->all();

        $cashRegisters = CashRegister::where('is_active', true)->orderBy('name')->get(['id', 'name', 'devise']);
        $projects = Project::orderBy('name')->get(['id', 'name', 'full_name']);
        $users = User::orderBy('name')->get(['id', 'name', 'email']);

        $specialSessions = SpecialSubmissionSession::with(['project:id,name', 'requester:id,name', 'director:id,name', 'financeUser:id,name'])
            ->latest()
            ->take(25)
            ->get()
            ->map(fn (SpecialSubmissionSession $s) => $this->formatSpecialSession($s))
            ->all();

        return Inertia::render('Finance/Dashboard', [
            'projectName' => null,
            'scopeLabel' => 'Tous les projets',
            'projects' => $projects,
            'usersList' => $users,
            'cashRegisters' => $cashRegisters,
            'allBudgetLines' => $allBudgetLines,
            'submissionWindow' => $this->windowService->getWindowInfo(),
            'specialSessions' => $specialSessions,
            'delegationInfo' => $this->buildDelegationInfo($user, 'finance'),
            'requisitions' => $requisitions->map(function (Requisition $r) use ($budgetLinesByKey, $canActFinance) {
                $canDecideFinance = $canActFinance && ! $r->is_archived && $r->status === 'visa_mp';

                return [
                    'id' => (string) $r->id,
                    'numero' => $r->numero_requisition,
                    'target_month' => $r->target_month,
                    'is_archived' => (bool) $r->is_archived,
                    'projet' => $r->projet,
                    'project_id' => $r->project_id,
                    'user_id' => $r->user_id,
                    'initiateurNom' => $r->user?->name ?? 'Inconnu',
                    'initiateurRole' => $r->user?->role ?? 'Staff',
                    'nature' => $r->nature_requisition,
                    'devise' => $r->devise,
                    'montantTotal' => (float) $r->montant_total,
                    'caisseAttribuee' => $r->caisse_decaissement ?? 'Caisse principale',
                    'observation' => $r->observation,
                    'derniere_observation' => $r->derniere_observation,
                    'is_urgent' => (bool) $r->is_urgent,
                    'is_delayed' => $this->isDelayed($r),
                    'statusCode' => $r->status,
                    'statusLabel' => $this->getUnifiedStatusLabel($r->status),
                    'canDecide' => $canDecideFinance,
                    'canCorrect' => false,
                    'motifRejet' => $r->signatures->where('action', 'rejected')->last()?->commentaire,
                    'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                    'signatures' => $this->formatSignatures($r->signatures),
                    'lignes' => $r->demandes->map(function (Demande $d) use ($budgetLinesByKey, $r) {
                        $codeNorm = BudgetLine::normalizeCode($d->code_allocation ?: $d->code_all_budget);
                        $lookupKey = ($r->project_id ?? 'all').'_'.$codeNorm;
                        $lineModel = $budgetLinesByKey[$lookupKey] ?? ($budgetLinesByKey[$codeNorm] ?? null);

                        return [
                            'id' => (string) $d->id,
                            'activite' => $d->activite,
                            'codeBudget' => $d->code_all_budget,
                            'codeAllocation' => $d->code_allocation ?: $d->code_all_budget,
                            'libelleAllocation' => $d->libelle_allocation ?: $lineModel?->libelle,
                            'nature' => $d->nature ?? '',
                            'quantiteOuDuree' => (float) ($d->quantite ?: $d->duree ?: 0),
                            'unite' => $d->unite ?? '',
                            'prixUnitaire' => (float) $d->frais_unitaire,
                            'frais' => (float) $d->frais_unitaire,
                            'total' => (float) $d->total_ligne,
                            'splits' => $d->splits->map(fn ($s) => [
                                'id' => (string) $s->id,
                                'code_allocation' => $s->code_allocation,
                                'libelle_allocation' => $s->libelle_allocation,
                                'montant' => (float) $s->montant,
                            ])->values()->all(),
                            'budget_solde_actuel' => $lineModel ? (float) $lineModel->solde : null,
                            'budget_initial' => $lineModel ? (float) $lineModel->budget_initial : null,
                            'justificatifs' => $d->justificatifs->map(fn ($j) => [
                                'id' => (string) $j->id,
                                'nom' => $j->original_name ?? $j->description,
                                'fileUrl' => $j->file_path ? route('requisitions.justificatif.show', ['justificatif' => $j->id]) : null,
                            ])->values()->all(),
                        ];
                    })->values()->all(),
                ];
            })->values()->all(),
        ]);
    }

    public function adminManager(Request $request)
    {
        $this->windowService->ensureDailyArchivingRan($this->budgetService);

        abort_unless($request->user()?->hasRole('admin_manager'), 403);

        return $this->renderAdminManagerDashboard($request->user());
    }

    private function renderAdminManagerDashboard(User $user)
    {
        $canActPam = $user->canActAsRole('admin_manager');
        $managedProjectId = $user->managedPamProjectId();
        $managedProject = $managedProjectId ? Project::find($managedProjectId) : null;

        $allRequisitions = Requisition::with(['user', 'demandes.justificatifs', 'demandes.splits', 'signatures.user', 'project'])
            ->orderByDesc('created_at')
            ->get();

        // Exclut les réquisitions du projet géré directement par le PAM de la file standard PAM (elles sont traitées dans sa file Projet MP+PAM)
        $requisitions = Requisition::with(['user', 'demandes.justificatifs', 'demandes.splits', 'signatures.user', 'project'])
            ->where('is_archived', false)
            ->where(function ($query) {
                $query->where('status', 'visa_pam')
                    ->orWhere('status', 'returned_to_admin_manager');
            })
            ->when($managedProjectId, fn ($q) => $q->where('project_id', '!=', $managedProjectId))
            ->orderByDesc('created_at')
            ->get();

        $finalStatuses = ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture'];

        $adminStats = [
            'en_attente_visa' => $allRequisitions->where('is_archived', false)->where('status', 'visa_pam')->count(),
            'urgences_count' => $allRequisitions->where('is_archived', false)->where('is_urgent', true)->whereNotIn('status', ['completed', 'decaisse', 'cloture', 'rejetee', 'archived_unprocessed'])->count(),
            'total_dossiers' => $allRequisitions->count(),
            'validees_count' => $allRequisitions->whereIn('status', array_merge(['visa_pam', 'visa_admin', 'decaissement_caisse'], $finalStatuses))->count(),
            'renvoyees_pm_count' => $allRequisitions->where('is_archived', false)->where('status', 'returned_to_project_manager')->count(),
            'total_usd' => (float) $allRequisitions->where('devise', 'USD')->sum('montant_total'),
            'total_fc' => (float) $allRequisitions->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
            'decaisse_usd' => (float) $allRequisitions->whereIn('status', ['completed', 'decaisse', 'cloture'])->where('devise', 'USD')->sum('montant_total'),
            'decaisse_fc' => (float) $allRequisitions->whereIn('status', ['completed', 'decaisse', 'cloture'])->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
        ];

        $projectsStats = Project::all()->map(function ($p) use ($allRequisitions) {
            $projReqs = $allRequisitions->filter(fn ($r) => $r->project_id === $p->id || $r->projet === $p->name);

            return [
                'id' => $p->id,
                'name' => $p->name,
                'full_name' => $p->full_name,
                'count' => $projReqs->count(),
                'en_attente_pam' => $projReqs->where('is_archived', false)->where('status', 'visa_pam')->count(),
                'total_usd' => (float) $projReqs->where('devise', 'USD')->sum('montant_total'),
                'total_fc' => (float) $projReqs->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
            ];
        });

        $allBudgetLines = BudgetLine::with('project')->get()->map(fn (BudgetLine $b) => [
            'id' => $b->id,
            'project_id' => $b->project_id,
            'project_name' => $b->project?->name ?? 'Général',
            'code' => $b->code,
            'libelle' => $b->libelle,
            'normalizedCode' => BudgetLine::normalizeCode($b->code),
            'solde' => (float) $b->solde,
            'devise' => $b->devise,
            'budget_initial' => (float) $b->budget_initial,
        ])->all();

        // Données de gestion de projet si la PAM est également Manager d'un projet (ex: Oussama Mizibora)
        $pmRequisitions = [];
        $pmBudgetLines = [];
        $pmStats = null;
        $pmSpecialSessions = [];
        $canManagedProjectSubmitNow = false;

        if ($managedProject) {
            $pmReqsModels = Requisition::with([
                'user.site',
                'demandes.justificatifs',
                'demandes.splits',
                'signatures.user',
                'project',
                'paymentRequest:id,requisition_id,voucher_number,status,is_locked',
            ])
                ->where('project_id', $managedProject->id)
                ->orderByDesc('created_at')
                ->get();

            $pmLinesByCode = BudgetLine::query()
                ->where('project_id', $managedProject->id)
                ->get(['id', 'project_id', 'code', 'libelle', 'solde', 'devise', 'budget_initial', 'montant_engage', 'montant_decaisse'])
                ->keyBy(fn (BudgetLine $line) => BudgetLine::normalizeCode($line->code));

            $pmRequisitions = $this->buildProjectManagerRequisitionList($pmReqsModels, $user, $pmLinesByCode, $canActPam);

            $pmBudgetLines = $pmLinesByCode->values()->map(fn (BudgetLine $line) => [
                'id' => $line->id,
                'project_id' => $line->project_id,
                'code' => $line->code,
                'libelle' => $line->libelle,
                'normalizedCode' => BudgetLine::normalizeCode($line->code),
                'solde' => (float) $line->solde,
                'montant_engage' => (float) $line->montant_engage,
                'montant_decaisse' => (float) $line->montant_decaisse,
                'devise' => $line->devise,
                'budget_initial' => (float) $line->budget_initial,
            ])->all();

            $activePmReqs = $pmReqsModels->where('is_archived', false);
            $pmStats = [
                'req_en_attente' => $activePmReqs->whereIn('status', ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'urgent_direction', 'returned_to_urgent_initiator'])->count(),
                'req_validees' => $activePmReqs->whereNotIn('status', ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'rejetee', 'returned_to_beneficiary', 'returned_to_urgent_initiator', 'urgent_direction', 'archived_unprocessed'])->count(),
                'req_a_corriger' => $activePmReqs->whereIn('status', ['returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator'])->count(),
                'pr_service_a_creer' => $activePmReqs->filter(fn ($r) => strtolower($r->nature_requisition) === 'service' && in_array($r->status, ['ready_for_payment_request', 'pr_draft'], true))->count(),
            ];

            $canManagedProjectSubmitNow = $this->windowService->canProjectSubmit((string) $managedProject->id);
            $pmSpecialSessions = SpecialSubmissionSession::with(['project:id,name', 'requester:id,name', 'director:id,name', 'financeUser:id,name'])
                ->where('project_id', $managedProject->id)
                ->latest()
                ->take(10)
                ->get()
                ->map(fn (SpecialSubmissionSession $s) => $this->formatSpecialSession($s))
                ->all();
        }

        return Inertia::render('AdminManager/Dashboard', [
            'isInterim' => (bool) $user->is_director_interim || $user->delegationSourceForRole('director') !== null,
            'delegationInfo' => $this->buildDelegationInfo($user, 'admin_manager'),
            'adminStats' => $adminStats,
            'projectsStats' => $projectsStats,
            'projects' => Project::orderBy('name')->get(['id', 'name', 'full_name']),
            'cashRegisters' => CashRegister::where('is_active', true)->orderBy('name')->get(['id', 'name', 'devise']),
            'allBudgetLines' => $allBudgetLines,
            'managedProject' => $managedProject ? [
                'id' => (string) $managedProject->id,
                'name' => $managedProject->name,
                'full_name' => $managedProject->full_name,
            ] : null,
            'pmRequisitions' => $pmRequisitions,
            'pmBudgetLines' => $pmBudgetLines,
            'pmStats' => $pmStats,
            'submissionWindow' => $this->windowService->getWindowInfo(),
            'canManagedProjectSubmitNow' => $canManagedProjectSubmitNow,
            'pmSpecialSessions' => $pmSpecialSessions,
            'historyRequisitions' => $allRequisitions->map(fn ($r) => [
                'id' => (string) $r->id,
                'numero' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'is_archived' => (bool) $r->is_archived,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'initiateurNom' => $r->user?->name ?? 'Inconnu',
                'nature' => $r->nature_requisition,
                'devise' => $r->devise,
                'montantTotal' => (float) $r->montant_total,
                'caisseAttribuee' => $r->caisse_decaissement ?? 'Caisse principale',
                'statusCode' => $r->status,
                'statusLabel' => $this->getUnifiedStatusLabel($r->status),
                'is_urgent' => (bool) $r->is_urgent,
                'is_delayed' => $this->isDelayed($r),
                'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                'signatures' => $this->formatSignatures($r->signatures),
            ])->values()->all(),
            'requisitions' => $requisitions->map(fn ($r) => [
                'id' => (string) $r->id,
                'numero' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'user_id' => $r->user_id,
                'initiateurNom' => $r->user?->name ?? 'Inconnu',
                'initiateurRole' => $r->user?->role ?? 'Staff',
                'nature' => $r->nature_requisition,
                'devise' => $r->devise,
                'montantTotal' => (float) $r->montant_total,
                'caisseAttribuee' => $r->caisse_decaissement ?? 'Caisse principale',
                'observation' => $r->observation,
                'derniere_observation' => $r->derniere_observation,
                'is_urgent' => (bool) $r->is_urgent,
                'is_delayed' => $this->isDelayed($r),
                'statusCode' => $r->status,
                'statusLabel' => $this->getUnifiedStatusLabel($r->status),
                'canDecide' => $canActPam && ! $r->is_archived && $r->status === 'visa_pam',
                'canCorrect' => false,
                'motifRejet' => $r->signatures->where('action', 'rejected')->last()?->commentaire,
                'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                'signatures' => $this->formatSignatures($r->signatures),
                'lignes' => $r->demandes->map(fn ($d) => [
                    'id' => (string) $d->id,
                    'activite' => $d->activite,
                    'codeBudget' => $d->code_all_budget,
                    'codeAllocation' => $d->code_allocation,
                    'nature' => $d->nature ?? '',
                    'quantiteOuDuree' => (float) ($d->quantite ?: $d->duree ?: 0),
                    'unite' => $d->unite ?? '',
                    'prixUnitaire' => (float) $d->frais_unitaire,
                    'frais' => (float) $d->frais_unitaire,
                    'total' => (float) $d->total_ligne,
                    'splits' => $d->splits->map(fn ($s) => [
                        'id' => (string) $s->id,
                        'code_allocation' => $s->code_allocation,
                        'libelle_allocation' => $s->libelle_allocation,
                        'montant' => (float) $s->montant,
                    ])->values()->all(),
                    'justificatifs' => $d->justificatifs->map(fn ($j) => [
                        'id' => (string) $j->id,
                        'nom' => $j->original_name ?? $j->description,
                        'fileUrl' => $j->file_path ? route('requisitions.justificatif.show', ['justificatif' => $j->id]) : null,
                    ])->values()->all(),
                ])->values()->all(),
            ])->values()->all(),
        ]);
    }

    private function buildDelegationInfo(User $user, string $role, ?string $projectId = null): array
    {
        $user->loadMissing(['delegatedTo:id,name,email,role', 'delegatedFrom:id,name,role,delegated_at,delegation_note']);

        return [
            'is_titulaire' => $user->isTitulaire(),
            'is_adjoint' => $user->isAdjoint(),
            'can_act_currently' => $role === 'director'
                ? $user->canApproveAsDirector()
                : $user->canActAsRole($role, $projectId),
            'current_delegate' => $user->delegatedTo ? [
                'id' => (string) $user->delegatedTo->id,
                'name' => $user->delegatedTo->name,
                'email' => $user->delegatedTo->email,
                'role' => $user->delegatedTo->role,
            ] : null,
            'delegated_at' => $user->delegated_at?->format('d/m/Y H:i'),
            'delegation_note' => $user->delegation_note,
            'delegated_from' => $user->delegatedFrom->map(fn (User $src) => [
                'id' => (string) $src->id,
                'name' => $src->name,
                'role' => $src->role,
                'delegated_at' => $src->delegated_at?->format('d/m/Y H:i'),
                'delegation_note' => $src->delegation_note,
            ])->values()->all(),
            'available_delegates' => $user->availableDelegates()->map(fn (User $d) => [
                'id' => (string) $d->id,
                'name' => $d->name,
                'email' => $d->email,
                'role' => $d->role,
                'position_rank' => $d->position_rank,
            ])->values()->all(),
        ];
    }

    private function formatSpecialSession(SpecialSubmissionSession $s): array
    {
        return [
            'id' => (string) $s->id,
            'project_id' => (string) $s->project_id,
            'project_name' => $s->project?->name ?? 'N/A',
            'requester_name' => $s->requester?->name ?? 'Finance (Direct)',
            'director_name' => $s->director?->name,
            'finance_name' => $s->financeUser?->name,
            'status' => $s->status,
            'is_currently_active' => $s->isCurrentlyActive(),
            'reason' => $s->reason,
            'director_comment' => $s->director_comment,
            'finance_comment' => $s->finance_comment,
            'allowed_target_month' => $s->allowed_target_month,
            'starts_at' => $s->starts_at?->format('d/m/Y H:i'),
            'ends_at' => $s->ends_at?->format('d/m/Y H:i'),
            'created_at' => $s->created_at?->format('d/m/Y H:i'),
        ];
    }

    private function getUnifiedStatusLabel(string $status): string
    {
        return match ($status) {
            'draft' => 'En attente du Manager de Projet',
            'visa_mp' => 'En attente des Finances',
            'visa_pam' => 'En attente du PAM',
            'controle_finance' => 'En attente du PAM',
            'visa_admin' => 'En attente de la Directrice',
            'urgent_direction' => 'En attente du Manager de Projet',
            'ready_for_payment_request' => 'Approuvée (Prête pour Payment Request)',
            'pr_draft' => 'Payment Request en brouillon',
            'completed' => 'Payment Request validé',
            'archived_unprocessed' => 'Archivée (Non traitée — Mois expiré)',
            'decaissement_caisse' => 'Approuvée (Historique Caisse)',
            'decaisse' => 'Décaissée (Historique)',
            'cloture' => 'Clôturée (Historique)',
            'returned_to_beneficiary' => 'À corriger par l’initiateur',
            'returned_to_urgent_initiator' => 'À modifier par le Chef de Projet',
            'returned_to_project_manager' => 'À arbitrer par le Chef de Projet',
            'returned_to_finance', 'returned_to_admin_manager' => 'À corriger par le Chef de Projet',
            'rejetee' => 'Rejetée',
            default => ucfirst(str_replace('_', ' ', $status)),
        };
    }

    private function mapWorkflowLevel(string $status): array
    {
        $label = $this->getUnifiedStatusLabel($status);

        $step = match ($status) {
            'returned_to_beneficiary' => 1,
            'draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator', 'urgent_direction' => 2,
            'visa_mp' => 3,
            'visa_pam', 'controle_finance' => 4,
            'visa_admin' => 5,
            'ready_for_payment_request', 'pr_draft', 'decaissement_caisse' => 6,
            'completed', 'decaisse', 'cloture' => 7,
            'rejetee', 'archived_unprocessed' => 0,
            default => 1,
        };

        $color = match ($status) {
            'draft', 'urgent_direction', 'archived_unprocessed' => 'gray',
            'returned_to_beneficiary', 'returned_to_urgent_initiator', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'rejetee' => 'red',
            'visa_mp' => 'blue',
            'visa_pam', 'controle_finance' => 'purple',
            'visa_admin' => 'amber',
            'ready_for_payment_request', 'pr_draft', 'decaissement_caisse' => 'emerald',
            'completed', 'decaisse' => 'green',
            'cloture' => 'black',
            default => 'gray',
        };

        return ['step' => $step, 'label' => $label, 'color' => $color];
    }

    private function mapWorkflowStatus(string $status): array
    {
        $label = $this->getUnifiedStatusLabel($status);

        $key = match ($status) {
            'draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'urgent_direction', 'returned_to_urgent_initiator' => 'visa_mp',
            'returned_to_beneficiary' => 'brouillon',
            'visa_admin', 'approbation_direction' => 'approbation_direction',
            'visa_mp' => 'controle_finance',
            'visa_pam', 'controle_finance' => 'visa_pam',
            'ready_for_payment_request', 'pr_draft', 'completed', 'decaissement_caisse', 'decaisse', 'cloture' => 'payment_request',
            'archived_unprocessed' => 'archive',
            default => 'chef_projet',
        };

        $validator = match ($status) {
            'draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'urgent_direction', 'returned_to_urgent_initiator' => 'Manager Projet',
            'returned_to_beneficiary' => 'Initiateur',
            'visa_admin', 'approbation_direction' => 'Directrice Générale',
            'visa_mp' => 'Manager Finances',
            'visa_pam', 'controle_finance' => 'Manager Admin (PAM)',
            'ready_for_payment_request', 'pr_draft' => 'Payment Request',
            'completed', 'decaissement_caisse', 'decaisse', 'cloture' => 'Validé / Terminé',
            'archived_unprocessed' => 'Archivée',
            default => 'Initiateur',
        };

        return ['key' => $key, 'label' => $label, 'validator' => $validator];
    }

    private function buildStats($requisitions): array
    {
        $validees = $requisitions->filter(fn ($req) => in_array($req->status, [
            'ready_for_payment_request',
            'pr_draft',
            'completed',
            'decaissement_caisse',
            'decaisse',
            'cloture',
        ], true));

        return [
            'enCoursCount' => $requisitions->where('is_archived', false)->whereIn('status', [
                'draft',
                'returned_to_beneficiary',
                'returned_to_project_manager',
                'returned_to_finance',
                'returned_to_admin_manager',
                'returned_to_urgent_initiator',
                'urgent_direction',
                'visa_mp',
                'visa_pam',
                'controle_finance',
                'visa_admin',
            ])->count(),
            'valideesPretesCount' => $validees->count(),
            'valideesPretesMontantUSD' => (float) $validees->where('devise', 'USD')->sum('montant_total'),
            'valideesPretesMontantFC' => (float) $validees->whereIn('devise', ['FC', 'CDF'])->sum('montant_total'),
            'vouchersMoisCount' => 0,
            'vouchersMoisTotalUSD' => 0,
            'justificatifsADeposerCount' => 0,
            'activiteEnSouffrance' => 'Aucune',
            'dechargeRef' => '#DCH-000',
        ];
    }

    private function buildRequisitionList($requisitions): array
    {
        return $requisitions->map(function ($r) {
            $status = $this->mapWorkflowStatus($r->status);

            return [
                'id' => $r->id,
                'code' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'is_archived' => (bool) $r->is_archived,
                'motif' => $r->observation ?: 'Aucun motif',
                'derniere_observation' => $r->derniere_observation,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'is_urgent' => (bool) $r->is_urgent,
                'is_delayed' => $this->isDelayed($r),
                'dateSoumission' => $r->created_at?->format('d M Y') ?? '',
                'montant' => number_format($r->montant_total, 2, '.', ' ').' '.$r->devise,
                'devise' => $r->devise,
                'articlesCount' => $r->demandes->count(),
                'statusCode' => $r->status,
                'statusLabel' => $status['label'],
                'motifRejet' => $r->signatures->where('action', 'rejected')->last()?->commentaire,
                'signatures' => $this->formatSignatures($r->signatures),
                'canCorrect' => ! $r->is_archived && $r->status === 'returned_to_beneficiary',
                'etapeWorkflow' => [
                    'nom' => $status['label'],
                    'statut' => $status['key'],
                    'validateurActuel' => $status['validator'],
                ],
            ];
        })->values()->all();
    }

    private function buildProjectManagerRequisitionList($requisitions, User $manager, $budgetLines, bool $canActPm): array
    {
        return $requisitions->map(function ($r) use ($budgetLines, $canActPm) {
            $isArchived = (bool) $r->is_archived || $r->status === 'archived_unprocessed';

            $isReturnedToPm = ! $isArchived && in_array($r->status, [
                'returned_to_project_manager',
                'returned_to_finance',
                'returned_to_admin_manager',
                'returned_to_urgent_initiator',
            ], true);

            $isInitiatorCorrection = ! $isArchived && in_array($r->status, [
                'returned_to_beneficiary',
            ], true);

            $statut = match (true) {
                $isArchived => 'archive',
                $isReturnedToPm => 'a_corriger',
                $isInitiatorCorrection => 'a_corriger_initiateur',
                in_array($r->status, ['draft', 'urgent_direction'], true) => 'en_attente_mp',
                $r->status === 'rejetee' => 'rejete_mp',
                default => 'valide_mp',
            };

            return [
                'id' => (string) $r->id,
                'user_id' => $r->user_id,
                'numero' => $r->numero_requisition,
                'target_month' => $r->target_month,
                'is_archived' => $isArchived,
                'projet' => $r->projet,
                'project_id' => $r->project_id,
                'initiateurNom' => $r->user?->name ?? 'Inconnu',
                'initiateurRole' => $r->user?->role ?? 'Staff',
                'initiateurSite' => $r->user?->site?->name ?? 'Général',
                'nature' => $r->nature_requisition,
                'devise' => $r->devise,
                'montantTotal' => (float) $r->montant_total,
                'caisseSouhaitee' => $r->caisse_decaissement ?? 'Caisse principale',
                'caisseAttribuee' => $r->caisse_decaissement,
                'observation' => $r->observation,
                'derniere_observation' => $r->derniere_observation,
                'motifRejet' => $r->signatures->where('action', 'rejected')->last()?->commentaire,
                'is_urgent' => (bool) $r->is_urgent,
                'is_delayed' => $this->isDelayed($r),
                'statut' => $statut,
                'statusCode' => $r->status,
                'statusLabel' => $this->getUnifiedStatusLabel($r->status),
                'canDecide' => $canActPm && ! $isArchived && in_array($r->status, ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'urgent_direction'], true),
                'canCorrect' => $canActPm && $isReturnedToPm,
                'financeReturned' => $isReturnedToPm,
                'needsCorrection' => $isReturnedToPm,
                'dateSoumission' => $r->created_at?->format('d/m/Y') ?? '',
                'payment_request_id' => $r->paymentRequest ? (string) $r->paymentRequest->id : null,
                'payment_request_voucher' => $r->paymentRequest?->voucher_number,
                'payment_request_locked' => (bool) ($r->paymentRequest?->is_locked ?? false),
                'can_manage_pr' => $canActPm,
                'signatures' => $this->formatSignatures($r->signatures),
                'lignes' => $r->demandes->map(function ($d) use ($budgetLines, $r) {
                    $codeNorm = BudgetLine::normalizeCode($d->code_allocation ?: $d->code_all_budget);
                    $lineObj = $budgetLines->get($codeNorm);

                    return [
                        'id' => (string) $d->id,
                        'activite' => $d->activite,
                        'codeAllBudget' => $d->code_all_budget,
                        'code_allocation' => $d->code_allocation,
                        'libelleAllocation' => $d->libelle_allocation
                            ?: $lineObj?->libelle
                            ?: 'code non specifie',
                        'budget_solde_actuel' => $lineObj ? (float) $lineObj->solde : null,
                        'nature' => $d->nature ?? '',
                        'quantiteOuDuree' => (float) ($d->quantite ?: $d->duree ?: 0),
                        'unite' => $d->unite ?? '',
                        'frais' => (float) $d->frais_unitaire,
                        'prixUnitaire' => (float) $d->frais_unitaire,
                        'devise' => $r->devise,
                        'total' => (float) $d->total_ligne,
                        'splits' => $d->splits->map(fn ($s) => [
                            'id' => (string) $s->id,
                            'code_allocation' => $s->code_allocation,
                            'libelle_allocation' => $s->libelle_allocation,
                            'montant' => (float) $s->montant,
                        ])->values()->all(),
                        'justif' => $d->justificatifs->map(function ($j) {
                            $dateFormatted = '';
                            if (! empty($j->date)) {
                                $dateFormatted = is_string($j->date) ? $j->date : $j->date->format('Y-m-d');
                            }

                            return [
                                'id' => (string) $j->id,
                                'date' => $dateFormatted,
                                'description' => $j->description ?? $j->original_name,
                                'montant' => (float) $j->montant,
                                'scan' => $j->original_name ?? basename($j->file_path ?? 'piece.pdf'),
                                'fileUrl' => $j->file_path ? route('requisitions.justificatif.show', ['justificatif' => $j->id]) : null,
                            ];
                        })->values()->all(),
                    ];
                })->values()->all(),
            ];
        })->values()->all();
    }

    private function formatSignatures($signatures): array
    {
        return $signatures->map(fn ($s) => [
            'role' => $s->role_signataire,
            'nom' => $s->nom_signataire,
            'action' => $s->action,
            'commentaire' => $s->commentaire,
            'date' => $s->signed_at?->format('d/m/Y H:i') ?? '',
            'code' => $s->signature_code,
            'hash' => $s->signature_hash,
        ])->values()->all();
    }

    private function isDelayed(Requisition $requisition): bool
    {
        if ($requisition->is_archived || in_array($requisition->status, ['completed', 'decaisse', 'cloture', 'rejetee', 'archived_unprocessed'], true)) {
            return false;
        }

        if ($requisition->updated_at) {
            return $requisition->updated_at->diffInHours(now()) >= 48;
        }

        return false;
    }
}