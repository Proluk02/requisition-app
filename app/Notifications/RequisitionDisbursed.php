<?php

namespace App\Notifications;

use App\Models\Requisition;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RequisitionDisbursed extends Notification
{
    use Queueable;

    public function __construct(
        public Requisition $requisition
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->requisition->load([
            'demandes.justificatifs',
            'demandes.splits',
            'signatures.user',
            'project',
            'user',
        ]);

        $pdf = Pdf::loadView('pdf.requisition', ['requisition' => $this->requisition])
            ->setPaper('a4', 'landscape');

        $fileName = 'Requisition_' . str_replace('/', '-', $this->requisition->numero_requisition) . '_PAYE.pdf';

        return (new MailMessage)
            ->subject(__('Fonds décaissés : Réquisition :numero', ['numero' => $this->requisition->numero_requisition]))
            ->greeting(__('Bonjour :name,', ['name' => $notifiable->name]))
            ->line(__('Les fonds pour la réquisition :numero ont été décaissés avec succès.', ['numero' => $this->requisition->numero_requisition]))
            ->line(__('Montant : :montant :devise', [
                'montant' => number_format($this->requisition->montant_total, 2, ',', ' '),
                'devise' => $this->requisition->devise,
            ]))
            ->line(__('Référence de paiement : :reference', ['reference' => $this->requisition->reference_paiement]))
            ->line(__('Guichet : :caisse', ['caisse' => $this->requisition->caisse_decaissement]))
            ->line(__('Vous trouverez en pièce jointe le document PDF final estampillé PAYÉ.'))
            ->action(__('Voir dans l\'application'), route('dashboard'))
            ->attachData($pdf->output(), $fileName, [
                'mime' => 'application/pdf',
            ]);
    }
}