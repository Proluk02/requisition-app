<?php

namespace App\Console\Commands;

use App\Models\PaymentRequest;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckPaymentRequestDelays extends Command
{
    protected $signature = 'payment-requests:check-delays';

    protected $description = 'Alerte sur les Payment Requests en brouillon ayant dépassé le délai de validation défini.';

    public function handle(): int
    {
        $overdueDrafts = PaymentRequest::with(['requisition', 'project'])
            ->where('status', 'draft')
            ->where('is_locked', false)
            ->whereNotNull('draft_deadline_at')
            ->where('draft_deadline_at', '<', now())
            ->get();

        $notified = 0;

        foreach ($overdueDrafts as $pr) {
            $cacheKey = 'pr_delay_alert_'.$pr->id.'_'.now()->format('Y-m-d');
            if (Cache::has($cacheKey)) {
                continue;
            }

            $recipients = collect();
            if ($pr->created_by) {
                $recipients->push($pr->created_by);
            }
            foreach (User::role('finance')->pluck('id') as $finId) {
                $recipients->push((string) $finId);
            }

            foreach ($recipients->unique() as $userId) {
                DB::table('notifications')->insert([
                    'id' => (string) Str::uuid(),
                    'type' => 'App\\Notifications\\RequisitionWorkflowNotification',
                    'notifiable_type' => 'App\\Models\\User',
                    'notifiable_id' => $userId,
                    'data' => json_encode([
                        'titre' => "Délai brouillon PR dépassé — {$pr->voucher_number}",
                        'message' => "Le brouillon du Payment Request {$pr->voucher_number} ({$pr->project?->name}) a dépassé son délai de validation ({$pr->draft_deadline_at->format('d/m/Y H:i')}).",
                        'urgent' => true,
                        'date' => now()->format('d/m/Y H:i'),
                    ]),
                    'read_at' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            Cache::put($cacheKey, true, now()->endOfDay());
            $notified++;
        }

        $this->info("{$notified} brouillon(s) PR en retard notifié(s).");

        return self::SUCCESS;
    }
}