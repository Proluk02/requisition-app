<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Requisition extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'user_id',
        'project_id',
        'numero_requisition',
        'target_month',
        'nature_requisition',
        'projet',
        'project_code',
        'caisse_decaissement',
        'devise',
        'observation',
        'derniere_observation',
        'montant_total',
        'montant_total_eur',
        'taux_eur_usd',
        'taux_eur_cdf',
        'status',
        'is_urgent',
        'is_archived',
        'archived_at',
        'archived_reason',
        'date_paiement',
        'date_livraison',
    ];

    protected function casts(): array
    {
        return [
            'montant_total' => 'float',
            'montant_total_eur' => 'float',
            'taux_eur_usd' => 'float',
            'taux_eur_cdf' => 'float',
            'is_urgent' => 'boolean',
            'is_archived' => 'boolean',
            'archived_at' => 'datetime',
            'date_paiement' => 'date',
            'date_livraison' => 'date',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function demandes(): HasMany
    {
        return $this->hasMany(Demande::class);
    }

    public function signatures(): HasMany
    {
        return $this->hasMany(RequisitionSignature::class)->orderBy('signed_at', 'asc');
    }

    public function budgetEngagements(): HasMany
    {
        return $this->hasMany(RequisitionBudgetEngagement::class);
    }

    public function paymentRequest(): HasOne
    {
        return $this->hasOne(PaymentRequest::class);
    }
}