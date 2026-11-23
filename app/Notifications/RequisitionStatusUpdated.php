<?php

namespace App\Notifications;

use App\Models\Requisition;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;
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
        return [];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->requisition->loadMissing([
            'demandes.justificatifs',
            'demandes.splits',
            'signatures.user',
            'project',
            'user',
            'paymentRequest.items',
            'paymentRequest.attachments',
            'paymentRequest.bankAccount',
            'paymentRequest.supplier',
            'paymentRequest.staffMember',
            'paymentRequest.project',
        ]);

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

        if (in_array($this->requisition->status, ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture'], true)) {
            try {
                $reqPdf = Pdf::loadView('pdf.requisition', ['requisition' => $this->requisition])
                    ->setPaper('a4', 'landscape')
                    ->output();
                $reqName = 'Requisition_'.str_replace(['/', '\\'], '-', $this->requisition->numero_requisition).'.pdf';
                $mail->attachData($reqPdf, $reqName, ['mime' => 'application/pdf']);

                $pr = $this->requisition->paymentRequest;
                if ($pr && ($pr->is_locked || $pr->status === 'validated')) {
                    $payload = "BP-PR:{$pr->voucher_number}|{$pr->verification_hash}";
                    $qrCode = new QrCode(
                        data: $payload,
                        encoding: new Encoding('UTF-8'),
                        errorCorrectionLevel: ErrorCorrectionLevel::Medium,
                        size: 90,
                        margin: 1,
                        roundBlockSizeMode: RoundBlockSizeMode::Margin,
                    );
                    $qrDataUri = (new PngWriter)->write($qrCode)->getDataUri();

                    $prPdf = Pdf::loadView('pdf.payment-request', [
                        'pr' => $pr,
                        'qrDataUri' => $qrDataUri,
                    ])->setPaper('a4', 'portrait')->output();

                    $prName = 'PaymentRequest_'.str_replace(['/', '\\'], '-', $pr->voucher_number).'.pdf';
                    $mail->attachData($prPdf, $prName, ['mime' => 'application/pdf']);
                }
            } catch (\Throwable $e) {
                \Log::warning('Attachement PDF échoué dans RequisitionStatusUpdated: '.$e->getMessage());
            }
        }

        return $mail;
    }
}