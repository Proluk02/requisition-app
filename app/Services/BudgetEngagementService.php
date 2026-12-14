<?php

namespace App\Services;

use App\Models\BudgetLine;
use App\Models\DailyExchangeRate;
use App\Models\Requisition;
use App\Models\RequisitionBudgetEngagement;

class BudgetEngagementService
{
    /**
     * Normalise le libellé d'une devise (CDF -> FC).
     */
    public function normalizeCurrency(?string $devise): string
    {
        $clean = strtoupper(trim((string) ($devise ?: 'EUR')));

        return $clean === 'CDF' ? 'FC' : $clean;
    }

    /**
     * Convertit un montant de la devise de la réquisition vers la devise de la ligne budgétaire
     * en utilisant exclusivement les taux enregistrés dans le système (pivot EUR haute précision, un seul arrondi final).
     *
     * @throws \RuntimeException si aucun taux valide n'est configuré
     */
    public function convertToLineCurrency(float $amount, string $fromDevise, string $toDevise, ?DailyExchangeRate $rate = null): float
    {
        $from = $this->normalizeCurrency($fromDevise);
        $to = $this->normalizeCurrency($toDevise ?: 'EUR');

        if ($from === $to) {
            return round($amount, 2);
        }

        $activeRate = $rate ?? DailyExchangeRate::getActiveRate();
        if (! $activeRate) {
            throw new \RuntimeException(
                "Impossible de convertir {$from} vers {$to} : aucun taux de change n’est enregistré dans le système."
            );
        }

        $tauxUsd = (float) $activeRate->taux_eur_usd;
        $tauxCdf = (float) $activeRate->taux_eur_cdf;

        if (($from === 'USD' || $to === 'USD') && $tauxUsd <= 0) {
            throw new \RuntimeException(
                'Taux de change EUR/USD invalide ou non configuré dans le système.'
            );
        }

        if (($from === 'FC' || $to === 'FC') && $tauxCdf <= 0) {
            throw new \RuntimeException(
                'Taux de change EUR/CDF invalide ou non configuré dans le système.'
            );
        }

        // Pivot EUR sans arrondi intermédiaire pour éviter toute dérive sur les conversions FC <-> USD
        $amountInEur = match ($from) {
            'EUR' => $amount,
            'USD' => $amount / $tauxUsd,
            'FC' => $amount / $tauxCdf,
            default => throw new \RuntimeException("Devise source non supportée : {$from}"),
        };

        $converted = match ($to) {
            'EUR' => $amountInEur,
            'USD' => $amountInEur * $tauxUsd,
            'FC' => $amountInEur * $tauxCdf,
            default => throw new \RuntimeException("Devise cible non supportée : {$to}"),
        };

        return round($converted, 2);
    }

    /**
     * Engage (réserve en "somme flottante") les montants d'une réquisition sur ses lignes budgétaires
     * après conversion stricte dans la devise de chaque ligne et vérification du solde disponible.
     * À appeler dans une DB::transaction().
     */
    public function engageForRequisition(Requisition $requisition, ?DailyExchangeRate $rate = null): void
    {
        $this->releaseForRequisition($requisition);

        $requisition->loadMissing(['demandes.splits']);
        $activeRate = $rate ?? DailyExchangeRate::getActiveRate();

        // Regroupe les montants (dans la devise de la réquisition) par code budgétaire normalisé
        $amountsByCode = [];

        foreach ($requisition->demandes as $demande) {
            if ($demande->splits->isNotEmpty()) {
                foreach ($demande->splits as $split) {
                    $codeNorm = BudgetLine::normalizeCode($split->code_allocation);
                    if ($codeNorm === '') {
                        continue;
                    }
                    $amountsByCode[$codeNorm] = ($amountsByCode[$codeNorm] ?? 0.0) + (float) $split->montant;
                }
            } else {
                $codeNorm = BudgetLine::normalizeCode($demande->code_allocation ?: $demande->code_all_budget);
                if ($codeNorm === '') {
                    continue;
                }
                $amountsByCode[$codeNorm] = ($amountsByCode[$codeNorm] ?? 0.0) + (float) $demande->total_ligne;
            }
        }

        foreach ($amountsByCode as $codeNorm => $rawAmount) {
            if ($rawAmount <= 0) {
                continue;
            }

            $budgetLine = BudgetLine::query()
                ->where('project_id', $requisition->project_id)
                ->whereRaw('LOWER(TRIM(code)) = ?', [$codeNorm])
                ->lockForUpdate()
                ->first();

            if (! $budgetLine) {
                continue;
            }

            $lineDevise = $budgetLine->devise ?: 'EUR';
            $convertedAmount = $this->convertToLineCurrency(
                $rawAmount,
                $requisition->devise,
                $lineDevise,
                $activeRate
            );

            $soldeActuel = round((float) $budgetLine->solde, 2);
            if ($convertedAmount > $soldeActuel + 0.01) {
                throw new \RuntimeException(
                    "Dépassement budgétaire sur la ligne {$budgetLine->code} : nécessite {$convertedAmount} {$lineDevise} (équivalent de {$rawAmount} {$requisition->devise}), solde disponible : {$soldeActuel} {$lineDevise}."
                );
            }

            $nouvelEngage = round((float) $budgetLine->montant_engage + $convertedAmount, 2);
            $nouveauSolde = round((float) $budgetLine->budget_initial - $nouvelEngage - (float) $budgetLine->montant_decaisse, 2);

            $budgetLine->update([
                'montant_engage' => $nouvelEngage,
                'solde' => max(0, $nouveauSolde),
            ]);

            RequisitionBudgetEngagement::create([
                'requisition_id' => $requisition->id,
                'budget_line_id' => $budgetLine->id,
                'amount' => $convertedAmount,
                'status' => 'engaged',
            ]);
        }
    }

