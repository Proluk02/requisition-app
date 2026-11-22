<?php

namespace App\Console\Commands;

use App\Models\Requisition;
use App\Models\User;
use App\Notifications\RequisitionDelayed;
use Illuminate\Console\Command;

class CheckRequisitionDelays extends Command
{
    protected $signature = 'requisitions:check-delays';

    protected $description = 'Vérifie les réquisitions en attente depuis plus de 48h et alerte les validateurs actifs (incluant délégations).';

    public function handle(): int
    {
        $threshold = now()->subHours(48);

        $delayedRequisitions = Requisition::with('user')
            ->where('is_archived', false)
            ->whereNotIn('status', [
                'ready_for_payment_request',
                'pr_draft',
                'completed',
                'decaisse',
                'cloture',
                'rejetee',
                'archived_unprocessed',
            ])
            ->where('updated_at', '<=', $threshold)
            ->get();

        $count = 0;

        foreach ($delayedRequisitions as $requisition) {
            $usersToNotify = $this->getPendingValidators($requisition);

            foreach ($usersToNotify as $user) {
                $user->notify(new RequisitionDelayed($requisition));
                $count++;
            }
        }

        $this->info("{$count} alertes de retard (48h) ont été envoyées.");

        return self::SUCCESS;
    }

    private function getPendingValidators(Requisition $requisition)
    {
        return match ($requisition->status) {
            'returned_to_beneficiary' => collect([$requisition->user])->filter(),
            'draft', 'returned_to_project_manager', 'returned_to_finance', 'returned_to_admin_manager', 'returned_to_urgent_initiator', 'urgent_direction' =>
                User::activeValidatorsFor('project_manager', $requisition->project_id),
            'visa_mp' => User::activeValidatorsFor('finance'),
            'visa_pam', 'controle_finance' => User::activeValidatorsFor('admin_manager'),
            'visa_admin' => User::activeValidatorsFor('director'),
            default => collect([]),
        };
    }
}