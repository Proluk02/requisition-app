<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class FinanceRequisitionApproved extends Notification
{
    use Queueable;

    public function __construct(
        public string $requisitionId,
        public string $numero,
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'titre' => __('Réquisition validée par Finance'),
            'message' => __('La réquisition :numero a été validée par Finance et transmise à l’étape suivante.', [
                'numero' => $this->numero,
            ]),
            'requisition_id' => $this->requisitionId,
            'urgent' => false,
        ];
    }
}
