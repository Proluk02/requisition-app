<?php

namespace App\Http\Controllers;

use App\Models\BankAccount;
use App\Models\ExpenditureType;
use App\Models\PaymentRequest;
use App\Models\PaymentRequestAttachment;
use App\Models\Requisition;
use App\Models\StaffMember;
use App\Models\Supplier;
use App\Services\PaymentRequestService;
use Barryvdh\DomPDF\Facade\Pdf;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use setasign\Fpdi\Fpdi;
use setasign\Fpdi\PdfParser\StreamReader;

class PaymentRequestController extends Controller
{
    public function __construct(
        private PaymentRequestService $prService
    ) {}

    /**
     * Suivi (Tracking) global de tous les Payment Requests accessibles à l'utilisateur.
     */
    public function index(Request $request)
    {
        $user = $request->user();

        $query = PaymentRequest::with(['requisition:id,numero_requisition,nature_requisition,projet,devise,user_id', 'project:id,name', 'creator:id,name', 'items'])
            ->orderByDesc('created_at');

        if ($user->hasRole('purchaser')) {
            $query->whereHas('requisition', fn ($q) => $q->where('nature_requisition', 'Achat'));
        } elseif ($user->hasRole('project_manager')) {
            $query->where('project_id', $user->project_id);
        } elseif (! ($user->hasRole('finance') || $user->hasRole('admin') || $user->hasRole('admin_manager') || $user->canApproveAsDirector())) {
            $query->whereHas('requisition', fn ($q) => $q->where('user_id', $user->id));
        }

        $paymentRequests = $query->get()->map(fn (PaymentRequest $pr) => $this->formatForFrontend($pr))->values()->all();

        return Inertia::render('PaymentRequests/Index', [
            'paymentRequests' => $paymentRequests,
        ]);
    }

    /**
     * Formulaire de création / édition de brouillon d'un Payment Request depuis une réquisition approuvée.
     */
    public function createFromRequisition(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless(
            $this->prService->canManagePaymentRequest($user, $requisition),
            403,
            'Vous n’êtes pas autorisé à établir le Payment Request de cette réquisition.'
        );

        abort_if($requisition->is_archived, 403, 'Cette réquisition est archivée.');
        abort_unless(
            in_array($requisition->status, ['ready_for_payment_request', 'pr_draft', 'completed'], true),
            403,
            'Cette réquisition n’a pas encore reçu l’approbation finale de la Direction.'
        );

        $existing = PaymentRequest::with(['items', 'attachments', 'bankAccount', 'supplier', 'staffMember'])
            ->where('requisition_id', $requisition->id)
            ->first();

        if ($existing && $existing->is_locked) {
            return Redirect::route('payment-requests.show', $existing->id)
                ->with('success', 'Ce Payment Request est déjà validé définitivement et verrouillé.');
        }

        $initialData = $existing
            ? $this->formatForForm($existing, $requisition, $user)
            : $this->prService->buildInitialData($requisition, $user);

        return Inertia::render('PaymentRequests/Form', [
            'requisition' => [
                'id' => (string) $requisition->id,
                'numero' => $requisition->numero_requisition,
                'nature' => $requisition->nature_requisition,
                'projet' => $requisition->projet,
                'caisse' => $requisition->caisse_decaissement,
                'devise' => $requisition->devise,
                'montant_total' => (float) $requisition->montant_total,
                'observation' => $requisition->observation,
                'justificatifs' => $requisition->demandes->flatMap(fn ($d) => $d->justificatifs->map(fn ($j) => [
                    'id' => (string) $j->id,
                    'name' => $j->original_name ?? $j->description,
                    'url' => $j->file_path ? route('requisitions.justificatif.show', $j->id) : null,
                ]))->values()->all(),
            ],
            'initialData' => $initialData,
            'existingAttachments' => $existing ? $existing->attachments->map(fn ($a) => [
                'id' => (string) $a->id,
                'name' => $a->original_name,
                'url' => route('payment-requests.attachments.show', $a->id),
            ])->values()->all() : [],
            'existingId' => $existing ? (string) $existing->id : null,
            'draftDeadlineAt' => $existing?->draft_deadline_at?->format('d/m/Y H:i'),
            'suppliers' => Supplier::where('statut', 'Actif')
                ->orderBy('raison_sociale')
                ->get(['id', 'code_fournisseur', 'raison_sociale', 'adresse_physique', 'ville', 'telephone_principal', 'email', 'nom_banque', 'numero_compte_bancaire', 'compte_mobile_money', 'devise_principale']),
            'staffMembers' => StaffMember::where('is_active', true)
                ->orderBy('matricule')
                ->get(['id', 'matricule', 'full_name', 'position', 'address', 'phone', 'email', 'bank_account_number']),
            'bankAccounts' => BankAccount::where('is_active', true)
                ->orderBy('label')
                ->get(['id', 'label', 'bank_name', 'account_number', 'currency', 'code']),
            'voucherTypes' => PaymentRequest::VOUCHER_TYPES,
            'expenditureTypes' => ExpenditureType::where('is_active', true)->orderBy('name')->pluck('name')->all(),
        ]);
    }

