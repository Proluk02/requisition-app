<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\BudgetLine;
use App\Models\CashRegister;
use App\Models\PaymentRequest;
use App\Models\PaymentRequestAttachment;
use App\Models\PaymentRequestItem;
use App\Models\Requisition;
use App\Models\StaffMember;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PaymentRequestService
{
    public const DEFAULT_DRAFT_DEADLINE_HOURS = 48;

    public function __construct(
        private BudgetEngagementService $budgetService
    ) {}

    public function canManagePaymentRequest(User $user, Requisition $requisition): bool
    {
        $isService = strtolower($requisition->nature_requisition) === 'service';

        if ($isService) {
            return $user->canActAsRole('project_manager', $requisition->project_id);
        }

        return $user->canActAsRole('purchaser');
    }

    public function canViewPaymentRequest(User $user, PaymentRequest $paymentRequest): bool
    {
        if (
            $user->hasRole('finance')
            || $user->hasRole('admin')
            || $user->hasRole('admin_manager')
            || $user->hasRole('director')
            || $user->canApproveAsDirector()
        ) {
            return true;
        }

        if ($user->hasRole('purchaser')) {
            return strtolower((string) $paymentRequest->requisition?->nature_requisition) === 'achat';
        }

        if ($user->hasRole('project_manager')) {
            return $user->project_id !== null
                && (string) $user->project_id === (string) $paymentRequest->project_id;
        }

        return (string) $paymentRequest->requisition?->user_id === (string) $user->id;
    }

    public function buildInitialData(Requisition $requisition, User $actor): array
    {
        $requisition->loadMissing(['demandes.splits', 'demandes.justificatifs', 'signatures', 'project', 'user.site']);

        $caisse = CashRegister::with('bankAccount')
            ->where('name', $requisition->caisse_decaissement)
            ->first();

        $linkedBank = $caisse?->bankAccount;

        // Si aucune banque n'est directement liée à la caisse et qu'un seul compte actif existe dans la devise, on le pré-sélectionne
        if (! $linkedBank) {
            $matchingBanks = BankAccount::where('is_active', true)
                ->where('currency', $requisition->devise)
                ->get();
            if ($matchingBanks->count() === 1) {
                $linkedBank = $matchingBanks->first();
            }
        }

        $items = [];
        $chargeNameDefault = $requisition->user?->site?->name
            ? 'BP-'.strtoupper(substr($requisition->user->site->name, 0, 3))
            : 'BP-KLZ';

        $projectLabel = $linkedBank?->code ?: ($requisition->project?->name ?? $requisition->projet);

        foreach ($requisition->demandes as $demande) {
            if ($demande->splits->isNotEmpty()) {
                foreach ($demande->splits as $split) {
                    $donorCode = $this->resolveDonorCode($requisition->project_id, $split->code_allocation);
                    $items[] = [
                        'demande_id' => (string) $demande->id,
                        'description' => $demande->activite,
                        'charge_name' => $chargeNameDefault,
                        'donor_code' => $donorCode ?? '',
                        'project_code' => $projectLabel,
                        'logfram_code' => $split->code_allocation,
                        'expenditure_type' => '',
                        'amount' => (float) $split->montant,
                    ];
                }
            } else {
                $code = $demande->code_allocation ?: $demande->code_all_budget;
                $donorCode = $this->resolveDonorCode($requisition->project_id, $code);
                $items[] = [
                    'demande_id' => (string) $demande->id,
                    'description' => $demande->activite,
                    'charge_name' => $chargeNameDefault,
                    'donor_code' => $donorCode ?? '',
                    'project_code' => $projectLabel,
                    'logfram_code' => $code ?? '',
                    'expenditure_type' => '',
                    'amount' => (float) $demande->total_ligne,
                ];
            }
        }

        $signatories = $this->resolveSignatories($requisition, $actor);

        return [
            'voucher_number' => PaymentRequest::generateNextVoucherNumber(),
            'voucher_type' => 'Check Request Voucher',
            'caisse_label' => $linkedBank?->label ?: ($requisition->caisse_decaissement ?? 'Compte Principal'),
            'payee_type' => 'supplier',
            'supplier_id' => '',
            'staff_member_id' => '',
            'payable_to_name' => '',
            'payable_to_matricule' => '',
            'payable_to_address' => '',
            'payable_to_phone' => '',
            'payable_to_email' => '',
            'invoice_number' => '',
            'invoice_date' => '',
            'request_date' => now()->toDateString(),
            'bank_account_id' => $linkedBank ? (string) $linkedBank->id : '',
            'debited_account' => $linkedBank?->account_number ?? '',
            'debited_bank_name' => $linkedBank?->bank_name ?? '',
            'credit_account' => '',
            'currency' => $requisition->devise,
            'total_amount' => (float) $requisition->montant_total,
            'issuance_note' => $requisition->observation ?? '',
            'items' => $items,
            'signatories' => $signatories,
        ];
    }

    public function resolveSignatories(Requisition $requisition, ?User $actor = null): array
    {
        $requisition->loadMissing('signatures');
        $isService = strtolower($requisition->nature_requisition) === 'service';

        if ($isService) {
            $pmSig = $requisition->signatures
                ->where('role_signataire', 'project_manager')
                ->whereIn('action', ['approved', 'resubmitted'])
                ->last();
            $pmActive = User::activeValidatorsFor('project_manager', $requisition->project_id)->first();
            $preparedName = ($actor && $actor->canActAsRole('project_manager', $requisition->project_id))
                ? $actor->name
                : ($pmSig?->nom_signataire ?? ($pmActive?->name ?? 'Project Manager'));
            $preparedPosition = 'Project Manager';
        } else {
            $purchaserActive = User::activeValidatorsFor('purchaser')->first();
            $preparedName = ($actor && $actor->canActAsRole('purchaser'))
                ? $actor->name
                : ($purchaserActive?->name ?? 'Procurement');
            $preparedPosition = 'Procurement';
        }

        $financeSig = $requisition->signatures->where('role_signataire', 'finance')->where('action', 'approved')->last();
        $financeActive = User::activeValidatorsFor('finance')->first();
        $reviewedName = $financeSig?->nom_signataire ?? ($financeActive?->name ?? 'Finance Manager');
        $reviewedPosition = 'Finance Manager';

        $directorSig = $requisition->signatures->where('role_signataire', 'director')->where('action', 'approved')->last();
        $directorActive = User::activeValidatorsFor('director')->first();
        $approvedName = $directorSig?->nom_signataire ?? ($directorActive?->name ?? 'BP Director');
        $approvedPosition = 'BP Director';

        return [
            'prepared_by_name' => $preparedName,
            'prepared_by_position' => $preparedPosition,
            'reviewed_by_name' => $reviewedName,
            'reviewed_by_position' => $reviewedPosition,
            'approved_by_name' => $approvedName,
            'approved_by_position' => $approvedPosition,
        ];
    }

    public function save(
        Requisition $requisition,
        User $actor,
        array $validated,
        bool $finalize,
        array $uploadedFiles = []
    ): PaymentRequest {
        return DB::transaction(function () use ($requisition, $actor, $validated, $finalize, $uploadedFiles) {
            $lockedReq = Requisition::query()->whereKey($requisition->id)->lockForUpdate()->firstOrFail();

            abort_if($lockedReq->is_archived, 403, 'Cette réquisition est archivée.');

            $existingPr = PaymentRequest::query()
                ->where('requisition_id', $lockedReq->id)
                ->lockForUpdate()
                ->first();

            if ($existingPr && $existingPr->is_locked) {
                abort(403, 'Ce Payment Request est déjà validé définitivement et ne peut plus être modifié.');
            }

            $bankAccount = ! empty($validated['bank_account_id'])
                ? BankAccount::findOrFail($validated['bank_account_id'])
                : null;

            if ($bankAccount && $bankAccount->currency !== $lockedReq->devise) {
                throw new \RuntimeException(
                    "Incohérence de devise : le compte {$bankAccount->label} est en {$bankAccount->currency}, alors que la réquisition est en {$lockedReq->devise}."
                );
            }

            $payeeType = $validated['payee_type'];
            $supplier = $payeeType === 'supplier' && ! empty($validated['supplier_id'])
                ? Supplier::findOrFail($validated['supplier_id'])
                : null;
            $staff = $payeeType === 'staff' && ! empty($validated['staff_member_id'])
                ? StaffMember::findOrFail($validated['staff_member_id'])
                : null;

            $supplierCreditAccount = null;
            if ($supplier) {
                if (! empty($supplier->numero_compte_bancaire)) {
                    $supplierCreditAccount = $supplier->nom_banque
                        ? "{$supplier->nom_banque} — {$supplier->numero_compte_bancaire}"
                        : $supplier->numero_compte_bancaire;
                } elseif (! empty($supplier->compte_mobile_money)) {
                    $supplierCreditAccount = "Mobile Money — {$supplier->compte_mobile_money}";
                }
            }

            $payableName = ! empty($validated['payable_to_name'])
                ? $validated['payable_to_name']
                : ($supplier?->raison_sociale ?? $staff?->full_name ?? '');
            $payableMatricule = $payeeType === 'staff'
                ? (! empty($validated['payable_to_matricule']) ? $validated['payable_to_matricule'] : $staff?->matricule)
                : null;
            $payableAddress = ! empty($validated['payable_to_address'])
                ? $validated['payable_to_address']
                : ($supplier ? trim($supplier->adresse_physique.($supplier->ville ? " — {$supplier->ville}" : '')) : $staff?->address);
            $payablePhone = ! empty($validated['payable_to_phone'])
                ? $validated['payable_to_phone']
                : ($supplier?->telephone_principal ?? $staff?->phone);
            $payableEmail = ! empty($validated['payable_to_email'])
                ? $validated['payable_to_email']
                : ($supplier?->email ?? $staff?->email);
            $creditAccount = ! empty($validated['credit_account'])
                ? $validated['credit_account']
                : ($supplierCreditAccount ?? $staff?->bank_account_number);

            $totalAmount = round(array_sum(array_column($validated['items'], 'amount')), 2);
            $signatories = $this->resolveSignatories($lockedReq, $actor);

            $payload = [
                'project_id' => $lockedReq->project_id,
                'voucher_type' => $validated['voucher_type'],
                'caisse_label' => $bankAccount?->label ?: (! empty($validated['caisse_label']) ? $validated['caisse_label'] : $lockedReq->caisse_decaissement),
                'payee_type' => $payeeType,
                'supplier_id' => $supplier?->id,
                'staff_member_id' => $staff?->id,
                'payable_to_name' => $payableName,
                'payable_to_matricule' => $payableMatricule,
                'payable_to_address' => $payableAddress,
                'payable_to_phone' => $payablePhone,
                'payable_to_email' => $payableEmail,
                'invoice_number' => $validated['invoice_number'] ?? null,
                'invoice_date' => $validated['invoice_date'] ?? null,
                'request_date' => $validated['request_date'] ?? now()->toDateString(),
                'bank_account_id' => $bankAccount?->id,
                'debited_account' => $bankAccount?->account_number ?? ($validated['debited_account'] ?? null),
                'debited_bank_name' => $bankAccount?->bank_name ?? ($validated['debited_bank_name'] ?? null),
                'credit_account' => $creditAccount,
                'currency' => $lockedReq->devise,
                'total_amount' => $totalAmount,
                'issuance_note' => $validated['issuance_note'] ?? null,
                'prepared_by_name' => $signatories['prepared_by_name'],
                'prepared_by_position' => $signatories['prepared_by_position'],
                'reviewed_by_name' => $signatories['reviewed_by_name'],
                'reviewed_by_position' => $signatories['reviewed_by_position'],
                'approved_by_name' => $signatories['approved_by_name'],
                'approved_by_position' => $signatories['approved_by_position'],
            ];

            if ($finalize) {
                $payload['status'] = 'validated';
                $payload['is_locked'] = true;
                $payload['validated_at'] = now();
                $payload['validated_by'] = $actor->id;
            } else {
                $payload['status'] = 'draft';
                $payload['is_locked'] = false;
                if (! $existingPr || ! $existingPr->draft_deadline_at) {
                    $hours = (int) config('app.pr_draft_deadline_hours', self::DEFAULT_DRAFT_DEADLINE_HOURS);
                    $payload['draft_deadline_at'] = now()->addHours($hours);
                }
            }

            if ($existingPr) {
                $existingPr->update($payload);
                $pr = $existingPr;
                $pr->items()->delete();
            } else {
                $voucherNumber = PaymentRequest::generateNextVoucherNumber();
                $hash = hash('sha256', $lockedReq->id.$voucherNumber.$actor->id.now()->toIso8601String().Str::random(12));

                $pr = PaymentRequest::create(array_merge($payload, [
                    'requisition_id' => $lockedReq->id,
                    'created_by' => $actor->id,
                    'voucher_number' => $voucherNumber,
                    'verification_hash' => $hash,
                ]));
            }

            foreach ($validated['items'] as $item) {
                PaymentRequestItem::create([
                    'payment_request_id' => $pr->id,
                    'demande_id' => $item['demande_id'] ?? null,
                    'description' => $item['description'],
                    'charge_name' => $item['charge_name'] ?? null,
                    'donor_code' => $item['donor_code'] ?? null,
                    'project_code' => $item['project_code'] ?? null,
                    'logfram_code' => $item['logfram_code'] ?? null,
                    'expenditure_type' => $item['expenditure_type'] ?? null,
                    'amount' => (float) $item['amount'],
                ]);
            }

            foreach ($uploadedFiles as $file) {
                if (! $file instanceof UploadedFile || ! $file->isValid()) {
                    continue;
                }
                $path = $file->store("payment-requests/{$pr->id}", 'public');
                PaymentRequestAttachment::create([
                    'payment_request_id' => $pr->id,
                    'description' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getClientMimeType(),
                ]);
            }

            if ($finalize) {
                $this->budgetService->confirmForPaymentRequest($lockedReq);
                $lockedReq->update(['status' => 'completed']);
            } else {
                $lockedReq->update(['status' => 'pr_draft']);
            }

            return $pr->fresh(['items', 'attachments', 'requisition', 'bankAccount', 'supplier', 'staffMember']);
        });
    }

    private function resolveDonorCode(?string $projectId, ?string $allocationCode): ?string
    {
        $codeNorm = BudgetLine::normalizeCode($allocationCode);
        if ($codeNorm === '' || ! $projectId) {
            return null;
        }

        $line = BudgetLine::with('donor:id,code')
            ->where('project_id', $projectId)
            ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
            ->first();

        return $line?->donor?->code;
    }
}