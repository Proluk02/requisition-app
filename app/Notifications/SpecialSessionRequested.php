<?php

namespace App\Notifications;

use App\Models\SpecialSubmissionSession;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class SpecialSessionRequested extends Notification
{
    use Queueable;

    public function __construct(
        public SpecialSubmissionSession $session
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->session->loadMissing(['project', 'requester']);

        return (new MailMessage)
            ->subject(__('Demande de Session Spéciale Hors Délai — Projet :project', ['project' => $this->session->project?->name]))
            ->greeting(__('Bonjour :name,', ['name' => $notifiable->name]))
            ->line(__('Le Manager de Projet :requester demande une session spéciale de soumission de réquisitions hors période du 20 au 25 pour le projet :project.', [
                'requester' => $this->session->requester?->name,
                'project' => $this->session->project?->name,
            ]))
            ->line(__('Motif invoqué : :reason', ['reason' => $this->session->reason]))
            ->action(__('Examiner la demande'), route('director.dashboard'))
            ->line(__('Une fois votre autorisation accordée, la Finance pourra ouvrir la session pour la durée définie.'));
    }
}