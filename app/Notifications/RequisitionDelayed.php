<?php

namespace App\Notifications;

use App\Models\Requisition;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RequisitionDelayed extends Notification
{
    use Queueable;

    public function __construct(
        public Requisition $requisition
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail', 'database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(__('URGENT - Retard de traitement : Réquisition :numero', ['numero' => $this->requisition->numero_requisition]))
            ->error()
            ->greeting(__('Bonjour :name,', ['name' => $notifiable->name]))
            ->line(__('La réquisition :numero de :name attend votre validation depuis plus de 48 heures.', [
                'numero' => $this->requisition->numero_requisition,
                'name' => $this->requisition->user->name,
            ]))
            ->line(__('Montant : :montant :devise', [
                'montant' => number_format($this->requisition->montant_total, 2, ',', ' '),
                'devise' => $this->requisition->devise,
            ]))
            ->line(__('Merci de traiter ce dossier rapidement afin de ne pas bloquer les opérations.'))
            ->action(__('Traiter la réquisition'), route('dashboard'));
    }

    public function toArray(object $notifiable): array
    {
        return [
            'titre' => __('Retard d\'approbation (> 48h)'),
            'message' => __('La réquisition :numero est en attente de traitement depuis plus de 48 heures.', [
                'numero' => $this->requisition->numero_requisition,
            ]),
            'urgent' => true,
        ];
    }
}