    /**
     * Libère les sommes flottantes ("engaged") si la réquisition est rejetée, modifiée ou archivée.
     * À appeler dans une DB::transaction().
     */
    public function releaseForRequisition(Requisition $requisition): void
    {
        $engagements = RequisitionBudgetEngagement::query()
            ->where('requisition_id', $requisition->id)
            ->where('status', 'engaged')
            ->lockForUpdate()
            ->get();

        foreach ($engagements as $engagement) {
            $budgetLine = BudgetLine::query()
                ->whereKey($engagement->budget_line_id)
                ->lockForUpdate()
                ->first();

            if ($budgetLine) {
                $nouvelEngage = max(0, round((float) $budgetLine->montant_engage - (float) $engagement->amount, 2));
                $nouveauSolde = round((float) $budgetLine->budget_initial - $nouvelEngage - (float) $budgetLine->montant_decaisse, 2);

                $budgetLine->update([
                    'montant_engage' => $nouvelEngage,
                    'solde' => max(0, $nouveauSolde),
                ]);
            }

            $engagement->update(['status' => 'released']);
        }
    }

    /**
     * Confirme définitivement la consommation lors de l'enregistrement définitif du Payment Request :
     * bascule le montant de "montant_engage" (flottant) vers "montant_decaisse" (confirmé).
     * À appeler dans une DB::transaction().
     */
    public function confirmForPaymentRequest(Requisition $requisition): void
    {
        $engagements = RequisitionBudgetEngagement::query()
            ->where('requisition_id', $requisition->id)
            ->where('status', 'engaged')
            ->lockForUpdate()
            ->get();

        if ($engagements->isEmpty()) {
            $this->engageForRequisition($requisition);
            $engagements = RequisitionBudgetEngagement::query()
                ->where('requisition_id', $requisition->id)
                ->where('status', 'engaged')
                ->lockForUpdate()
                ->get();
        }

        foreach ($engagements as $engagement) {
            $budgetLine = BudgetLine::query()
                ->whereKey($engagement->budget_line_id)
                ->lockForUpdate()
                ->first();

            if ($budgetLine) {
                $nouvelEngage = max(0, round((float) $budgetLine->montant_engage - (float) $engagement->amount, 2));
                $nouveauDecaisse = round((float) $budgetLine->montant_decaisse + (float) $engagement->amount, 2);
                $nouveauSolde = round((float) $budgetLine->budget_initial - $nouvelEngage - $nouveauDecaisse, 2);

                $budgetLine->update([
                    'montant_engage' => $nouvelEngage,
                    'montant_decaisse' => $nouveauDecaisse,
                    'solde' => max(0, $nouveauSolde),
                ]);
            }

            $engagement->update(['status' => 'confirmed']);
        }
    }
}