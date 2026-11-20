<?php

namespace App\Console\Commands;

use App\Services\BudgetEngagementService;
use App\Services\SubmissionWindowService;
use Illuminate\Console\Command;

class ArchiveUnprocessedRequisitions extends Command
{
    protected $signature = 'requisitions:archive-expired';

    protected $description = 'Archive les réquisitions non finalisées dont le mois cible est expiré et libère les engagements budgétaires flottants.';

    public function handle(
        SubmissionWindowService $windowService,
        BudgetEngagementService $budgetService
    ): int {
        $count = $windowService->archiveExpiredMonthRequisitions($budgetService);
        $this->info("{$count} réquisition(s) expirée(s) archivée(s) comme non traitée(s).");

        return self::SUCCESS;
    }
}