    /**
     * Enregistre en brouillon OU valide définitivement ("pour toujours") le Payment Request.
     */
    public function storeOrUpdate(Request $request, Requisition $requisition)
    {
        $user = $request->user();

        abort_unless(
            $this->prService->canManagePaymentRequest($user, $requisition),
            403,
            'Vous n’êtes pas autorisé à enregistrer le Payment Request de cette réquisition.'
        );

        abort_unless(
            in_array($requisition->status, ['ready_for_payment_request', 'pr_draft'], true),
            403,
            'Cette réquisition ne peut pas recevoir de Payment Request.'
        );

        $finalize = $request->boolean('finalize');

        $validated = $request->validate([
            'finalize' => ['sometimes', 'boolean'],
            'voucher_type' => ['required', Rule::in(PaymentRequest::VOUCHER_TYPES)],
            'caisse_label' => ['nullable', 'string', 'max:120'],
            'payee_type' => ['required', 'in:supplier,staff'],
            'supplier_id' => [Rule::requiredIf($finalize && $request->input('payee_type') === 'supplier'), 'nullable', 'exists:suppliers,id'],
            'staff_member_id' => [Rule::requiredIf($finalize && $request->input('payee_type') === 'staff'), 'nullable', 'exists:staff_members,id'],
            'payable_to_name' => [$finalize ? 'required' : 'nullable', 'string', 'max:150'],
            'payable_to_matricule' => ['nullable', 'string', 'max:30'],
            'payable_to_address' => ['nullable', 'string', 'max:500'],
            'payable_to_phone' => ['nullable', 'string', 'max:50'],
            'payable_to_email' => ['nullable', 'email', 'max:120'],
            'invoice_number' => ['nullable', 'string', 'max:100'],
            'invoice_date' => ['nullable', 'date'],
            'request_date' => ['required', 'date'],
            'bank_account_id' => [$finalize ? 'required' : 'nullable', 'nullable', 'exists:bank_accounts,id'],
            'debited_account' => ['nullable', 'string', 'max:120'],
            'debited_bank_name' => ['nullable', 'string', 'max:120'],
            'credit_account' => ['nullable', 'string', 'max:120'],
            'issuance_note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.demande_id' => ['nullable', 'string'],
            'items.*.description' => ['required', 'string', 'max:500'],
            'items.*.charge_name' => ['nullable', 'string', 'max:100'],
            'items.*.donor_code' => ['nullable', 'string', 'max:60'],
            'items.*.project_code' => ['nullable', 'string', 'max:60'],
            'items.*.logfram_code' => ['nullable', 'string', 'max:60'],
            'items.*.expenditure_type' => [$finalize ? 'required' : 'nullable', 'string', 'max:100'],
            'items.*.amount' => ['required', 'numeric', 'min:0.01'],
            'attachments' => ['nullable', 'array'],
            'attachments.*' => ['file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ], [
            'supplier_id.required' => 'Veuillez sélectionner un fournisseur actif avant la validation définitive.',
            'staff_member_id.required' => 'Veuillez sélectionner le matricule du staff pour cette avance.',
            'bank_account_id.required' => 'Veuillez sélectionner le compte bancaire à débiter avant la validation définitive.',
            'items.*.expenditure_type.required' => 'Veuillez sélectionner le type de dépense (Expenditure Type) sur chaque ligne.',
        ]);

        if (! $finalize && empty($validated['payable_to_name'])) {
            $validated['payable_to_name'] = 'Brouillon en cours';
        }

        try {
            $pr = $this->prService->save(
                requisition: $requisition,
                actor: $user,
                validated: $validated,
                finalize: $finalize,
                uploadedFiles: $request->file('attachments', [])
            );
        } catch (\RuntimeException $e) {
            return Redirect::back()->withErrors(['bank_account_id' => $e->getMessage()]);
        }

        if ($finalize) {
            return Redirect::route('payment-requests.show', $pr->id)
                ->with('success', "Payment Request {$pr->voucher_number} validé et enregistré définitivement. Vous pouvez maintenant l'imprimer ou le télécharger en PDF.");
        }

        return Redirect::back()->with('success', "Brouillon du Payment Request {$pr->voucher_number} sauvegardé.");
    }

    /**
     * Consultation détaillée d'un Payment Request (avec aperçu impression et téléchargement PDF).
     */
    public function show(Request $request, PaymentRequest $paymentRequest)
    {
        $paymentRequest->load(['requisition.demandes.justificatifs', 'items', 'attachments', 'bankAccount', 'supplier', 'staffMember', 'project']);

        abort_unless($this->prService->canViewPaymentRequest($request->user(), $paymentRequest), 403);

        return Inertia::render('PaymentRequests/Show', [
            'paymentRequest' => $this->formatForFrontend($paymentRequest),
            'canEditDraft' => ! $paymentRequest->is_locked && $paymentRequest->requisition && $this->prService->canManagePaymentRequest($request->user(), $paymentRequest->requisition),
        ]);
    }

    /**
     * Téléchargement officiel du Payment Request en PDF (format fidèle à BP PAYMENT.xlsx).
     */
    public function generatePdf(Request $request, PaymentRequest $paymentRequest)
    {
        $paymentRequest->load([
            'requisition.demandes.justificatifs',
            'requisition.demandes.splits',
            'requisition.signatures.user',
            'requisition.project',
            'requisition.user',
            'items',
            'attachments',
            'bankAccount',
            'supplier',
            'staffMember',
            'project',
        ]);
        abort_unless($this->prService->canViewPaymentRequest($request->user(), $paymentRequest), 403);

        $qrDataUri = $this->generateQrDataUri($paymentRequest->voucher_number, $paymentRequest->verification_hash);

        $requisitionPdf = Pdf::loadView('pdf.requisition', [
            'requisition' => $paymentRequest->requisition,
        ])->setPaper('a4', 'landscape')->output();

        $paymentRequestPdf = Pdf::loadView('pdf.payment-request', [
            'pr' => $paymentRequest,
            'qrDataUri' => $qrDataUri,
        ])->setPaper('a4', 'portrait')->output();

        $combinedPdf = new Fpdi;
        $this->appendPdfPages($combinedPdf, $requisitionPdf);
        $this->appendPdfPages($combinedPdf, $paymentRequestPdf);

        $filename = 'Requisition_'.$paymentRequest->requisition->numero_requisition
            .'_PaymentRequest_'.$paymentRequest->voucher_number.'.pdf';
        $filename = str_replace(['/', '\\', '"'], '-', $filename);

        return response($combinedPdf->Output('S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    private function appendPdfPages(Fpdi $destination, string $sourcePdf): void
    {
        $pageCount = $destination->setSourceFile(StreamReader::createByString($sourcePdf));

        for ($pageNumber = 1; $pageNumber <= $pageCount; $pageNumber++) {
            $template = $destination->importPage($pageNumber);
            $size = $destination->getTemplateSize($template);
            $destination->AddPage($size['orientation'], [$size['width'], $size['height']]);
            $destination->useTemplate($template);
        }
    }

    public function showAttachment(Request $request, PaymentRequestAttachment $attachment)
    {
        $pr = $attachment->paymentRequest()->with('requisition')->firstOrFail();
        abort_unless($this->prService->canViewPaymentRequest($request->user(), $pr), 403);
        abort_if(empty($attachment->file_path) || ! Storage::disk('public')->exists($attachment->file_path), 404);

        $path = Storage::disk('public')->path($attachment->file_path);

        return response()->file($path, [
            'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
            'Content-Disposition' => 'inline; filename="'.$attachment->original_name.'"',
        ]);
    }

    private function formatForForm(PaymentRequest $pr, Requisition $requisition, $actor): array
    {
        $signatories = $this->prService->resolveSignatories($requisition, $actor);

        return [
            'voucher_number' => $pr->voucher_number,
            'voucher_type' => $pr->voucher_type,
            'caisse_label' => $pr->caisse_label,
            'payee_type' => $pr->payee_type,
            'supplier_id' => $pr->supplier_id ? (string) $pr->supplier_id : '',
            'staff_member_id' => $pr->staff_member_id ? (string) $pr->staff_member_id : '',
            'payable_to_name' => $pr->payable_to_name,
            'payable_to_matricule' => $pr->payable_to_matricule ?? '',
            'payable_to_address' => $pr->payable_to_address ?? '',
            'payable_to_phone' => $pr->payable_to_phone ?? '',
            'payable_to_email' => $pr->payable_to_email ?? '',
            'invoice_number' => $pr->invoice_number ?? '',
            'invoice_date' => $pr->invoice_date?->format('Y-m-d') ?? '',
            'request_date' => $pr->request_date?->format('Y-m-d') ?? now()->toDateString(),
            'bank_account_id' => $pr->bank_account_id ? (string) $pr->bank_account_id : '',
            'debited_account' => $pr->debited_account ?? '',
            'debited_bank_name' => $pr->debited_bank_name ?? '',
            'credit_account' => $pr->credit_account ?? '',
            'currency' => $pr->currency,
            'total_amount' => (float) $pr->total_amount,
            'issuance_note' => $pr->issuance_note ?? '',
            'items' => $pr->items->map(fn ($i) => [
                'demande_id' => $i->demande_id ? (string) $i->demande_id : null,
                'description' => $i->description,
                'charge_name' => $i->charge_name ?? '',
                'donor_code' => $i->donor_code ?? '',
                'project_code' => $i->project_code ?? '',
                'logfram_code' => $i->logfram_code ?? '',
                'expenditure_type' => $i->expenditure_type ?? '',
                'amount' => (float) $i->amount,
            ])->values()->all(),
            'signatories' => $signatories,
        ];
    }

    private function formatForFrontend(PaymentRequest $pr): array
    {
        return [
            'id' => (string) $pr->id,
            'requisition_id' => (string) $pr->requisition_id,
            'requisition_numero' => $pr->requisition?->numero_requisition ?? '—',
            'nature' => $pr->requisition?->nature_requisition ?? 'Achat',
            'project_name' => $pr->project?->name ?? $pr->requisition?->projet ?? '—',
            'voucher_number' => $pr->voucher_number,
            'voucher_type' => $pr->voucher_type,
            'caisse_label' => $pr->caisse_label,
            'payee_type' => $pr->payee_type,
            'payable_to_name' => $pr->payable_to_name,
            'payable_to_matricule' => $pr->payable_to_matricule,
            'payable_to_address' => $pr->payable_to_address,
            'payable_to_phone' => $pr->payable_to_phone,
            'payable_to_email' => $pr->payable_to_email,
            'invoice_number' => $pr->invoice_number,
            'invoice_date' => $pr->invoice_date?->format('d/m/Y'),
            'request_date' => $pr->request_date?->format('d/m/Y'),
            'debited_account' => $pr->debited_account,
            'debited_bank_name' => $pr->debited_bank_name,
            'credit_account' => $pr->credit_account,
            'currency' => $pr->currency === 'FC' ? 'CDF' : $pr->currency,
            'total_amount' => (float) $pr->total_amount,
            'issuance_note' => $pr->issuance_note,
            'status' => $pr->status,
            'is_locked' => (bool) $pr->is_locked,
            'is_overdue' => $pr->status === 'draft' && $pr->draft_deadline_at && $pr->draft_deadline_at->isPast(),
            'draft_deadline_at' => $pr->draft_deadline_at?->format('d/m/Y H:i'),
            'validated_at' => $pr->validated_at?->format('d/m/Y H:i'),
            'creator_name' => $pr->creator?->name ?? '—',
            'prepared_by_name' => $pr->prepared_by_name,
            'prepared_by_position' => $pr->prepared_by_position,
            'reviewed_by_name' => $pr->reviewed_by_name,
            'reviewed_by_position' => $pr->reviewed_by_position,
            'approved_by_name' => $pr->approved_by_name,
            'approved_by_position' => $pr->approved_by_position,
            'verification_hash' => $pr->verification_hash,
            'items' => $pr->items->map(fn ($i) => [
                'id' => (string) $i->id,
                'description' => $i->description,
                'charge_name' => $i->charge_name,
                'donor_code' => $i->donor_code,
                'project_code' => $i->project_code,
                'logfram_code' => $i->logfram_code,
                'expenditure_type' => $i->expenditure_type,
                'amount' => (float) $i->amount,
            ])->values()->all(),
            'attachments' => $pr->attachments->map(fn ($a) => [
                'id' => (string) $a->id,
                'name' => $a->original_name,
                'url' => route('payment-requests.attachments.show', $a->id),
            ])->values()->all(),
        ];
    }

    private function generateQrDataUri(string $voucherNumber, string $hash): string
    {
        $payload = "BP-PR:{$voucherNumber}|{$hash}";
        $qrCode = new QrCode(
            data: $payload,
            encoding: new Encoding('UTF-8'),
            errorCorrectionLevel: ErrorCorrectionLevel::Medium,
            size: 90,
            margin: 1,
            roundBlockSizeMode: RoundBlockSizeMode::Margin,
        );

        return (new PngWriter)->write($qrCode)->getDataUri();
    }
}