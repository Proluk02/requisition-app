<?php

namespace App\Http\Controllers;

use App\Models\BudgetLine;
use App\Models\CashRegister;
use App\Models\DailyExchangeRate;
use App\Models\Demande;
use App\Models\DemandeJustificatif;
use App\Models\DemandeSplit;
use App\Models\Project;
use App\Models\Requisition;
use App\Models\RequisitionSignature;
use App\Models\User;
use App\Services\BudgetEngagementService;
use App\Services\SubmissionWindowService;
use Barryvdh\DomPDF\Facade\Pdf;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class RequisitionController extends Controller
{
    public function index(SubmissionWindowService $windowService, BudgetEngagementService $budgetService)
    {
        $windowService->ensureDailyArchivingRan($budgetService);

        $requisitions = Requisition::with(['demandes.justificatifs', 'demandes.splits', 'signatures.user', 'project', 'user'])
            ->where('user_id', Auth::id())
            ->orderByDesc('created_at')
            ->get()
            ->map(function (Requisition $requisition) {
                return [
                    'id' => $requisition->id,
                    'numero' => $requisition->numero_requisition,
                    'target_month' => $requisition->target_month,
                    'is_archived' => (bool) $requisition->is_archived,
                    'archived_reason' => $requisition->archived_reason,
                    'projet' => $requisition->projet,
                    'project_id' => $requisition->project_id,
                    'demandeurNom' => $requisition->user?->name ?? Auth::user()->name,
                    'initiateurNom' => $requisition->user?->name ?? Auth::user()->name,
                    'site' => $requisition->project_code ?? '',
                    'nature' => $requisition->nature_requisition,
                    'caisse' => $requisition->caisse_decaissement ?? 'Caisse principale',
                    'devise' => $requisition->devise,
                    'montantTotal' => (float) $requisition->montant_total,
                    'montantLettres' => '',
                    'dateSoumission' => $requisition->created_at?->format('d/m/Y') ?? '',
                    'is_urgent' => (bool) $requisition->is_urgent,
                    'date_paiement' => $requisition->date_paiement?->format('d/m/Y'),
                    'date_livraison' => $requisition->date_livraison?->format('d/m/Y'),
                    'observation' => $requisition->observation,
                    'derniere_observation' => $requisition->derniere_observation,
                    'statusCode' => $requisition->status,
                    'statusLabel' => match ($requisition->status) {
                        'returned_to_beneficiary' => 'À corriger par l’initiateur',
                        'returned_to_urgent_initiator' => 'À modifier par le Manager de Projet',
                        'returned_to_project_manager' => 'À modifier par le Manager de Projet',
                        'returned_to_finance', 'returned_to_admin_manager' => 'À modifier par le Manager de Projet',
                        'draft' => 'En attente du Manager de Projet',
                        'urgent_direction' => 'En attente du Manager de Projet',
                        'visa_mp' => 'En attente des Finances',
                        'visa_pam' => 'En attente du PAM',
                        'controle_finance' => 'En attente du PAM',
                        'visa_admin' => 'En attente de la Directrice',
                        'ready_for_payment_request' => 'Approuvée (Prête pour Payment Request)',
                        'pr_draft' => 'Payment Request en brouillon',
                        'completed' => 'Payment Request validé',
                        'archived_unprocessed' => 'Archivée (Non traitée — Mois expiré)',
                        'decaissement_caisse' => 'Approuvée (Historique Caisse)',
                        'decaisse' => 'Décaissée (Historique)',
                        'cloture' => 'Clôturée (Historique)',
                        default => ucfirst(str_replace('_', ' ', $requisition->status)),
                    },
                    'etapeActuelle' => $this->mapStatusToWorkflow($requisition->status),

                    'signatures' => $requisition->signatures->map(function (RequisitionSignature $sig) {
                        return [
                            'role' => $sig->role_signataire,
                            'nom' => $sig->nom_signataire,
                            'action' => $sig->action,
                            'code' => $sig->signature_code ?: 'BP-SIG-VAL',
                            'date' => $sig->signed_at->format('d/m/Y à H:i'),
                            'hash' => $sig->signature_hash,
                            'hashShort' => substr($sig->signature_hash, 0, 16).'...',
                            'commentaire' => $sig->commentaire,
                        ];
                    })->values()->all(),

                    'articles' => $requisition->demandes->map(function (Demande $demande) {
                        $justificatifs = $demande->justificatifs()->get();

                        return [
                            'id' => $demande->id,
                            'activite' => $demande->activite,
                            'codeActivite' => $demande->nature ?? '',
                            'codeAllocation' => $demande->code_allocation ?? $demande->code_all_budget,
                            'nature' => $demande->nature ?? 'Achat',
                            'quantiteOuDuree' => (float) ($demande->quantite ?: $demande->duree ?: 0),
                            'unite' => $demande->unite ?? '',
                            'prixUnitaire' => (float) $demande->frais_unitaire,
                            'total' => (float) $demande->total_ligne,
                            'splits' => $demande->splits->map(fn ($s) => [
                                'id' => $s->id,
                                'code_allocation' => $s->code_allocation,
                                'libelle_allocation' => $s->libelle_allocation,
                                'montant' => (float) $s->montant,
                            ])->values()->all(),
                            'justificatifsCount' => $justificatifs->count(),
                            'justificatifs' => $justificatifs->map(function ($justificatif) {
                                return [
                                    'id' => (string) $justificatif->id,
                                    'description' => $justificatif->description ?? $justificatif->original_name,
                                    'originalName' => $justificatif->original_name,
                                    'date' => $justificatif->date ?? now()->toDateString(),
                                    'montant' => (float) ($justificatif->montant ?? 0),
                                    'fileUrl' => $justificatif->file_path ? route('requisitions.justificatif.show', ['justificatif' => $justificatif->id]) : null,
                                ];
                            })->values()->all(),
                        ];
                    })->values()->all(),
                ];
            })->all();

        $caisses = CashRegister::where('is_active', true)->orderBy('name')->get(['id', 'name', 'devise']);

        return Inertia::render('Staff/Requisitions/Index', [
            'requisitions' => $requisitions,
            'caisses' => $caisses,
        ]);
    }

    public function showJustificatif(DemandeJustificatif $justificatif)
    {
        $user = Auth::user();
        abort_unless($user, 403);

        $requisition = $justificatif->demande?->requisition;
        $isAuthorized = $requisition?->user_id === $user->id
            || $user->hasRole('admin')
            || ($user->hasRole('project_manager') && $user->project_id !== null && $user->project_id === $requisition?->project_id)
            || $user->hasRole('finance')
            || $user->hasRole('admin_manager')
            || $user->hasRole('purchaser')
            || $user->hasRole('director')
            || $user->canApproveAsDirector();

        abort_unless($isAuthorized, 403, 'Vous n’êtes pas autorisé à consulter ce fichier.');
        abort_if(empty($justificatif->file_path) || ! Storage::disk('public')->exists($justificatif->file_path), 404, 'Fichier introuvable.');

        $absolutePath = Storage::disk('public')->path($justificatif->file_path);

        return response()->file($absolutePath, [
            'Content-Type' => $justificatif->mime_type ?: 'application/octet-stream',
            'Content-Disposition' => 'inline; filename="'.($justificatif->original_name ?: basename($absolutePath)).'"',
        ]);
    }

    public function update(Request $request, Requisition $requisition, BudgetEngagementService $budgetService)
    {
        $user = $request->user();
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée et ne peut plus être modifiée.');

        $resubmissionStatus = $this->correctionResubmissionStatus($user, $requisition);
        abort_unless($resubmissionStatus !== null, 403, 'Vous n’êtes pas autorisé à corriger cette réquisition à ce stade.');

        $validated = $request->validate([
            'nature_requisition' => ['sometimes', 'in:Achat,Service'],
            'caisse_decaissement' => ['required', 'string', 'max:255', Rule::exists('cash_registers', 'name')->where('is_active', true)],
            'devise' => ['required', 'in:USD,FC,EUR'],
            'observation' => ['nullable', 'string'],
            'articles' => ['required', 'array', 'min:1'],
            'articles.*.id' => ['required', 'string', 'distinct'],
            'articles.*.activite' => ['required', 'string', 'max:255'],
            'articles.*.code_all_budget' => ['nullable', 'string', 'max:255'],
            'articles.*.code_allocation' => ['nullable', 'string', 'max:255'],
            'articles.*.nature' => ['nullable', 'string'],
            'articles.*.quantiteOuDuree' => ['required', 'numeric', 'min:0'],
            'articles.*.unite' => ['nullable', 'string', 'max:255'],
            'articles.*.prixUnitaire' => ['required', 'numeric', 'min:0'],
            'articles.*.splits' => ['nullable', 'array'],
            'articles.*.splits.*.code_allocation' => ['required_with:articles.*.splits', 'string', 'max:255'],
            'articles.*.splits.*.montant' => ['required_with:articles.*.splits', 'numeric', 'min:0.01'],
            'articles.*.justificatifs' => ['nullable', 'array'],
            'articles.*.justificatifs.*.description' => ['nullable', 'string', 'max:255'],
            'articles.*.justificatifs.*.date' => ['nullable', 'date'],
            'articles.*.justificatifs.*.montant' => ['nullable', 'numeric', 'min:0'],
            'articles.*.justificatifs.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ], [
            'caisse_decaissement.exists' => 'Veuillez sélectionner une caisse officielle valide.',
        ]);

        $natureRequisition = $validated['nature_requisition'] ?? $requisition->nature_requisition;

        DB::transaction(function () use ($validated, $requisition, $natureRequisition, $user, $resubmissionStatus, $request, $budgetService) {
            $lockedRequisition = Requisition::query()->with('project')->whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            abort_unless(
                ! $lockedRequisition->is_archived && $this->correctionResubmissionStatus($user, $lockedRequisition) === $resubmissionStatus,
                403,
                'Cette réquisition n’est plus disponible pour correction.'
            );
            $previousStatus = $lockedRequisition->status;
            $demandes = $lockedRequisition->demandes()->lockForUpdate()->get()->keyBy('id');
            $montantTotal = 0;
            $observation = $validated['observation'] ?? null;

            if ($resubmissionStatus === 'visa_mp') {
                $budgetService->releaseForRequisition($lockedRequisition);
            }

            foreach ($validated['articles'] as $articleIndex => $artData) {
                $demande = $demandes->get($artData['id']);
                if (! $demande) {
                    continue;
                }

                $qte = (float) $artData['quantiteOuDuree'];
                $pu = (float) $artData['prixUnitaire'];
                $totalLigne = round($qte * $pu, 2);
                $isService = strtolower($natureRequisition) === 'service';
                $montantTotal += $totalLigne;

                $codePrincipal = trim((string) ($artData['code_all_budget'] ?? $artData['code_allocation'] ?? ''));
                $splitsData = $artData['splits'] ?? [];

                if (! empty($splitsData)) {
                    $demande->splits()->delete();
                    foreach ($splitsData as $split) {
                        $codeNorm = BudgetLine::normalizeCode($split['code_allocation']);
                        $libelle = BudgetLine::where('project_id', $lockedRequisition->project_id)
                            ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                            ->value('libelle') ?? 'Ventilation';

                        DemandeSplit::create([
                            'demande_id' => $demande->id,
                            'code_allocation' => trim($split['code_allocation']),
                            'libelle_allocation' => $libelle,
                            'montant' => (float) $split['montant'],
                        ]);
                    }
                    $codePrincipal = $splitsData[0]['code_allocation'];
                } else {
                    $demande->splits()->delete();
                }

                $demande->update([
                    'activite' => $artData['activite'],
                    'code_all_budget' => $codePrincipal,
                    'code_allocation' => $codePrincipal,
                    'libelle_allocation' => BudgetLine::where('project_id', $lockedRequisition->project_id)
                        ->whereRaw('LOWER(TRIM(code)) = ?', [BudgetLine::normalizeCode($codePrincipal)])
                        ->value('libelle') ?? $demande->libelle_allocation,
                    'nature' => $artData['nature'] ?? $demande->nature,
                    'quantite' => $isService ? 0 : $qte,
                    'duree' => $isService ? $qte : 0,
                    'unite' => $artData['unite'] ?? $demande->unite,
                    'frais_unitaire' => $pu,
                    'total_ligne' => $totalLigne,
                ]);

                foreach ($request->file("articles.{$articleIndex}.justificatifs", []) as $justificatifIndex => $fileData) {
                    $uploadedFile = is_array($fileData) ? ($fileData['file'] ?? null) : $fileData;
                    if (! $uploadedFile instanceof UploadedFile || ! $uploadedFile->isValid()) {
                        continue;
                    }

                    $metadata = $request->input("articles.{$articleIndex}.justificatifs.{$justificatifIndex}", []);
                    $path = $uploadedFile->store('requisition-attachments', 'public');

                    DemandeJustificatif::create([
                        'demande_id' => $demande->id,
                        'description' => $metadata['description'] ?? $uploadedFile->getClientOriginalName(),
                        'date' => $metadata['date'] ?? now()->toDateString(),
                        'montant' => (float) ($metadata['montant'] ?? 0),
                        'file_path' => $path,
                        'original_name' => $uploadedFile->getClientOriginalName(),
                        'mime_type' => $uploadedFile->getClientMimeType(),
                    ]);
                }
            }

            $activeRate = DailyExchangeRate::getActiveRate();
            $conversion = DailyExchangeRate::convertToEur($montantTotal, $validated['devise'], $activeRate);

            $lockedRequisition->update([
                'caisse_decaissement' => $validated['caisse_decaissement'],
                'nature_requisition' => $natureRequisition,
                'devise' => $validated['devise'],
                'observation' => $observation,
                'montant_total' => $montantTotal,
                'montant_total_eur' => $conversion['montant_eur'],
                'taux_eur_usd' => $conversion['taux_eur_usd'],
                'taux_eur_cdf' => $conversion['taux_eur_cdf'],
                'status' => $resubmissionStatus,
            ]);

            if ($resubmissionStatus === 'visa_mp') {
                $budgetService->engageForRequisition($lockedRequisition, $activeRate);
            }

            $isPmCorrection = $user->canActAsRole('project_manager', $lockedRequisition->project_id)
                && $resubmissionStatus === 'visa_mp';

            $correctionRole = match (true) {
                $isPmCorrection => 'project_manager',
                $user->canActAsRole('finance') => 'finance',
                default => 'initiator',
            };

            $rejection = $lockedRequisition->signatures()->where('action', 'rejected')->latest('signed_at')->first();
            $source = $correctionRole === 'project_manager'
                ? $user->delegationSourceForRole('project_manager', $lockedRequisition->project_id)
                : null;
            $nomCustom = $source ? "{$user->name} (P.O. / Intérim de {$source->name})" : null;

            $signatureAction = $isPmCorrection ? 'approved' : 'resubmitted';
            $commentaire = $isPmCorrection
                ? ($rejection?->commentaire
                    ? "Visa MP après correction suite au rejet : {$rejection->commentaire}"
                    : "Visa MP après correction (statut précédent : {$previousStatus}).")
                : ($rejection?->commentaire
                    ? "Correction après rejet : {$rejection->commentaire}"
                    : "Correction enregistrée après retour au statut {$previousStatus}.");

            $this->enregistrerSignature(
                requisition: $lockedRequisition,
                user: $user,
                roleSignataire: $correctionRole,
                action: $signatureAction,
                commentaire: $commentaire,
                nomSignataireCustom: $nomCustom
            );

            // Si c'est la PAM qui corrige pour son projet géré (ex: Oussama Mizibora), on ré-appose également son visa PAM
            if ($isPmCorrection && $this->isDualPamProjectManager($user, $lockedRequisition)) {
                $pamSource = $user->delegationSourceForRole('admin_manager');
                $pamNomCustom = $pamSource ? "{$user->name} (P.O. / Intérim de {$pamSource->name})" : $user->name;

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'admin_manager',
                    action: 'approved',
                    commentaire: 'Visa PAM apposé conjointement après correction (Manager de projet & PAM).',
                    nomSignataireCustom: $pamNomCustom
                );
            }
        });

        $nextRole = match ($resubmissionStatus) {
            'draft' => 'project_manager',
            'visa_mp' => 'finance',
            'visa_pam' => 'admin_manager',
            'visa_admin' => 'director',
            'urgent_direction' => 'project_manager',
            default => null,
        };

        if ($nextRole !== null) {
            $this->notifierRole(
                roleCible: $nextRole,
                projectId: $nextRole === 'project_manager' ? $requisition->project_id : null,
                titre: 'Réquisition corrigée et resoumise',
                message: "La réquisition {$requisition->numero_requisition} a été corrigée et attend votre examen.",
                urgent: (bool) $requisition->is_urgent
            );
        }

        return Redirect::back()->with('success', 'Réquisition corrigée et resoumise à l’étape suivante.');
    }

    private function correctionResubmissionStatus(User $user, Requisition $requisition): ?string
    {
        $isOwner = $requisition->user_id === $user->id;

        if ($isOwner && $requisition->status === 'returned_to_beneficiary') {
            return 'draft';
        }
        if ($user->canActAsRole('project_manager', $requisition->project_id)
            && in_array($requisition->status, ['returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator'], true)
            && ($requisition->status !== 'returned_to_urgent_initiator' || $requisition->is_urgent)) {
            return 'visa_mp';
        }
        if ($isOwner && $requisition->status === 'draft') {
            return 'draft';
        }

        return null;
    }

    public function store(Request $request, SubmissionWindowService $windowService, BudgetEngagementService $budgetService)
    {
        $windowService->ensureDailyArchivingRan($budgetService);

        $validated = $request->validate([
            'nature_requisition' => ['required', 'in:Achat,Service'],
            'projet' => ['required', 'string', 'exists:projects,name'],
            'project_code' => ['nullable', 'string'],
            'target_month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
            'caisse_decaissement' => ['required', 'string', Rule::exists('cash_registers', 'name')->where('is_active', true)],
            'devise' => ['required', 'in:USD,FC,EUR'],
            'observation' => ['nullable', 'string'],
            'montant_total' => ['required', 'numeric', 'min:0'],
            'is_urgent' => ['sometimes', 'boolean'],
            'date_paiement' => ['nullable', 'date'],
            'date_livraison' => ['nullable', 'date'],
            'lignes' => ['required', 'array', 'min:1'],
            'lignes.*.activite' => ['required', 'string', 'max:255'],
            'lignes.*.code_activite' => ['nullable', 'string', 'max:100'],
            'lignes.*.quantite' => ['nullable', 'numeric', 'min:0'],
            'lignes.*.duree' => ['nullable', 'numeric', 'min:0'],
            'lignes.*.unite' => ['nullable', 'string', 'max:50'],
            'lignes.*.frais_unitaire' => ['required', 'numeric', 'min:0'],
            'lignes.*.total_ligne' => ['required', 'numeric', 'min:0'],
            'lignes.*.justificatifs' => ['nullable', 'array'],
        ]);

        $caisse = CashRegister::where('name', $validated['caisse_decaissement'])->firstOrFail();
        abort_unless(
            $caisse->devise === $validated['devise'],
            422,
            "Incohérence : la caisse « {$caisse->name} » fonctionne en {$caisse->devise}. La réquisition ne peut pas être créée en {$validated['devise']}."
        );

        $project = Project::where('name', $validated['projet'])->firstOrFail();
        $user = $request->user();
        $pamProjectId = $user->managedPamProjectId();

        abort_unless(
            $user->hasRole('beneficiary')
                || $user->hasRole('coordinator')
                || $user->hasRole('project_manager')
                || $user->hasRole('dso')
                || $pamProjectId !== null,
            403,
            'Seuls un bénéficiaire, un coordinateur, un DSO ou un Manager de Projet peut créer une réquisition.'
        );

        if ($user->hasRole('project_manager')) {
            abort_unless($user->project_id !== null && $user->project_id === $project->id, 403, 'Vous ne pouvez créer une réquisition que pour votre projet.');
        } elseif ($pamProjectId !== null && ! $user->hasRole('beneficiary') && ! $user->hasRole('coordinator') && ! $user->hasRole('dso')) {
            abort_unless($pamProjectId === (string) $project->id, 403, 'Vous ne pouvez créer une réquisition que pour le projet que vous gérez.');
        }

        if ($user->hasRole('coordinator')) {
            abort_unless($user->site_id !== null, 403, 'Vous n\'êtes affecté à aucun site opérationnel.');

            $isProjectInSite = $user->site->projects()->where('projects.id', $project->id)->exists();
            abort_unless(
                $isProjectInSite,
                403,
                "Sécurité : Le projet {$project->name} n'est pas rattaché au site que vous coordonnez."
            );
        }

        if ($user->hasRole('dso')) {
            $allowedIds = $user->accessibleProjectIds();
            abort_unless(
                in_array((string) $project->id, $allowedIds, true),
                403,
                "Sécurité : Vous n'êtes pas autorisé à créer une réquisition sur le projet {$project->name}."
            );
        }

        if (! $windowService->canProjectSubmit((string) $project->id)) {
            return Redirect::back()->withErrors([
                'projet' => "Hors délai de soumission (du 20 au 25 du mois). Aucune session spéciale n'est ouverte pour le projet {$project->name}. Demandez l'autorisation à la Directrice afin que la Finance ouvre une session spéciale.",
            ]);
        }

        $windowInfo = $windowService->getWindowInfo();
        $activeSession = $windowService->getActiveSessionForProject((string) $project->id);
        $allowedMonths = array_unique(array_filter([
            $windowInfo['current_month'],
            $windowInfo['next_month'],
            $activeSession?->allowed_target_month,
        ]));

        $targetMonth = $validated['target_month'] ?? $windowInfo['default_month'];
        if (! in_array($targetMonth, $allowedMonths, true)) {
            return Redirect::back()->withErrors([
                'target_month' => 'Le mois cible sélectionné n’est pas autorisé pour cette période.',
            ]);
        }

        $initialesProjet = strtoupper(substr($project->name, 0, 2));
        $moisCourant = now()->format('m');
        $anneeCourante = now()->year;

        $ordre = Requisition::where('project_id', $project->id)
            ->whereYear('created_at', $anneeCourante)
            ->whereMonth('created_at', now()->month)
            ->count() + 1;

        $numeroChronologique = sprintf('%s/%s/%03d', $initialesProjet, $moisCourant, $ordre);
        $isUrgent = $request->boolean('is_urgent');

        $conversion = DailyExchangeRate::convertToEur((float) $validated['montant_total'], $validated['devise']);

        $requisition = Requisition::create([
            'user_id' => $user->id,
            'project_id' => $project->id,
            'numero_requisition' => $numeroChronologique,
            'target_month' => $targetMonth,
            'nature_requisition' => $validated['nature_requisition'],
            'projet' => $validated['projet'],
            'project_code' => $initialesProjet,
            'caisse_decaissement' => $validated['caisse_decaissement'],
            'devise' => $validated['devise'],
            'observation' => $validated['observation'] ?? null,
            'derniere_observation' => null,
            'montant_total' => $validated['montant_total'],
            'montant_total_eur' => $conversion['montant_eur'],
            'taux_eur_usd' => $conversion['taux_eur_usd'],
            'taux_eur_cdf' => $conversion['taux_eur_cdf'],
            'is_urgent' => $isUrgent,
            'date_paiement' => $validated['date_paiement'] ?? null,
            'date_livraison' => $validated['date_livraison'] ?? null,
            'status' => 'draft',
        ]);

        $this->enregistrerSignature(
            $requisition,
            $user,
            'initiateur',
            'submitted',
            ($isUrgent ? 'Soumission URGENTE' : 'Soumission initiale')." (Mois cible : {$targetMonth})"
        );

        $this->notifierUtilisateur($user->id, 'Réquisition transmise', "Votre réquisition {$numeroChronologique} ({$targetMonth}) a été transmise avec succès au Manager de Projet.", $isUrgent);
        $this->notifierRole('project_manager', $project->id, $isUrgent ? 'URGENT : Réquisition à viser' : 'Nouvelle réquisition à viser', "La réquisition {$numeroChronologique} ({$requisition->montant_total} {$requisition->devise}) de {$user->name} attend votre visa.", $isUrgent);

        foreach ($request->input('lignes', []) as $ligneIndex => $ligne) {
            $demande = Demande::create([
                'requisition_id' => $requisition->id,
                'activite' => $ligne['activite'],
                'code_all_budget' => '',
                'code_allocation' => null,
                'nature' => $ligne['code_activite'] ?? null,
                'quantite' => $ligne['quantite'] ?? 0,
                'duree' => $ligne['duree'] ?? 0,
                'unite' => $ligne['unite'] ?? null,
                'frais_unitaire' => $ligne['frais_unitaire'],
                'total_ligne' => $ligne['total_ligne'],
            ]);

            $rawJustificatifs = $request->input("lignes.{$ligneIndex}.justificatifs", []);
            $uploadedJustificatifs = $request->file("lignes.{$ligneIndex}.justificatifs", []);

            if (! is_array($rawJustificatifs)) {
                $rawJustificatifs = [$rawJustificatifs];
            }
            if (! is_array($uploadedJustificatifs)) {
                $uploadedJustificatifs = [$uploadedJustificatifs];
            }

            foreach ($rawJustificatifs as $justifIndex => $justifData) {
                $uploadedFile = $uploadedJustificatifs[$justifIndex]['file'] ?? ($uploadedJustificatifs[$justifIndex] ?? null);
                if (! $uploadedFile || ! $uploadedFile instanceof UploadedFile || ! $uploadedFile->isValid()) {
                    continue;
                }

                $fileMeta = is_array($justifData) ? $justifData : [];
                $path = $uploadedFile->store('requisition-attachments', 'public');

                DemandeJustificatif::create([
                    'demande_id' => $demande->id,
                    'description' => $fileMeta['description'] ?? $uploadedFile->getClientOriginalName(),
                    'date' => $fileMeta['date'] ?? now()->toDateString(),
                    'montant' => (float) ($fileMeta['montant'] ?? 0),
                    'file_path' => $path,
                    'original_name' => $uploadedFile->getClientOriginalName(),
                    'mime_type' => $uploadedFile->getClientMimeType(),
                ]);
            }
        }

        return Redirect::route('dashboard')->with('success', "Réquisition {$numeroChronologique} ({$targetMonth}) enregistrée avec succès.");
    }

    public function managerDecision(Request $request, Requisition $requisition, BudgetEngagementService $budgetService)
    {
        $user = $request->user();

        abort_unless(
            $user?->canActAsRole('project_manager', $requisition->project_id),
            403,
            'Action réservée au Manager de Projet actif (ou à son Adjoint dûment délégué).'
        );
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');
        abort_unless($this->isAwaitingProjectManagerDecision($requisition), 403,
            'La réquisition n\'est pas dans un statut en attente de l\'arbitrage du Manager de Projet.');

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'pin' => ['nullable', 'string'],
            'password' => ['nullable', 'string'],
            'observation' => ['nullable', 'string', 'max:5000'],
            'caisse_decaissement' => [
                'nullable',
                'string',
                'max:255',
                Rule::exists('cash_registers', 'name')->where('is_active', true),
            ],
            'motif_rejet' => ['required_if:decision,reject', 'nullable', 'string', 'max:5000'],

            'articles' => ['nullable', 'array'],
            'articles.*.id' => ['required_with:articles', 'string'],
            'articles.*.activite' => ['required_with:articles', 'string', 'max:255'],
            'articles.*.quantiteOuDuree' => ['required_with:articles', 'numeric', 'min:0'],
            'articles.*.prixUnitaire' => ['required_with:articles', 'numeric', 'min:0'],
            'articles.*.code_allocation' => ['nullable', 'string', 'max:255'],

            'articles.*.splits' => ['nullable', 'array'],
            'articles.*.splits.*.code_allocation' => ['required_with:articles.*.splits', 'string', 'max:255'],
            'articles.*.splits.*.montant' => ['required_with:articles.*.splits', 'numeric', 'min:0.01'],
        ]);

        if ($validated['decision'] === 'approve') {
            $secret = $validated['pin'] ?? $validated['password'] ?? $request->input('pin') ?? $request->input('password');

            if (! $this->verifierSecretSignature($user, $secret)) {
                return Redirect::back()->withErrors([
                    'pin' => 'Signature refusée : Code PIN (ou mot de passe) incorrect.',
                    'password' => 'Signature refusée : Code PIN (ou mot de passe) incorrect.',
                ]);
            }
        }

        $wasDualPamSigned = false;

        try {
            DB::transaction(function () use ($validated, $requisition, $user, $budgetService, &$wasDualPamSigned) {
                $lockedRequisition = Requisition::query()->with('project')->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

                abort_unless(
                    ! $lockedRequisition->is_archived
                        && $user->canActAsRole('project_manager', $lockedRequisition->project_id)
                        && $this->isAwaitingProjectManagerDecision($lockedRequisition),
                    403,
                    'La réquisition n\'est pas dans un statut en attente de l\'arbitrage du Manager de Projet.'
                );

                $delegationSource = $user->delegationSourceForRole('project_manager', $lockedRequisition->project_id);
                $signataireNom = $delegationSource
                    ? "{$user->name} (P.O. / Intérim de {$delegationSource->name})"
                    : $user->name;

                if ($validated['decision'] === 'approve') {
                    $budgetService->releaseForRequisition($lockedRequisition);

                    $caisseChoisie = $validated['caisse_decaissement'] ?? $lockedRequisition->caisse_decaissement;
                    $caisseModel = CashRegister::where('name', $caisseChoisie)->first();
                    if ($caisseModel && $caisseModel->devise !== $lockedRequisition->devise) {
                        throw new \RuntimeException(
                            "Incohérence : la caisse « {$caisseModel->name} » fonctionne en {$caisseModel->devise}, alors que la réquisition est en {$lockedRequisition->devise}."
                        );
                    }

                    $demandes = $lockedRequisition->demandes()->lockForUpdate()->get()->keyBy('id');
                    $nouveauMontantTotal = 0;
                    $activeRate = DailyExchangeRate::getActiveRate();

                    if (! empty($validated['articles'])) {
                        foreach ($validated['articles'] as $artData) {
                            $demande = $demandes->get($artData['id']);
                            if (! $demande) {
                                continue;
                            }

                            $qte = (float) $artData['quantiteOuDuree'];
                            $pu = (float) $artData['prixUnitaire'];
                            $totalLigne = round($qte * $pu, 2);
                            $nouveauMontantTotal += $totalLigne;

                            $codePrincipal = trim((string) ($artData['code_allocation'] ?? ''));
                            $splitsData = $artData['splits'] ?? [];

                            if (! empty($splitsData)) {
                                $sommeSplits = round(array_sum(array_column($splitsData, 'montant')), 2);
                                if (abs($sommeSplits - $totalLigne) > 0.05) {
                                    throw new \RuntimeException(
                                        "Erreur de ventilation sur « {$demande->activite} » : La somme des montants ventilés ({$sommeSplits} {$lockedRequisition->devise}) doit être exactement égale au total de la ligne ({$totalLigne} {$lockedRequisition->devise})."
                                    );
                                }

                                foreach ($splitsData as $split) {
                                    $codeNorm = BudgetLine::normalizeCode($split['code_allocation']);
                                    $bLine = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->lockForUpdate()
                                        ->first();

                                    if ($bLine) {
                                        $needed = $budgetService->convertToLineCurrency((float) $split['montant'], $lockedRequisition->devise, $bLine->devise ?: 'EUR', $activeRate);
                                        if ($needed > (float) $bLine->solde) {
                                            throw new \RuntimeException(
                                                "Dépassement sur code ventilé {$bLine->code} : Nécessite {$needed} {$bLine->devise} ({$split['montant']} {$lockedRequisition->devise}), solde dispo : {$bLine->solde} {$bLine->devise}."
                                            );
                                        }
                                    }
                                }

                                $demande->splits()->delete();
                                foreach ($splitsData as $split) {
                                    $codeNorm = BudgetLine::normalizeCode($split['code_allocation']);
                                    $libelle = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->value('libelle') ?? 'Ventilation';

                                    DemandeSplit::create([
                                        'demande_id' => $demande->id,
                                        'code_allocation' => trim($split['code_allocation']),
                                        'libelle_allocation' => $libelle,
                                        'montant' => (float) $split['montant'],
                                    ]);
                                }

                                $codePrincipal = $splitsData[0]['code_allocation'];
                            } else {
                                $demande->splits()->delete();

                                if (! empty($codePrincipal)) {
                                    $codeNorm = BudgetLine::normalizeCode($codePrincipal);
                                    $bLine = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->lockForUpdate()
                                        ->first();

                                    if ($bLine) {
                                        $needed = $budgetService->convertToLineCurrency($totalLigne, $lockedRequisition->devise, $bLine->devise ?: 'EUR', $activeRate);
                                        if ($needed > (float) $bLine->solde) {
                                            throw new \RuntimeException(
                                                "Dépassement sur {$bLine->code} : Nécessite {$needed} {$bLine->devise} ({$totalLigne} {$lockedRequisition->devise}), solde dispo : {$bLine->solde} {$bLine->devise}."
                                            );
                                        }
                                    }
                                }
                            }

                            $isService = strtolower($lockedRequisition->nature_requisition) === 'service';
                            $demande->update([
                                'activite' => $artData['activite'],
                                'quantite' => $isService ? 0 : $qte,
                                'duree' => $isService ? $qte : 0,
                                'frais_unitaire' => $pu,
                                'total_ligne' => $totalLigne,
                                'code_allocation' => $codePrincipal,
                                'code_all_budget' => $codePrincipal,
                                'libelle_allocation' => BudgetLine::where('project_id', $lockedRequisition->project_id)
                                    ->whereRaw('LOWER(TRIM(code)) = ?', [BudgetLine::normalizeCode($codePrincipal)])
                                    ->value('libelle') ?? $demande->libelle_allocation,
                            ]);
                        }
                    } else {
                        $nouveauMontantTotal = (float) $lockedRequisition->montant_total;
                    }

                    $conversion = DailyExchangeRate::convertToEur($nouveauMontantTotal, $lockedRequisition->devise, $activeRate);

                    $commentaireSignature = ! empty($validated['observation'])
                        ? $validated['observation']
                        : "Visa MP accordé. Caisse : {$caisseChoisie}";

                    $lockedRequisition->update([
                        'status' => 'visa_mp',
                        'caisse_decaissement' => $caisseChoisie,
                        'montant_total' => $nouveauMontantTotal,
                        'montant_total_eur' => $conversion['montant_eur'],
                        'taux_eur_usd' => $conversion['taux_eur_usd'],
                        'taux_eur_cdf' => $conversion['taux_eur_cdf'],
                        'derniere_observation' => $validated['observation'] ?? null,
                    ]);

                    $budgetService->engageForRequisition($lockedRequisition, $activeRate);

                    $this->enregistrerSignature(
                        requisition: $lockedRequisition,
                        user: $user,
                        roleSignataire: 'project_manager',
                        action: 'approved',
                        commentaire: $commentaireSignature,
                        nomSignataireCustom: $signataireNom
                    );

                    // LOGIQUE SPÉCIALE PAM = MANAGER DU PROJET (ex : Oussama Mizibora) :
                    // Elle signe en tant que Project Manager ET directement en tant que PAM avant l'envoi aux Finances.
                    $wasDualPamSigned = $this->isDualPamProjectManager($user, $lockedRequisition);

                    if ($wasDualPamSigned) {
                        $pamDelegationSource = $user->delegationSourceForRole('admin_manager');
                        $pamSignataireNom = $pamDelegationSource
                            ? "{$user->name} (P.O. / Intérim de {$pamDelegationSource->name})"
                            : $user->name;

                        $pamComment = ! empty($validated['observation'])
                            ? $validated['observation']
                            : "Visa PAM apposé conjointement avec le Visa MP (Projet {$lockedRequisition->projet}).";

                        $this->enregistrerSignature(
                            requisition: $lockedRequisition,
                            user: $user,
                            roleSignataire: 'admin_manager',
                            action: 'approved',
                            commentaire: $pamComment,
                            nomSignataireCustom: $pamSignataireNom
                        );
                    }

                    $this->notifierUtilisateur(
                        userId: $user->id,
                        titre: $wasDualPamSigned ? 'Visas MP & PAM accordés' : 'Visa MP accordé',
                        message: $wasDualPamSigned
                            ? "Vous avez apposé vos signatures certifiées (MP + PAM) sur la réquisition {$lockedRequisition->numero_requisition}. Transmise aux Finances."
                            : "Vous avez apposé votre signature certifiée sur la réquisition {$lockedRequisition->numero_requisition}."
                    );

                    if ($lockedRequisition->user_id !== $user->id) {
                        $this->notifierUtilisateur(
                            userId: $lockedRequisition->user_id,
                            titre: $wasDualPamSigned ? 'Visas MP & PAM accordés' : 'Visa Manager de Projet accordé',
                            message: $wasDualPamSigned
                                ? "Votre réquisition {$lockedRequisition->numero_requisition} a été visée (MP + PAM) et transmise aux Finances."
                                : "Votre réquisition {$lockedRequisition->numero_requisition} a été visée par le MP et transmise aux Finances."
                        );
                    }

                    $this->notifierRole(
                        roleCible: 'finance',
                        projectId: null,
                        titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition pour visa financier' : 'Nouvelle réquisition pour contrôle financier',
                        message: $wasDualPamSigned
                            ? "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->projet}) attend le visa des Finances (Visas MP & PAM déjà apposés)."
                            : "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->projet}) est en attente de visa des Finances.",
                        urgent: (bool) $lockedRequisition->is_urgent
                    );

                    return;
                }

                // Rejet par le Manager de Projet : libère l'engagement éventuel et retourne à l'initiateur
                $budgetService->releaseForRequisition($lockedRequisition);

                $lockedRequisition->update([
                    'status' => 'returned_to_beneficiary',
                    'derniere_observation' => $validated['motif_rejet'],
                ]);

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'project_manager',
                    action: 'rejected',
                    commentaire: $validated['motif_rejet'],
                    nomSignataireCustom: $signataireNom
                );

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Réquisition retournée pour correction',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été retournée par le Manager de Projet : {$validated['motif_rejet']}"
                );
            });
        } catch (\RuntimeException $e) {
            return Redirect::back()->withErrors([
                'general' => $e->getMessage(),
                'pin' => $e->getMessage(),
            ]);
        }

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? ($wasDualPamSigned
                    ? 'Visas Manager de Projet & PAM accordés avec engagement budgétaire. Dossier transmis aux Finances.'
                    : 'Visa Manager de Projet accordé avec engagement budgétaire. Dossier transmis aux Finances.')
                : 'Réquisition retournée à l’initiateur pour correction.'
        );
    }

    private function isDualPamProjectManager(User $user, Requisition $requisition): bool
    {
        if (! $user->canActAsRole('admin_manager')) {
            return false;
        }

        if ($user->managedPamProjectId() === (string) $requisition->project_id) {
            return true;
        }

        return (bool) $requisition->project?->isManagedByPam();
    }

    private function isAwaitingProjectManagerDecision(Requisition $requisition): bool
    {
        return in_array($requisition->status, ['draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager'], true)
            || ($requisition->is_urgent && $requisition->status === 'urgent_direction');
    }

    public function adminDecision(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless(
            $user?->canActAsRole('admin_manager'),
            403,
            'Action réservée au PAM actif (ou à son Adjoint dûment délégué).'
        );
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');
        abort_unless(
            $requisition->status === 'visa_pam',
            403,
            'Cette réquisition n’est pas en attente de visa du PAM.'
        );

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'pin' => ['nullable', 'string'],
            'password' => ['nullable', 'string'],
            'observation' => ['nullable', 'string', 'max:5000'],
            'motif_rejet' => ['required_if:decision,reject', 'nullable', 'string', 'max:5000'],
        ]);

        if ($validated['decision'] === 'approve') {
            $secret = $validated['pin'] ?? $validated['password'] ?? $request->input('pin') ?? $request->input('password');

            if (! $this->verifierSecretSignature($user, $secret)) {
                return Redirect::back()->withErrors([
                    'pin' => 'Signature refusée : Code PIN (ou mot de passe) administratif incorrect.',
                    'password' => 'Signature refusée : Code PIN (ou mot de passe) administratif incorrect.',
                ]);
            }
        }

        DB::transaction(function () use ($validated, $requisition, $user) {
            $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                ! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_pam',
                403,
                'Cette réquisition n’est plus en attente de visa du PAM.'
            );

            $delegationSource = $user->delegationSourceForRole('admin_manager');
            $signataireNom = $delegationSource
                ? "{$user->name} (P.O. / Intérim de {$delegationSource->name})"
                : $user->name;

            if ($validated['decision'] === 'approve') {
                $commentaireSignature = ! empty($validated['observation'])
                    ? $validated['observation']
                    : 'Visa de contrôle administratif (PAM) accordé.';

                $lockedRequisition->update([
                    'status' => 'visa_admin',
                    'derniere_observation' => $validated['observation'] ?? null,
                ]);

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'admin_manager',
                    action: 'approved',
                    commentaire: $commentaireSignature,
                    nomSignataireCustom: $signataireNom
                );

                $this->notifierUtilisateur(
                    userId: $user->id,
                    titre: 'Visa PAM accordé',
                    message: "Vous avez visé administrativement la réquisition {$lockedRequisition->numero_requisition} et transmis le dossier à la Direction Générale."
                );

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Visa Administratif (PAM) accordé',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été visée par le PAM et transmise à la Direction Générale."
                );

                $this->notifierRole(
                    roleCible: 'director',
                    projectId: null,
                    titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition pour approbation finale' : 'Nouvelle réquisition pour approbation finale',
                    message: "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est prête pour votre approbation finale.",
                    urgent: (bool) $lockedRequisition->is_urgent
                );

                return;
            }

            $lockedRequisition->update([
                'status' => 'returned_to_project_manager',
                'derniere_observation' => $validated['motif_rejet'],
            ]);

            $this->enregistrerSignature(
                requisition: $lockedRequisition,
                user: $user,
                roleSignataire: 'admin_manager',
                action: 'rejected',
                commentaire: $validated['motif_rejet'],
                nomSignataireCustom: $signataireNom
            );

            $this->notifierUtilisateur(
                userId: $lockedRequisition->user_id,
                titre: 'Réquisition renvoyée par le PAM',
                message: "La réquisition {$lockedRequisition->numero_requisition} a été retournée : {$validated['motif_rejet']}"
            );

            $this->notifierRole(
                roleCible: 'project_manager',
                projectId: $lockedRequisition->project_id,
                titre: 'Réquisition retournée par le PAM',
                message: "La réquisition {$lockedRequisition->numero_requisition} a été retournée par le PAM pour modification par le Manager de Projet : {$validated['motif_rejet']}"
            );
        });

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? 'Visa administratif (PAM) accordé avec succès. Transmis à la Direction Générale.'
                : 'Dossier renvoyé au Manager de Projet pour modification.'
        );
    }

    public function financeDecision(Request $request, Requisition $requisition, BudgetEngagementService $budgetService)
    {
        $user = $request->user();

        abort_unless(
            $user?->canActAsRole('finance'),
            403,
            'Action réservée au Manager des Finances actif (ou à son Adjoint dûment délégué).'
        );
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');

        abort_unless(
            $requisition->status === 'visa_mp',
            403,
            'Cette réquisition n’a pas encore été visée par le PM et ne peut être traitée par les Finances.'
        );

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'pin' => ['nullable', 'string'],
            'password' => ['nullable', 'string'],
            'observation' => ['nullable', 'string', 'max:5000'],
            'caisse_decaissement' => [
                'nullable',
                'string',
                'max:255',
                Rule::exists('cash_registers', 'name')->where('is_active', true),
            ],
            'motif_rejet' => ['required_if:decision,reject', 'nullable', 'string', 'max:5000'],

            'articles' => ['nullable', 'array'],
            'articles.*.id' => ['required_with:articles', 'string'],
            'articles.*.activite' => ['required_with:articles', 'string', 'max:255'],
            'articles.*.quantiteOuDuree' => ['required_with:articles', 'numeric', 'min:0'],
            'articles.*.prixUnitaire' => ['required_with:articles', 'numeric', 'min:0'],
            'articles.*.code_allocation' => ['nullable', 'string', 'max:255'],

            'articles.*.splits' => ['nullable', 'array'],
            'articles.*.splits.*.code_allocation' => ['required_with:articles.*.splits', 'string', 'max:255'],
            'articles.*.splits.*.montant' => ['required_with:articles.*.splits', 'numeric', 'min:0.01'],
        ]);

        if ($validated['decision'] === 'approve') {
            $secret = $validated['pin'] ?? $validated['password'] ?? $request->input('pin') ?? $request->input('password');

            if (! $this->verifierSecretSignature($user, $secret)) {
                return Redirect::back()->withErrors([
                    'pin' => 'Signature refusée : Code PIN (ou mot de passe) financier incorrect.',
                    'password' => 'Signature refusée : Code PIN (ou mot de passe) financier incorrect.',
                ]);
            }
        }

        $skippedToDirector = false;

        try {
            DB::transaction(function () use ($validated, $requisition, $user, $budgetService, &$skippedToDirector) {
                $lockedRequisition = Requisition::query()->with('project')->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

                abort_unless(
                    ! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_mp',
                    403,
                    'Cette réquisition n’est plus en attente de visa financier.'
                );

                $delegationSource = $user->delegationSourceForRole('finance');
                $signataireNom = $delegationSource
                    ? "{$user->name} (P.O. / Intérim de {$delegationSource->name})"
                    : $user->name;

                if ($validated['decision'] === 'approve') {
                    $budgetService->releaseForRequisition($lockedRequisition);

                    $caisseChoisie = $validated['caisse_decaissement'] ?? $lockedRequisition->caisse_decaissement;
                    $caisseModel = CashRegister::where('name', $caisseChoisie)->first();
                    if ($caisseModel && $caisseModel->devise !== $lockedRequisition->devise) {
                        throw new \RuntimeException(
                            "Incohérence : la caisse « {$caisseModel->name} » fonctionne en {$caisseModel->devise}, la réquisition est en {$lockedRequisition->devise}."
                        );
                    }

                    $demandes = $lockedRequisition->demandes()->lockForUpdate()->get()->keyBy('id');
                    $nouveauMontantTotal = 0;
                    $activeRate = DailyExchangeRate::getActiveRate();

                    if (! empty($validated['articles'])) {
                        foreach ($validated['articles'] as $artData) {
                            $demande = $demandes->get($artData['id']);
                            if (! $demande) {
                                continue;
                            }

                            $qte = (float) $artData['quantiteOuDuree'];
                            $pu = (float) $artData['prixUnitaire'];
                            $totalLigne = round($qte * $pu, 2);
                            $nouveauMontantTotal += $totalLigne;

                            $codePrincipal = trim((string) ($artData['code_allocation'] ?? ''));
                            $splitsData = $artData['splits'] ?? [];

                            if (! empty($splitsData)) {
                                $sommeSplits = round(array_sum(array_column($splitsData, 'montant')), 2);
                                if (abs($sommeSplits - $totalLigne) > 0.05) {
                                    throw new \RuntimeException(
                                        "Erreur de ventilation sur « {$demande->activite} » : La somme des montants ventilés ({$sommeSplits} {$lockedRequisition->devise}) doit être exactement égale au total de la ligne ({$totalLigne} {$lockedRequisition->devise})."
                                    );
                                }

                                foreach ($splitsData as $split) {
                                    $codeNorm = BudgetLine::normalizeCode($split['code_allocation']);
                                    $bLine = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->lockForUpdate()
                                        ->first();

                                    if ($bLine) {
                                        $needed = $budgetService->convertToLineCurrency((float) $split['montant'], $lockedRequisition->devise, $bLine->devise ?: 'EUR', $activeRate);
                                        if ($needed > (float) $bLine->solde) {
                                            throw new \RuntimeException(
                                                "Dépassement sur code ventilé {$bLine->code} : Nécessite {$needed} {$bLine->devise} ({$split['montant']} {$lockedRequisition->devise}), solde dispo : {$bLine->solde} {$bLine->devise}."
                                            );
                                        }
                                    }
                                }

                                $demande->splits()->delete();
                                foreach ($splitsData as $split) {
                                    $codeNorm = BudgetLine::normalizeCode($split['code_allocation']);
                                    $libelle = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->value('libelle') ?? 'Ventilation';

                                    DemandeSplit::create([
                                        'demande_id' => $demande->id,
                                        'code_allocation' => trim($split['code_allocation']),
                                        'libelle_allocation' => $libelle,
                                        'montant' => (float) $split['montant'],
                                    ]);
                                }

                                $codePrincipal = $splitsData[0]['code_allocation'];
                            } else {
                                $demande->splits()->delete();

                                if (! empty($codePrincipal)) {
                                    $codeNorm = BudgetLine::normalizeCode($codePrincipal);
                                    $bLine = BudgetLine::where('project_id', $lockedRequisition->project_id)
                                        ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                                        ->lockForUpdate()
                                        ->first();

                                    if ($bLine) {
                                        $needed = $budgetService->convertToLineCurrency($totalLigne, $lockedRequisition->devise, $bLine->devise ?: 'EUR', $activeRate);
                                        if ($needed > (float) $bLine->solde) {
                                            throw new \RuntimeException(
                                                "Dépassement sur {$bLine->code} : Nécessite {$needed} {$bLine->devise} ({$totalLigne} {$lockedRequisition->devise}), solde dispo : {$bLine->solde} {$bLine->devise}."
                                            );
                                        }
                                    }
                                }
                            }

                            $isService = strtolower($lockedRequisition->nature_requisition) === 'service';
                            $demande->update([
                                'activite' => $artData['activite'],
                                'quantite' => $isService ? 0 : $qte,
                                'duree' => $isService ? $qte : 0,
                                'frais_unitaire' => $pu,
                                'total_ligne' => $totalLigne,
                                'code_allocation' => $codePrincipal,
                                'code_all_budget' => $codePrincipal,
                                'libelle_allocation' => BudgetLine::where('project_id', $lockedRequisition->project_id)
                                    ->whereRaw('LOWER(TRIM(code)) = ?', [BudgetLine::normalizeCode($codePrincipal)])
                                    ->value('libelle') ?? $demande->libelle_allocation,
                            ]);
                        }
                    } else {
                        $nouveauMontantTotal = (float) $lockedRequisition->montant_total;
                    }

                    $conversion = DailyExchangeRate::convertToEur($nouveauMontantTotal, $lockedRequisition->devise, $activeRate);

                    // Si le visa PAM a déjà été apposé conjointement avec le visa MP (ex: projet Oussama Mizibora)
                    // après un éventuel rejet précédent, on passe directement à l'approbation de la Directrice (visa_admin).
                    $lastRejectionAt = $lockedRequisition->signatures()
                        ->where('action', 'rejected')
                        ->max('signed_at');

                    $hasPamVisaAlready = $lockedRequisition->signatures()
                        ->where('role_signataire', 'admin_manager')
                        ->where('action', 'approved')
                        ->when($lastRejectionAt, fn ($q) => $q->where('signed_at', '>=', $lastRejectionAt))
                        ->exists();

                    $skippedToDirector = $hasPamVisaAlready;
                    $nextStatus = $skippedToDirector ? 'visa_admin' : 'visa_pam';

                    $lockedRequisition->update([
                        'status' => $nextStatus,
                        'caisse_decaissement' => $caisseChoisie,
                        'montant_total' => $nouveauMontantTotal,
                        'montant_total_eur' => $conversion['montant_eur'],
                        'taux_eur_usd' => $conversion['taux_eur_usd'],
                        'taux_eur_cdf' => $conversion['taux_eur_cdf'],
                        'derniere_observation' => $validated['observation'] ?? null,
                    ]);

                    $budgetService->engageForRequisition($lockedRequisition, $activeRate);

                    $commentaireSignature = ! empty($validated['observation'])
                        ? $validated['observation']
                        : "Visa financier accordé avec ajustements comptables. Caisse : {$caisseChoisie}";

                    $this->enregistrerSignature(
                        requisition: $lockedRequisition,
                        user: $user,
                        roleSignataire: 'finance',
                        action: 'approved',
                        commentaire: $commentaireSignature,
                        nomSignataireCustom: $signataireNom
                    );

                    $this->notifierUtilisateur(
                        userId: $user->id,
                        titre: 'Visa Financier accordé',
                        message: $skippedToDirector
                            ? "Vous avez validé {$lockedRequisition->numero_requisition} avec succès. Transmise directement à la Direction Générale (visa PAM déjà apposé)."
                            : "Vous avez validé {$lockedRequisition->numero_requisition} avec succès."
                    );

                    $this->notifierUtilisateur(
                        userId: $lockedRequisition->user_id,
                        titre: 'Visa Financier accordé',
                        message: $skippedToDirector
                            ? "Le visa financier a été accordé pour votre réquisition {$lockedRequisition->numero_requisition}. Transmise directement à la Direction Générale."
                            : "Le visa financier a été accordé pour votre réquisition {$lockedRequisition->numero_requisition}. Transmise au PAM."
                    );

                    if ($skippedToDirector) {
                        $this->notifierRole(
                            roleCible: 'director',
                            projectId: null,
                            titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition pour approbation finale' : 'Nouvelle réquisition pour approbation finale',
                            message: "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est prête pour votre approbation finale.",
                            urgent: (bool) $lockedRequisition->is_urgent
                        );
                    } else {
                        $this->notifierRole(
                            roleCible: 'admin_manager',
                            projectId: null,
                            titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition en attente de visa administratif' : 'Réquisition en attente de visa administratif (PAM)',
                            message: "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est prête pour votre examen administratif.",
                            urgent: (bool) $lockedRequisition->is_urgent
                        );
                    }

                    return;
                }

                $lockedRequisition->update([
                    'status' => 'returned_to_project_manager',
                    'derniere_observation' => $validated['motif_rejet'],
                ]);

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'finance',
                    action: 'rejected',
                    commentaire: $validated['motif_rejet'],
                    nomSignataireCustom: $signataireNom
                );

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Réquisition retournée par les Finances',
                    message: "La réquisition {$lockedRequisition->numero_requisition} a été retournée : {$validated['motif_rejet']}"
                );

                $this->notifierRole(
                    roleCible: 'project_manager',
                    projectId: $lockedRequisition->project_id,
                    titre: 'Réquisition retournée par les Finances',
                    message: "La réquisition {$lockedRequisition->numero_requisition} a été renvoyée par les Finances : {$validated['motif_rejet']}"
                );
            });
        } catch (\RuntimeException $e) {
            return Redirect::back()->withErrors([
                'general' => $e->getMessage(),
                'pin' => $e->getMessage(),
            ]);
        }

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? ($skippedToDirector
                    ? 'Visa financier accordé (Visa PAM déjà apposé). Dossier transmis directement à la Direction Générale.'
                    : 'Visa financier accordé avec ajustements comptables enregistrés. Dossier transmis au PAM.')
                : 'Dossier renvoyé au Manager de Projet pour arbitrage.'
        );
    }

    public function directorDecision(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless(
            $user?->canApproveAsDirector(),
            403,
            'Action réservée exclusivement à la Direction Générale (ou à son Adjoint/Intérimaire dûment délégué).'
        );
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');
        abort_unless(
            $requisition->status === 'visa_admin',
            403,
            'Cette réquisition n’est pas en attente d’approbation finale.'
        );

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'pin' => ['nullable', 'string'],
            'password' => ['nullable', 'string'],
            'observation' => ['nullable', 'string', 'max:5000'],
            'motif_rejet' => ['required_if:decision,reject', 'nullable', 'string', 'max:5000'],
        ]);

        if ($validated['decision'] === 'approve') {
            $secret = $validated['pin'] ?? $validated['password'] ?? $request->input('pin') ?? $request->input('password');

            if (! $this->verifierSecretSignature($user, $secret)) {
                return Redirect::back()->withErrors([
                    'pin' => 'Signature refusée : Code PIN (ou mot de passe) de la Direction incorrect.',
                    'password' => 'Signature refusée : Code PIN (ou mot de passe) de la Direction incorrect.',
                ]);
            }
        }

        DB::transaction(function () use ($validated, $requisition, $user) {
            $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            abort_unless(! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_admin', 403, 'Cette réquisition n’est plus en attente d’approbation finale.');

            $delegationSource = $user->delegationSourceForRole('director');
            $isInterim = (! $user->hasRole('director') && (bool) $user->is_director_interim) || $delegationSource !== null;
            $signataireNom = $delegationSource
                ? "{$user->name} (P.O. / Intérim de {$delegationSource->name})"
                : ($isInterim ? "{$user->name} (P.O. / Intérim)" : $user->name);

            if ($validated['decision'] === 'approve') {
                $lockedRequisition->update([
                    'status' => 'ready_for_payment_request',
                    'derniere_observation' => $validated['observation'] ?? null,
                ]);

                $isService = strtolower($lockedRequisition->nature_requisition) === 'service';
                $destinataire = $isService ? 'Manager de Projet' : 'Responsable des Achats (Purchaser)';

                $commentaireDefaut = $isInterim
                    ? "Approbation finale accordée pour ordre / intérim. Redirigée vers le {$destinataire} pour Payment Request."
                    : "Approbation finale accordée par la Direction. Redirigée vers le {$destinataire} pour Payment Request.";

                $commentaireSignature = ! empty($validated['observation']) ? $validated['observation'] : $commentaireDefaut;

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'director',
                    action: 'approved',
                    commentaire: $commentaireSignature,
                    nomSignataireCustom: $signataireNom
                );

                if ($isService) {
                    $this->notifierRole(
                        roleCible: 'project_manager',
                        projectId: $lockedRequisition->project_id,
                        titre: 'Payment Request à établir (Service)',
                        message: "La réquisition de service {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est approuvée. Créez le Payment Request depuis votre dashboard.",
                        urgent: (bool) $lockedRequisition->is_urgent
                    );
                } else {
                    $this->notifierRole(
                        roleCible: 'purchaser',
                        projectId: null,
                        titre: 'Payment Request à établir (Achat)',
                        message: "La réquisition d'achat {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est approuvée. Créez le Payment Request depuis votre dashboard.",
                        urgent: (bool) $lockedRequisition->is_urgent
                    );
                }

                $mentionAuteur = $isInterim ? 'la Direction Générale (Pour ordre / Intérim)' : 'la Directrice Générale';

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Réquisition Approuvée (Prête pour Payment Request)',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été approuvée par {$mentionAuteur} et redirigée vers le {$destinataire}."
                );

                return;
            }

            $lockedRequisition->update([
                'status' => 'returned_to_project_manager',
                'derniere_observation' => $validated['motif_rejet'],
            ]);

            $this->enregistrerSignature(
                requisition: $lockedRequisition,
                user: $user,
                roleSignataire: 'director',
                action: 'rejected',
                commentaire: $validated['motif_rejet'],
                nomSignataireCustom: $signataireNom
            );

            $this->notifierUtilisateur(
                userId: $lockedRequisition->user_id,
                titre: 'Réquisition refusée par la Direction',
                message: "Votre réquisition {$lockedRequisition->numero_requisition} a été refusée : {$validated['motif_rejet']}"
            );

            $this->notifierRole(
                roleCible: 'project_manager',
                projectId: $lockedRequisition->project_id,
                titre: 'Réquisition refusée par la Direction',
                message: "La réquisition {$lockedRequisition->numero_requisition} a été retournée au Manager de Projet par la Direction pour modification : {$validated['motif_rejet']}"
            );
        });

        $isInterim = ! $user->hasRole('director') && (bool) $user->is_director_interim;
        $isService = strtolower($requisition->nature_requisition) === 'service';
        $cibleLabel = $isService ? 'au Manager de Projet' : 'au Responsable des Achats';

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? ($isInterim
                    ? "Approbation finale accordée pour ordre / intérim. Dossier redirigé {$cibleLabel} pour le Payment Request."
                    : "Approbation finale accordée avec succès. Dossier redirigé {$cibleLabel} pour le Payment Request.")
                : 'Dossier rejeté par la Direction et renvoyé au Manager de Projet.'
        );
    }

    protected function verifierSecretSignature(User $user, ?string $secret): bool
    {
        if (empty($secret)) {
            return false;
        }

        if (! empty($user->signature_pin) && Hash::check($secret, $user->signature_pin)) {
            return true;
        }

        if (! empty($user->password) && Hash::check($secret, $user->password)) {
            return true;
        }

        return false;
    }

    protected function enregistrerSignature(
        Requisition $requisition,
        User $user,
        string $roleSignataire,
        string $action,
        ?string $commentaire = null,
        ?string $nomSignataireCustom = null
    ): void {
        $now = now();
        $hash = hash('sha256', $requisition->id.$user->id.$roleSignataire.$action.$now->toIso8601String().config('app.key'));

        $rolePrefix = match ($roleSignataire) {
            'project_manager' => 'MP',
            'finance' => 'MF',
            'admin_manager' => 'MA',
            'director' => 'DG',
            'purchaser' => 'AC',
            default => 'INIT',
        };

        $userInitials = strtoupper(substr($user->name, 0, 2));
        $signatureCode = sprintf('BP-SIG-%s-%s-%s-%s', $rolePrefix, $userInitials, $now->format('ymd'), strtoupper(substr($hash, 0, 4)));

        RequisitionSignature::create([
            'requisition_id' => $requisition->id,
            'user_id' => $user->id,
            'role_signataire' => $roleSignataire,
            'nom_signataire' => $nomSignataireCustom ?: $user->name,
            'action' => $action,
            'commentaire' => $commentaire,
            'signature_code' => $signatureCode,
            'signature_hash' => $hash,
            'signed_at' => $now,
        ]);
    }

    protected function notifierRole(string $roleCible, ?string $projectId, string $titre, string $message, bool $urgent = false): void
    {
        $users = User::activeValidatorsFor($roleCible, $projectId);

        foreach ($users as $u) {
            $this->notifierUtilisateur($u->id, $titre, $message, $urgent);
        }
    }

    protected function notifierUtilisateur(string $userId, string $titre, string $message, bool $urgent = false): void
    {
        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(),
            'type' => 'App\\Notifications\\RequisitionWorkflowNotification',
            'notifiable_type' => 'App\\Models\\User',
            'notifiable_id' => $userId,
            'data' => json_encode([
                'titre' => $titre,
                'message' => $message,
                'urgent' => $urgent,
                'date' => now()->format('d/m/Y H:i'),
            ]),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    protected function mapStatusToWorkflow(string $status): string
    {
        return match ($status) {
            'draft' => 'visa_mp',
            'urgent_direction', 'returned_to_urgent_initiator' => 'visa_mp',
            'returned_to_beneficiary' => 'brouillon',
            'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager' => 'visa_mp',
            'visa_mp' => 'controle_finance',
            'visa_pam' => 'visa_pam',
            'controle_finance' => 'visa_pam',
            'visa_admin', 'approbation_direction' => 'approbation_direction',
            'ready_for_payment_request', 'pr_draft' => 'payment_request',
            'completed', 'decaisse', 'cloture' => 'cloture',
            'archived_unprocessed' => 'archive',
            'decaissement_caisse' => 'decaissement_caisse',
            default => 'brouillon',
        };
    }

    protected function generateQrDataUri(string $hash): string
    {
        $verificationUrl = route('signature.verify', ['hash' => $hash]);

        $qrCode = new QrCode(
            data: $verificationUrl,
            encoding: new Encoding('UTF-8'),
            errorCorrectionLevel: ErrorCorrectionLevel::Medium,
            size: 140,
            margin: 2,
            roundBlockSizeMode: RoundBlockSizeMode::Margin,
        );

        $writer = new PngWriter;
        $result = $writer->write($qrCode);

        return $result->getDataUri();
    }

    public function generatePdf(Requisition $requisition)
    {
        $requisition->load([
            'demandes.justificatifs',
            'demandes.splits',
            'signatures.user',
            'project',
            'user',
        ]);

        $pdf = Pdf::loadView('pdf.requisition', compact('requisition'))
            ->setPaper('a4', 'landscape');

        $nomFichier = 'Requisition_'.str_replace('/', '-', $requisition->numero_requisition).'.pdf';

        return $pdf->download($nomFichier);
    }
}