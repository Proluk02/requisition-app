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
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $nature = $this->requisition->nature_requisition;
        $montant = number_format((float) $this->requisition->montant_total, 2, ',', ' ');

        return (new MailMessage)
            ->subject(__('Payment Request à établir — Réquisition :numero (:nature)', [
                'numero' => $this->requisition->numero_requisition,
                'nature' => $nature,
            ]))
            ->greeting(__('Bonjour :name,', ['name' => $notifiable->name]))
            ->line(__('La réquisition :numero (Nature : :nature, Projet : :projet) a reçu l\'approbation finale de la Direction Générale.', [
                'numero' => $this->requisition->numero_requisition,
                'nature' => $nature,
                'projet' => $this->requisition->projet,
            ]))
            ->line(__('En votre qualité de :role, ce dossier vous a été redirigé pour l\'établissement du Payment Request.', [
                'role' => $this->destinataireRoleLabel,
            ]))
            ->line(__('Montant approuvé : :montant :devise', [
                'montant' => $montant,
                'devise' => $this->requisition->devise,
            ]))
            ->line(__('Caisse / Source retenue : :caisse', ['caisse' => $this->requisition->caisse_decaissement]))
            ->action(__('Créer le Payment Request'), route('dashboard'))
            ->line(__('Merci de compléter les informations requises (Fournisseur ou Code Staff, Banque, Facture) puis d’imprimer le formulaire pour signature physique.'));
    }
}