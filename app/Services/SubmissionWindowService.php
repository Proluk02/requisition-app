<?php

namespace App\Services;

use App\Models\Requisition;
use App\Models\SpecialSubmissionSession;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SubmissionWindowService
{
    public const NORMAL_START_DAY = 20;
    public const NORMAL_END_DAY = 25;

    /**
     * Retourne les informations de la fenêtre de soumission pour aujourd'hui.
     */
    public function getWindowInfo(?Carbon $now = null): array
    {
        $now = $now ?? now();
        $day = (int) $now->day;
        $isNormalWindow = $day >= self::NORMAL_START_DAY && $day <= self::NORMAL_END_DAY;

        $currentMonth = $now->copy()->startOfMonth()->format('Y-m');
        $nextMonth = $now->copy()->startOfMonth()->addMonth()->format('Y-m');

        $defaultMonth = $isNormalWindow ? $nextMonth : $currentMonth;

        $moisFr = [
            '01' => 'Janvier', '02' => 'Février', '03' => 'Mars', '04' => 'Avril',
            '05' => 'Mai', '06' => 'Juin', '07' => 'Juillet', '08' => 'Août',
            '09' => 'Septembre', '10' => 'Octobre', '11' => 'Novembre', '12' => 'Décembre',
        ];

        $formatLabel = function (string $ym) use ($moisFr): string {
            [$y, $m] = explode('-', $ym);
            return ($moisFr[$m] ?? $m).' '.$y;
        };

        return [
            'is_normal_window' => $isNormalWindow,
            'current_day' => $day,
            'window_start_day' => self::NORMAL_START_DAY,
            'window_end_day' => self::NORMAL_END_DAY,
            'current_month' => $currentMonth,
            'current_month_label' => $formatLabel($currentMonth),
            'next_month' => $nextMonth,
            'next_month_label' => $formatLabel($nextMonth),
            'default_month' => $defaultMonth,
            'allowed_months' => [
                ['value' => $currentMonth, 'label' => $formatLabel($currentMonth).' (Mois en cours)'],
                ['value' => $nextMonth, 'label' => $formatLabel($nextMonth).' (Mois suivant)'],
            ],
        ];
    }

    /**
     * Retourne la liste des IDs de projets ayant actuellement une session spéciale active.
     */
    public function getActiveSpecialSessionProjectIds(): array
    {
        $now = now();

        return SpecialSubmissionSession::query()
            ->where('status', 'active')
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->pluck('project_id')
            ->map(fn ($id) => (string) $id)
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Retourne la session spéciale active d'un projet s'il en existe une.
     */
    public function getActiveSessionForProject(string $projectId): ?SpecialSubmissionSession
    {
        $now = now();

        return SpecialSubmissionSession::query()
            ->where('project_id', $projectId)
            ->where('status', 'active')
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->latest('ends_at')
            ->first();
    }

    /**
     * Vérifie si un projet est actuellement autorisé à soumettre une réquisition.
     */
    public function canProjectSubmit(string $projectId): bool
    {
        $info = $this->getWindowInfo();
        if ($info['is_normal_window']) {
            return true;
        }

        return $this->getActiveSessionForProject($projectId) !== null;
    }

    /**
     * Archive automatiquement en "non traité" les réquisitions non finalisées dont le mois cible est dépassé.
     * Libère en même temps tout montant budgétaire engagé ("somme flottante") sur ces dossiers.
     */
    public function archiveExpiredMonthRequisitions(BudgetEngagementService $budgetService): int
    {
        $currentMonth = now()->format('Y-m');

        // Clôture aussi les sessions spéciales dont la date de fin est dépassée
        SpecialSubmissionSession::query()
            ->where('status', 'active')
            ->where('ends_at', '<', now())
            ->update(['status' => 'closed']);

        // Statuts considérés comme déjà approuvés/terminés (ne doivent pas être archivés comme non traités)
        $completedOrFinalStatuses = [
            'ready_for_payment_request',
            'pr_draft',
            'completed',
            'decaissement_caisse',
            'decaisse',
            'cloture',
            'rejetee',
            'archived_unprocessed',
        ];

        $expiredRequisitions = Requisition::query()
            ->where('is_archived', false)
            ->whereNotNull('target_month')
            ->where('target_month', '<', $currentMonth)
            ->whereNotIn('status', $completedOrFinalStatuses)
            ->get();

        $archivedCount = 0;

        foreach ($expiredRequisitions as $req) {
            DB::transaction(function () use ($req, $budgetService, &$archivedCount) {
                $locked = Requisition::query()->whereKey($req->id)->lockForUpdate()->first();
                if (! $locked || $locked->is_archived) {
                    return;
                }

                $budgetService->releaseForRequisition($locked);

                $locked->update([
                    'is_archived' => true,
                    'archived_at' => now(),
                    'archived_reason' => "Mois cible ({$locked->target_month}) clôturé sans validation finale.",
                    'status' => 'archived_unprocessed',
                ]);

                $archivedCount++;
            });
        }

        return $archivedCount;
    }

    /**
     * Exécute l'archivage automatique une fois par jour au maximum sans dépendre d'un cron externe.
     */
    public function ensureDailyArchivingRan(BudgetEngagementService $budgetService): void
    {
        $cacheKey = 'bp_daily_archive_'.now()->format('Y-m-d');

        if (! Cache::has($cacheKey)) {
            $this->archiveExpiredMonthRequisitions($budgetService);
            Cache::put($cacheKey, true, now()->endOfDay());
        }
    }
}