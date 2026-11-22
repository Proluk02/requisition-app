<?php

namespace App\Notifications;

use App\Models\Requisition;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RequisitionStatusUpdated extends Notification
{
    use Queueable;

    public function __construct(
        public Requisition $requisition,
        public string $action,
        public string $etape,
        public ?string $commentaire = null
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $initiateur = $this->requisition->user;

        $mail = (new MailMessage)
            ->subject(__('Mise à jour Réquisition :numero - :action', [
                'numero' => $this->requisition->numero_requisition,
                'action' => $this->action,
            ]))
            ->greeting(__('Bonjour :name,', ['name' => $notifiable->name]))
            ->line(__("La réquisition :numero (Nature : :nature, Projet : :projet) initiée par :initiateur a été :action à l'étape :etape.", [
                'numero' => $this->requisition->numero_requisition,
                'nature' => $this->requisition->nature_requisition,
                'projet' => $this->requisition->projet,
                'initiateur' => $initiateur->name ?? 'Inconnu',
                'action' => $this->action,
                'etape' => $this->etape,
            ]))
            ->line(__('Montant : :montant :devise', [
                'montant' => number_format($this->requisition->montant_total, 2, ',', ' '),
                'devise' => $this->requisition->devise,
            ]));

        if (! empty($this->requisition->target_month)) {
            $mail->line(__('Mois concerné : :month', ['month' => $this->requisition->target_month]));
        }

        if (! empty($this->commentaire)) {
            $mail->line(__('Commentaire / Motif : :commentaire', ['commentaire' => $this->commentaire]));
        }

        $mail->action(__('Consulter la réquisition'), route('dashboard'));

        if (
            $notifiable instanceof User &&
            $notifiable->hasRole('project_manager') &&
            $initiateur &&
            ! empty($initiateur->email) &&
            $initiateur->email !== $notifiable->email
        ) {
            $mail->bcc($initiateur->email, $initiateur->name);
        }

        return $mail;
    }
}