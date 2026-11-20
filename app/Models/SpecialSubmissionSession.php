<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SpecialSubmissionSession extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'project_id',
        'requested_by',
        'approved_by_director',
        'opened_by_finance',
        'status',
        'reason',
        'director_comment',
        'finance_comment',
        'allowed_target_month',
        'starts_at',
        'ends_at',
        'director_decided_at',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'director_decided_at' => 'datetime',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function director(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_director');
    }

    public function financeUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by_finance');
    }

    public function isCurrentlyActive(): bool
    {
        if ($this->status !== 'active' || ! $this->starts_at || ! $this->ends_at) {
            return false;
        }

        $now = now();

        return $this->starts_at->lte($now) && $this->ends_at->gte($now);
    }
}