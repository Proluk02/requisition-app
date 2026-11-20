<?php

namespace App\Services;

use App\Models\BudgetLine;
use App\Models\DailyExchangeRate;
use App\Models\Requisition;
use App\Models\RequisitionBudgetEngagement;

class BudgetEngagementService
{
    /**
     * Convertit un montant de la devise de la réquisition vers la devise de la ligne budgétaire.
     */
    public function convertToLineCurrency(float $amount, string $fromDevise, string $toDevise, ?DailyExchangeRate $rate = null): float
    {
        $from = strtoupper(trim($fromDevise));
        $to = strtoupper(trim($toDevise ?: 'EUR'));

        if ($from === 'CDF') {
            $from = 'FC';
        }
        if ($to === 'CDF') {
            $to = 'FC';
        }

        if ($from === $to) {
            return round($amount, 2);
        }

        $activeRate = $rate ?? DailyExchangeRate::getActiveRate();
        $conv = DailyExchangeRate::convertToEur($amount, $from, $activeRate);
        $amountEur = (float) $conv['montant_eur'];

        if ($to === 'EUR') {
            return round($amountEur, 2);
        }

        if ($to === 'USD') {
            $tauxUsd = (float) ($conv['taux_eur_usd'] ?: 1.08);
            return round($amountEur * $tauxUsd, 2);
        }

        if ($to === 'FC') {
            $tauxCdf = (float) ($conv['taux_eur_cdf'] ?: 3000);
            return round($amountEur * $tauxCdf, 2);
        }

        return round($amountEur, 2);
    }

    /**
     * Engage (réserve en "somme flottante") les montants d'une réquisition sur ses lignes budgétaires.
     * Libère d'abord un éventuel engagement précédent pour garantir la cohérence après modification.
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

            $convertedAmount = $this->convertToLineCurrency(
                $rawAmount,
                $requisition->devise,
                $budgetLine->devise ?: 'EUR',
                $activeRate
            );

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

        // Cas rare (ex: urgence directe ayant sauté le MP sans engagement préalable)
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