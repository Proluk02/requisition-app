<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PaymentRequest extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    public const VOUCHER_TYPES = [
        'Check Request Voucher',
        'Electronic Transfer Request',
        'Petty Cash Voucher',
        'Bank Deposit Voucher',
        'Bank Charges Voucher',
        'Petty Cash Deposit Voucher',
    ];

    protected $fillable = [
        'requisition_id',
        'project_id',
        'created_by',
        'validated_by',
        'voucher_number',
        'voucher_type',
        'caisse_label',
        'payee_type',
        'supplier_id',
        'staff_member_id',
        'payable_to_name',
        'payable_to_matricule',
        'payable_to_address',
        'payable_to_phone',
        'payable_to_email',
        'invoice_number',
        'invoice_date',
        'request_date',
        'bank_account_id',
        'debited_account',
        'debited_bank_name',
        'credit_account',
        'currency',
        'total_amount',
        'issuance_note',
        'status',
        'is_locked',
        'draft_deadline_at',
        'validated_at',
        'prepared_by_name',
        'prepared_by_position',
        'reviewed_by_name',
        'reviewed_by_position',
        'approved_by_name',
        'approved_by_position',
        'verification_hash',
    ];

    protected function casts(): array
    {
        return [
            'invoice_date' => 'date',
            'request_date' => 'date',
            'total_amount' => 'float',
            'is_locked' => 'boolean',
            'draft_deadline_at' => 'datetime',
            'validated_at' => 'datetime',
        ];
    }

    public function requisition(): BelongsTo
    {
        return $this->belongsTo(Requisition::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function staffMember(): BelongsTo
    {
        return $this->belongsTo(StaffMember::class);
    }

    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(BankAccount::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(PaymentRequestItem::class)->orderBy('created_at');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(PaymentRequestAttachment::class)->orderBy('created_at');
    }

    public static function generateNextVoucherNumber(string $prefix = 'BPKLZ'): string
    {
        $last = self::query()
            ->where('voucher_number', 'like', "{$prefix}%")
            ->orderByDesc('voucher_number')
            ->value('voucher_number');

        $next = 1;
        if ($last && preg_match('/(\d+)$/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return sprintf('%s%03d', $prefix, $next);
    }
}