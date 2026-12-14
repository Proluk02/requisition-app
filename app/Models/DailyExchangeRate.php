<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DailyExchangeRate extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'daily_exchange_rates';

    protected $fillable = [
        'date_taux',
        'taux_eur_usd',
        'taux_eur_cdf',
        'updated_by',
    ];

    protected $casts = [
        'date_taux' => 'date',
        'taux_eur_usd' => 'float',
        'taux_eur_cdf' => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function getActiveRate(): ?self
    {
        return self::where('date_taux', now()->toDateString())->first()
            ?? self::orderByDesc('date_taux')->first();
    }

    /**
     * Convertit un montant donné dans la devise source vers l'Euro (€)
     * en utilisant exclusivement les taux enregistrés dans le système.
     *
     * @throws \RuntimeException si le taux requis est absent ou invalide
     */
    public static function convertToEur(float $montant, string $devise, ?self $rate = null, bool $requireValidRate = true): array
    {
        $rate = $rate ?? self::getActiveRate();
        $devise = strtoupper(trim($devise));

        $tauxUsd = $rate && (float) $rate->taux_eur_usd > 0 ? (float) $rate->taux_eur_usd : null;
        $tauxCdf = $rate && (float) $rate->taux_eur_cdf > 0 ? (float) $rate->taux_eur_cdf : null;

        if ($devise === 'EUR') {
            return [
                'montant_eur' => round($montant, 2),
                'taux_eur_usd' => $tauxUsd,
                'taux_eur_cdf' => $tauxCdf,
            ];
        }

        if ($devise === 'USD') {
            if ($requireValidRate && $tauxUsd === null) {
                throw new \RuntimeException(
                    'Aucun taux de change EUR/USD valide n’est enregistré dans le système. Veuillez configurer le taux du jour en Direction Financière.'
                );
            }

            $montantEur = $tauxUsd ? ($montant / $tauxUsd) : $montant;

            return [
                'montant_eur' => round($montantEur, 2),
                'taux_eur_usd' => $tauxUsd,
                'taux_eur_cdf' => $tauxCdf,
            ];
        }

        if (in_array($devise, ['FC', 'CDF'], true)) {
            if ($requireValidRate && $tauxCdf === null) {
                throw new \RuntimeException(
                    'Aucun taux de change EUR/CDF valide n’est enregistré dans le système. Veuillez configurer le taux du jour en Direction Financière.'
                );
            }

            $montantEur = $tauxCdf ? ($montant / $tauxCdf) : $montant;

            return [
                'montant_eur' => round($montantEur, 2),
                'taux_eur_usd' => $tauxUsd,
                'taux_eur_cdf' => $tauxCdf,
            ];
        }

        throw new \RuntimeException("Devise non prise en charge pour la conversion : {$devise}.");
    }
}