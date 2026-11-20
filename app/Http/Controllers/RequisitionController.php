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
use App\Notifications\RequisitionReadyForPaymentRequest;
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
use Illuminate\Support\Facades\Log;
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
                        'returned_to_urgent_initiator' => 'À corriger par l’initiateur urgent',
                        'returned_to_project_manager' => 'À arbitrer par le Chef de Projet',
                        'returned_to_finance' => 'À arbitrer par le Chef de Projet',
                        'returned_to_admin_manager' => 'À arbitrer par le Chef de Projet',
                        'draft' => 'En attente du Manager de Projet',
                        'urgent_direction' => 'En attente de la Directrice (urgence)',
                        'visa_mp' => 'En attente du PAM',
                        'visa_pam' => 'En attente des Finances',
                        'controle_finance' => 'En attente des Finances',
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
            $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            abort_unless(
                ! $lockedRequisition->is_archived && $this->correctionResubmissionStatus($user, $lockedRequisition) === $resubmissionStatus,
                403,
                'Cette réquisition n’est plus disponible pour correction.'
            );
            $previousStatus = $lockedRequisition->status;
            $demandes = $lockedRequisition->demandes()->lockForUpdate()->get()->keyBy('id');
            $montantTotal = 0;
            $observation = $validated['observation'] ?? null;

            foreach ($validated['articles'] as $articleIndex => $artData) {
                $demande = $demandes->get($artData['id']);
                if (! $demande) continue;

                $qte = (float) $artData['quantiteOuDuree'];
                $pu = (float) $artData['prixUnitaire'];
                $totalLigne = round($qte * $pu, 2);
                $isService = strtolower($natureRequisition) === 'service';
                $montantTotal += $totalLigne;

                $codePrincipal = trim((string) ($artData['code_all_budget'] ?? ''));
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
                    if (! $uploadedFile instanceof UploadedFile || ! $uploadedFile->isValid()) continue;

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

            $correctionRole = match (true) {
                $user->hasRole('project_manager') => 'project_manager',
                $user->hasRole('finance') => 'finance',
                default => 'initiator',
            };

            $rejection = $lockedRequisition->signatures()->where('action', 'rejected')->latest('signed_at')->first();

            $this->enregistrerSignature(
                requisition: $lockedRequisition,
                user: $user,
                roleSignataire: $correctionRole,
                action: 'resubmitted',
                commentaire: $rejection?->commentaire
                    ? "Correction après rejet : {$rejection->commentaire}"
                    : "Correction enregistrée après retour au statut {$previousStatus}."
            );
        });

        $nextRole = match ($resubmissionStatus) {
            'draft' => 'project_manager',
            'visa_mp' => 'admin_manager',
            'visa_pam' => 'finance',
            'visa_admin', 'urgent_direction' => 'director',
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

        if ($requisition->status === 'returned_to_urgent_initiator' && $isOwner) return 'urgent_direction';
        if ($isOwner && $requisition->status === 'returned_to_beneficiary') return 'draft';
        if ($user->hasRole('project_manager') && $user->project_id !== null && $user->project_id === $requisition->project_id && in_array($requisition->status, ['returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager'])) return 'visa_mp';
        if ($isOwner && $requisition->status === 'draft') return 'draft';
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
        abort_unless(
            $user->hasRole('beneficiary') || $user->hasRole('coordinator') || $user->hasRole('project_manager') || $user->hasRole('dso'),
            403,
            'Seuls un bénéficiaire, un coordinateur, un DSO ou un Manager de Projet peut créer une réquisition.'
        );

        if ($user->hasRole('project_manager')) {
            abort_unless($user->project_id !== null && $user->project_id === $project->id, 403, 'Vous ne pouvez créer une réquisition que pour votre projet.');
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

        // Vérification de la fenêtre de soumission (20-25 ou Session Spéciale active pour ce projet)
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

            if (! is_array($rawJustificatifs)) $rawJustificatifs = [$rawJustificatifs];
            if (! is_array($uploadedJustificatifs)) $uploadedJustificatifs = [$uploadedJustificatifs];

            foreach ($rawJustificatifs as $justifIndex => $justifData) {
                $uploadedFile = $uploadedJustificatifs[$justifIndex]['file'] ?? ($uploadedJustificatifs[$justifIndex] ?? null);
                if (! $uploadedFile || ! $uploadedFile instanceof UploadedFile || ! $uploadedFile->isValid()) continue;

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

        abort_unless($user?->hasRole('project_manager'), 403, 'Action réservée au Manager de Projet.');
        abort_unless($user->project_id !== null && $user->project_id === $requisition->project_id, 403, 'Cette réquisition appartient à un autre projet.');
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');

        abort_unless(in_array($requisition->status, ['draft', 'visa_mp', 'returned_to_project_manager']), 403,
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

        try {
            DB::transaction(function () use ($validated, $requisition, $user, $budgetService) {
                $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

                abort_unless(
                    ! $lockedRequisition->is_archived
                        && $lockedRequisition->project_id === $user->project_id
                        && in_array($lockedRequisition->status, ['draft', 'visa_mp', 'returned_to_project_manager']),
                    403,
                    'La réquisition n\'est pas dans un statut en attente de l\'arbitrage du Manager de Projet.'
                );

                if ($validated['decision'] === 'approve') {
                    // Libère un éventuel engagement précédent avant de recalculer le solde et ré-engager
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
                            if (! $demande) continue;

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

                    // Engagement budgétaire immédiat ("somme qui flotte") dès la validation du PM
                    $budgetService->engageForRequisition($lockedRequisition, $activeRate);

                    $this->enregistrerSignature(
                        $lockedRequisition,
                        $user,
                        'project_manager',
                        'approved',
                        $commentaireSignature
                    );

                    $this->notifierUtilisateur(
                        userId: $user->id,
                        titre: 'Visa MP accordé',
                        message: "Vous avez apposé votre signature certifiée sur la réquisition {$lockedRequisition->numero_requisition}."
                    );

                    if ($lockedRequisition->user_id !== $user->id) {
                        $this->notifierUtilisateur(
                            userId: $lockedRequisition->user_id,
                            titre: 'Visa Manager de Projet accordé',
                            message: "Votre réquisition {$lockedRequisition->numero_requisition} a été visée par le MP et transmise au PAM."
                        );
                    }

                    $this->notifierRole(
                        roleCible: 'admin_manager',
                        projectId: null,
                        titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition pour visa administratif' : 'Nouvelle réquisition pour examen administratif (PAM)',
                        message: "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->projet}) est en attente de visa du PAM.",
                        urgent: (bool) $lockedRequisition->is_urgent
                    );

                    return;
                }

                // Rejet vers l'initiateur : libération de tout engagement flottant éventuel
                $budgetService->releaseForRequisition($lockedRequisition);

                $lockedRequisition->update([
                    'status' => 'returned_to_beneficiary',
                    'derniere_observation' => $validated['motif_rejet'],
                ]);

                $this->enregistrerSignature(
                    $lockedRequisition,
                    $user,
                    'project_manager',
                    'rejected',
                    $validated['motif_rejet']
                );

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Réquisition retournée par le MP',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été retournée : {$validated['motif_rejet']}"
                );
            });
        } catch (\RuntimeException $e) {
            return Redirect::back()->withErrors([
                'general' => $e->getMessage(),
                'pin' => $e->getMessage(),
            ]);
        }

        $action = $validated['decision'] === 'approve' ? 'approuvée' : 'rejetée';
        $commentaire = $validated['decision'] === 'approve' ? ($validated['observation'] ?? null) : ($validated['motif_rejet'] ?? null);
        $this->envoyerMailStatut($requisition, $action, 'Manager de Projet', $commentaire);

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? 'Visa Manager de Projet accordé avec engagement budgétaire. Dossier transmis au PAM.'
                : 'Réquisition retournée à l’initiateur pour correction.'
        );
    }

    public function adminDecision(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless($user?->hasRole('admin_manager'), 403, 'Action réservée au Manager de l\'Administration (PAM).');
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');

        abort_unless(
            $requisition->status === 'visa_mp',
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
                ! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_mp',
                403,
                'Cette réquisition n’est plus en attente de visa du PAM.'
            );

            if ($validated['decision'] === 'approve') {
                $commentaireSignature = ! empty($validated['observation'])
                    ? $validated['observation']
                    : 'Visa de contrôle administratif (PAM) accordé.';

                $lockedRequisition->update([
                    'status' => 'visa_pam',
                    'derniere_observation' => $validated['observation'] ?? null,
                ]);

                $this->enregistrerSignature(
                    $lockedRequisition,
                    $user,
                    'admin_manager',
                    'approved',
                    $commentaireSignature
                );

                $this->notifierUtilisateur(
                    userId: $user->id,
                    titre: 'Visa PAM accordé',
                    message: "Vous avez visé administrativement la réquisition {$lockedRequisition->numero_requisition}."
                );

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Visa Administratif (PAM) accordé',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été visée par le PAM et transmise aux Finances."
                );

                $this->notifierRole(
                    roleCible: 'finance',
                    projectId: null,
                    titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Réquisition visée par le PAM' : 'Nouvelle réquisition pour contrôle financier',
                    message: "La réquisition {$lockedRequisition->numero_requisition} ({$lockedRequisition->montant_total} {$lockedRequisition->devise}) est prête pour votre contrôle financier.",
                    urgent: (bool) $lockedRequisition->is_urgent
                );

                return;
            }

            $lockedRequisition->update([
                'status' => 'returned_to_project_manager',
                'derniere_observation' => $validated['motif_rejet'],
            ]);

            $this->enregistrerSignature(
                $lockedRequisition,
                $user,
                'admin_manager',
                'rejected',
                $validated['motif_rejet']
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
                message: "La réquisition {$lockedRequisition->numero_requisition} a été retournée par le PAM : {$validated['motif_rejet']}"
            );
        });

        $action = $validated['decision'] === 'approve' ? 'approuvée' : 'rejetée';
        $commentaire = $validated['decision'] === 'approve' ? ($validated['observation'] ?? null) : ($validated['motif_rejet'] ?? null);
        $this->envoyerMailStatut($requisition, $action, 'Manager Administratif (PAM)', $commentaire);

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? 'Visa administratif (PAM) accordé avec succès. Transmis au service Finance.'
                : 'Dossier renvoyé au Manager de Projet pour arbitrage.'
        );
    }

    public function financeDecision(Request $request, Requisition $requisition, BudgetEngagementService $budgetService)
    {
        $user = $request->user();

        abort_unless($user?->hasRole('finance'), 403, 'Action réservée au Manager des Finances.');
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');

        abort_unless(
            $requisition->status === 'visa_pam',
            403,
            'Cette réquisition n’a pas encore été visée par le PAM et ne peut être traitée par les Finances.'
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

        try {
            DB::transaction(function () use ($validated, $requisition, $user, $budgetService) {
                $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

                abort_unless(
                    ! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_pam',
                    403,
                    'Cette réquisition n’est plus en attente de visa financier.'
                );

                if ($validated['decision'] === 'approve') {
                    // Libère l'engagement existant avant re-vérification (permet à la Finance de réaffecter des codes librement)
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
                            if (! $demande) continue;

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

                    $lockedRequisition->update([
                        'status' => 'visa_admin',
                        'caisse_decaissement' => $caisseChoisie,
                        'montant_total' => $nouveauMontantTotal,
                        'montant_total_eur' => $conversion['montant_eur'],
                        'taux_eur_usd' => $conversion['taux_eur_usd'],
                        'taux_eur_cdf' => $conversion['taux_eur_cdf'],
                        'derniere_observation' => $validated['observation'] ?? null,
                    ]);

                    // Ré-engage les lignes ajustées par la Finance ("toujours en attente/flottant")
                    $budgetService->engageForRequisition($lockedRequisition, $activeRate);

                    $commentaireSignature = ! empty($validated['observation'])
                        ? $validated['observation']
                        : "Visa financier accordé avec ajustements comptables. Caisse : {$caisseChoisie}";

                    $this->enregistrerSignature(
                        $lockedRequisition,
                        $user,
                        'finance',
                        'approved',
                        $commentaireSignature
                    );

                    $this->notifierUtilisateur(
                        userId: $user->id,
                        titre: 'Visa Financier accordé',
                        message: "Vous avez validé {$lockedRequisition->numero_requisition} avec succès."
                    );

                    $this->notifierUtilisateur(
                        userId: $lockedRequisition->user_id,
                        titre: 'Visa Financier accordé',
                        message: "Le visa financier a été accordé pour votre réquisition {$lockedRequisition->numero_requisition}. Transmise à la Direction."
                    );

                    $this->notifierRole(
                        roleCible: 'director',
                        projectId: null,
                        titre: (bool) $lockedRequisition->is_urgent ? 'URGENT : Dossier en attente d\'approbation finale' : 'Dossier en attente d\'approbation finale (Directrice)',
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
                    $lockedRequisition,
                    $user,
                    'finance',
                    'rejected',
                    $validated['motif_rejet']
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

        $action = $validated['decision'] === 'approve' ? 'approuvée' : 'rejetée';
        $commentaire = $validated['decision'] === 'approve' ? ($validated['observation'] ?? null) : ($validated['motif_rejet'] ?? null);
        $this->envoyerMailStatut($requisition, $action, 'Département des Finances', $commentaire);

        return Redirect::back()->with(
            $validated['decision'] === 'approve' ? 'success' : 'error',
            $validated['decision'] === 'approve'
                ? 'Visa financier accordé avec ajustements comptables enregistrés.'
                : 'Dossier renvoyé au Manager de Projet pour arbitrage.'
        );
    }

    public function directorDecision(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless(
            $user?->canApproveAsDirector(),
            403,
            'Action réservée exclusivement à la Direction Générale (ou au PAM en intérim officiel).'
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

        $approved = DB::transaction(function () use ($validated, $requisition, $user) {
            $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            abort_unless(! $lockedRequisition->is_archived && $lockedRequisition->status === 'visa_admin', 403, 'Cette réquisition n’est plus en attente d’approbation finale.');

            $isInterim = ! $user->hasRole('director') && (bool) $user->is_director_interim;
            $signataireNom = $isInterim ? ($user->name.' (P.O. / Intérim)') : $user->name;

            if ($validated['decision'] === 'approve') {
                $lockedRequisition->update([
                    'status' => 'ready_for_payment_request',
                    'derniere_observation' => $validated['observation'] ?? null,
                ]);

                $isService = strtolower($lockedRequisition->nature_requisition) === 'service';
                $destinataire = $isService ? 'Manager de Projet' : 'Responsable des Achats (Purchaser)';

                $commentaireDefaut = $isInterim
                    ? "Approbation finale accordée pour ordre / intérim par le PAM. Redirigée vers le {$destinataire} pour Payment Request."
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

                // Aiguillage en deux selon la nature (Service -> Project Manager | Achat -> Purchaser)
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

                return true;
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
                message: "La réquisition {$lockedRequisition->numero_requisition} a été refusée par la Direction : {$validated['motif_rejet']}"
            );

            return false;
        });

        if ($approved) {
            // Envoi du mail scindé (Service -> PM | Achat -> Purchaser), sans l'ancien mail générique de réquisition
            $this->envoyerMailSplitPaymentRequest(Requisition::query()->findOrFail($requisition->getKey()));
        } else {
            $this->envoyerMailStatut($requisition, 'rejetée', 'Direction Générale', $validated['motif_rejet'] ?? null);
        }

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

    public function urgentDirectorApproval(Request $request, Requisition $requisition, BudgetEngagementService $budgetService)
    {
        $user = $request->user();

        abort_unless(
            $user?->canApproveAsDirector(),
            403,
            'Action réservée à la Directrice Générale (ou intérim officiel).'
        );
        abort_if($requisition->is_archived || $requisition->status === 'archived_unprocessed', 403, 'Cette réquisition est archivée.');
        abort_unless($requisition->status === 'urgent_direction', 403, 'Cette réquisition n’est pas en attente de dérogation urgente.');

        $validated = $request->validate([
            'decision' => ['sometimes', 'in:approve,reject'],
            'observation' => ['nullable', 'string', 'max:5000'],
            'motif_rejet' => ['required_if:decision,reject', 'nullable', 'string', 'max:5000'],
        ]);
        $decision = $validated['decision'] ?? 'approve';

        $approved = DB::transaction(function () use ($requisition, $user, $validated, $decision, $budgetService) {
            $lockedRequisition = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            abort_unless(! $lockedRequisition->is_archived && $lockedRequisition->status === 'urgent_direction', 403, 'Cette réquisition n’est plus en attente de dérogation urgente.');
            $isInterim = ! $user->hasRole('director') && (bool) $user->is_director_interim;
            $signataireNom = $isInterim ? ($user->name.' (P.O. / Intérim)') : $user->name;

            if ($decision === 'approve') {
                $lockedRequisition->update([
                    'status' => 'ready_for_payment_request',
                    'derniere_observation' => $validated['observation'] ?? null,
                ]);

                $budgetService->engageForRequisition($lockedRequisition);

                $isService = strtolower($lockedRequisition->nature_requisition) === 'service';
                $destinataire = $isService ? 'Manager de Projet' : 'Responsable des Achats (Purchaser)';

                $commentaire = ! empty($validated['observation'])
                    ? $validated['observation']
                    : ("Approbation URGENTE accordée. Redirigée vers le {$destinataire} pour Payment Request.".($isInterim ? ' (Pour ordre / Intérim).' : '.'));

                $this->enregistrerSignature(
                    requisition: $lockedRequisition,
                    user: $user,
                    roleSignataire: 'director',
                    action: 'approved',
                    commentaire: $commentaire,
                    nomSignataireCustom: $signataireNom
                );

                if ($isService) {
                    $this->notifierRole(
                        roleCible: 'project_manager',
                        projectId: $lockedRequisition->project_id,
                        titre: 'URGENT : Payment Request à établir (Service)',
                        message: "La réquisition urgente {$lockedRequisition->numero_requisition} est approuvée. Créez le Payment Request.",
                        urgent: true
                    );
                } else {
                    $this->notifierRole(
                        roleCible: 'purchaser',
                        projectId: null,
                        titre: 'URGENT : Payment Request à établir (Achat)',
                        message: "La réquisition urgente {$lockedRequisition->numero_requisition} est approuvée. Créez le Payment Request.",
                        urgent: true
                    );
                }

                $this->notifierUtilisateur(
                    userId: $lockedRequisition->user_id,
                    titre: 'Réquisition urgente approuvée',
                    message: "Votre réquisition {$lockedRequisition->numero_requisition} a été approuvée et redirigée vers le {$destinataire} pour le Payment Request."
                );

                return true;
            }

            $budgetService->releaseForRequisition($lockedRequisition);

            $lockedRequisition->update([
                'status' => 'returned_to_urgent_initiator',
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
                titre: 'Réquisition urgente renvoyée pour correction',
                message: "Votre réquisition urgente {$lockedRequisition->numero_requisition} a été renvoyée pour correction : {$validated['motif_rejet']}"
            );

            return false;
        });

        if ($approved) {
            $this->envoyerMailSplitPaymentRequest(Requisition::query()->findOrFail($requisition->getKey()));
        } else {
            $this->envoyerMailStatut($requisition, 'rejetée', 'Direction Générale (Urgence)', $validated['motif_rejet'] ?? null);
        }

        return Redirect::back()->with(
            $decision === 'approve' ? 'success' : 'error',
            $decision === 'approve'
                ? 'Réquisition urgente approuvée et redirigée pour le Payment Request.'
                : 'Réquisition urgente renvoyée à son initiateur pour correction.'
        );
    }

    /**
     * Envoie le mail dédié Payment Request selon la nature (Service -> PM | Achat -> Purchaser).
     */
    protected function envoyerMailSplitPaymentRequest(Requisition $requisition): void
    {
        try {
            dispatch(function () use ($requisition) {
                try {
                    $isService = strtolower($requisition->nature_requisition) === 'service';
                    $destLabel = $isService ? 'Manager de Projet' : 'Responsable des Achats';

                    if ($isService) {
                        $recipients = User::role('project_manager')
                            ->where('project_id', $requisition->project_id)
                            ->get();

                        if ($recipients->isEmpty()) {
                            $recipients = User::role('project_manager')->get();
                        }
                    } else {
                        $recipients = User::role('purchaser')->get();
                    }

                    foreach ($recipients->unique('id') as $recipient) {
                        $recipient->notify(new RequisitionReadyForPaymentRequest($requisition, $destLabel));
                    }
                } catch (\Throwable $e) {
                    Log::error('Erreur asynchrone mail split PaymentRequest : '.$e->getMessage());
                }
            })->afterResponse();
        } catch (\Throwable $e) {
            Log::error('Erreur préparation mail split PaymentRequest : '.$e->getMessage());
        }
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
        $query = User::role($roleCible);

        if ($projectId) {
            $query->where(function ($q) use ($projectId) {
                $q->where('project_id', $projectId)
                    ->orWhereHas('project', fn ($p) => $p->where('id', $projectId));
            });
        }

        $users = $query->get();

        if ($users->isEmpty() && $roleCible === 'project_manager') {
            $users = User::role('project_manager')->get();
        }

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
            'urgent_direction' => 'approbation_direction',
            'returned_to_beneficiary', 'returned_to_urgent_initiator' => 'brouillon',
            'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager' => 'visa_mp',
            'visa_mp' => 'visa_pam',
            'visa_pam', 'controle_finance' => 'controle_finance',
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

    protected function envoyerMailStatut(Requisition $requisition, string $action, string $etape, ?string $commentaire = null): void
    {
        try {
            dispatch(function () use ($requisition, $action, $etape, $commentaire) {
                try {
                    $requisition->loadMissing('user');
                    $usersToNotify = collect();

                    $pm = User::role('project_manager')->where('project_id', $requisition->project_id)->first();
                    if ($pm) {
                        $usersToNotify->push($pm);
                    }

                    $nextRole = match ($requisition->status) {
                        'visa_mp' => 'admin_manager',
                        'visa_pam', 'controle_finance' => 'finance',
                        'visa_admin', 'urgent_direction' => 'director',
                        default => null,
                    };

                    if ($nextRole) {
                        $nextApprovers = User::role($nextRole)->get();
                        $usersToNotify = $usersToNotify->merge($nextApprovers);
                    }

                    $usersToNotify = $usersToNotify->unique('id');

                    if ($usersToNotify->isNotEmpty()) {
                        foreach ($usersToNotify as $userToNotify) {
                            $userToNotify->notify(new \App\Notifications\RequisitionStatusUpdated($requisition, $action, $etape, $commentaire));
                        }
                    } elseif ($requisition->user) {
                        $requisition->user->notify(new \App\Notifications\RequisitionStatusUpdated($requisition, $action, $etape, $commentaire));
                    }
                } catch (\Throwable $e) {
                    Log::error('Erreur asynchrone (envoyerMailStatut) : '.$e->getMessage());
                }
            })->afterResponse();
        } catch (\Throwable $e) {
            Log::error("Erreur de préparation d'email de statut : ".$e->getMessage());
        }
    }
}