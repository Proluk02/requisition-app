<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class DailyWorkflowReportNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $recipientName,
        public string $roleLabel,
        public array $pendingRequisitions,
        public array $approvedUpdates,
        public array $paymentRequestsSummary,
        public string $reportDate
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Rapport Quotidien Bon Pasteur — {$this->reportDate}")
            ->view('emails.daily-digest', [
                'recipientName' => $this->recipientName,
                'roleLabel' => $this->roleLabel,
                'pendingRequisitions' => $this->pendingRequisitions,
                'approvedUpdates' => $this->approvedUpdates,
                'paymentRequestsSummary' => $this->paymentRequestsSummary,
                'reportDate' => $this->reportDate,
                'dashboardUrl' => route('dashboard'),
            ]);
    }
}