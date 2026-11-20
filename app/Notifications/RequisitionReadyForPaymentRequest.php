<?php

namespace App\Notifications;

use App\Models\Requisition;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RequisitionReadyForPaymentRequest extends Notification
{
    use Queueable;

    public function __construct(
        public Requisition $requisition,
        public string $destinataireRoleLabel
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $nature = $this->requisition->nature_requisition;
        $montant = number_format((float) $this->requisition->montant_total, 2, ',', ' ');

        return (new MailMessage)
            ->subject("Payment Request à établir — Réquisition {$this->requisition->numero_requisition} ({$nature})")
            ->greeting("Bonjour {$notifiable->name},")
            ->line("La réquisition **{$this->requisition->numero_requisition}** (Nature : **{$nature}**, Projet : **{$this->requisition->projet}**) a reçu l'approbation finale de la Direction Générale.")
            ->line("En votre qualité de **{$this->destinataireRoleLabel}**, ce dossier vous a été redirigé pour l'établissement du **Payment Request**.")
            ->line("Montant approuvé : **{$montant} {$this->requisition->devise}**")
            ->line("Caisse / Source retenue : **{$this->requisition->caisse_decaissement}**")
            ->action('Créer le Payment Request', route('dashboard'))
            ->line('Merci de compléter les informations requises (Fournisseur ou Code Staff, Banque, Facture) puis d’imprimer le formulaire pour signature physique.');
    }
}