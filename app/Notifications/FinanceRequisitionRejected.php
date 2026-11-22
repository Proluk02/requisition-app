<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class FinanceRequisitionRejected extends Notification
{
    use Queueable;

    public function __construct(
        public string $requisitionId,
        public string $numero,
        public string $motif,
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
            'titre' => __('Réquisition à corriger'),
            'message' => __('La réquisition :numero a été renvoyée en brouillon par Finance. Motif : :motif', [
                'numero' => $this->numero,
                'motif' => $this->motif,
            ]),
            'requisition_id' => $this->requisitionId,
            'motif' => $this->motif,
            'urgent' => true,
        ];
    }
}
