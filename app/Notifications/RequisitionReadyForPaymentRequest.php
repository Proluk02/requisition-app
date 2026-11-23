<?php

namespace App\Notifications;

use App\Models\Requisition;
use Barryvdh\DomPDF\Facade\Pdf;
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
        $this->requisition->loadMissing([
            'demandes.justificatifs',
            'demandes.splits',
            'signatures.user',
            'project',
            'user',
        ]);

        $nature = $this->requisition->nature_requisition;
        $montant = number_format((float) $this->requisition->montant_total, 2, ',', ' ');

        $mail = (new MailMessage)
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

        try {
            $pdf = Pdf::loadView('pdf.requisition', ['requisition' => $this->requisition])
                ->setPaper('a4', 'landscape')
                ->output();

            $fileName = 'Requisition_'.str_replace(['/', '\\'], '-', $this->requisition->numero_requisition).'.pdf';
            $mail->attachData($pdf, $fileName, ['mime' => 'application/pdf']);
        } catch (\Throwable $e) {
            \Log::warning('Attachement PDF échoué dans RequisitionReadyForPaymentRequest: '.$e->getMessage());
        }

        return $mail;
    }
}