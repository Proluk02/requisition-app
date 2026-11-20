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
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->session->loadMissing(['project', 'requester']);

        return (new MailMessage)
            ->subject("Demande de Session Spéciale Hors Délai — Projet {$this->session->project?->name}")
            ->greeting("Bonjour {$notifiable->name},")
            ->line("Le Manager de Projet **{$this->session->requester?->name}** demande l'ouverture d'une **session spéciale de soumission de réquisitions** (hors période du 20 au 25) pour le projet **{$this->session->project?->name}**.")
            ->line("Motif invoqué : {$this->session->reason}")
            ->action('Examiner la demande', route('director.dashboard'))
            ->line('Une fois votre autorisation accordée, la Finance pourra ouvrir la session pour la durée définie.');
    }
}