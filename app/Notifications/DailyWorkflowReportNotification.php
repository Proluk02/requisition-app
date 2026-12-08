<?php

namespace App\Notifications;

use App\Models\PaymentRequest;
use App\Models\Requisition;
use Barryvdh\DomPDF\Facade\Pdf;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class DailyWorkflowReportNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $recipientName,
        public string $roleLabel,
        public array $pendingRequisitions,
        public array $approvedUpdates,
        public array $paymentRequestsSummary,
        public string $reportDate
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("Rapport Quotidien Bon Pasteur — {$this->reportDate}")
            ->view('emails.daily-digest', [
                'recipientName' => $this->recipientName,
                'roleLabel' => $this->roleLabel,
                'pendingRequisitions' => $this->pendingRequisitions,
                'approvedUpdates' => $this->approvedUpdates,
                'paymentRequestsSummary' => $this->paymentRequestsSummary,
                'reportDate' => $this->reportDate,
                'dashboardUrl' => route('dashboard'),
            ]);

        $this->attachValidatedDocuments($mail);

        return $mail;
    }

    private function attachValidatedDocuments(MailMessage $mail): void
    {
        // Uniquement les dossiers présents dans LA situation de cet utilisateur
        $reqIds = collect($this->approvedUpdates)
            ->flatMap(fn ($item) => [
                $item['requisition_id'] ?? null,
                $item['id'] ?? null,
            ])
            ->filter()
            ->unique()
            ->values();

        $reqNumbers = collect($this->approvedUpdates)
            ->map(fn ($item) => $item['numero'] ?? $item['numero_requisition'] ?? null)
            ->filter()
            ->unique()
            ->values();

        $prIds = collect($this->paymentRequestsSummary)
            ->flatMap(fn ($item) => [
                $item['payment_request_id'] ?? null,
                $item['id'] ?? null,
            ])
            ->filter()
            ->unique()
            ->values();

        $prVouchers = collect($this->paymentRequestsSummary)
            ->map(fn ($item) => $item['voucher_number'] ?? null)
            ->filter()
            ->unique()
            ->values();

        $finalStatuses = ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture'];
        $attachedPrIds = collect();

        if ($reqIds->isNotEmpty() || $reqNumbers->isNotEmpty()) {
            $requisitions = Requisition::with([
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
            ])
                ->whereIn('status', $finalStatuses)
                ->where(function ($sub) use ($reqIds, $reqNumbers) {
                    if ($reqIds->isNotEmpty()) {
                        $sub->whereIn('id', $reqIds);
                    }
                    if ($reqNumbers->isNotEmpty()) {
                        $sub->orWhereIn('numero_requisition', $reqNumbers);
                    }
                })
                ->limit(10)
                ->get();

            foreach ($requisitions as $req) {
                try {
                    $reqPdf = Pdf::loadView('pdf.requisition', ['requisition' => $req])
                        ->setPaper('a4', 'landscape')
                        ->output();

                    $reqFilename = 'Requisition_'.str_replace(['/', '\\'], '-', $req->numero_requisition).'.pdf';
                    $mail->attachData($reqPdf, $reqFilename, ['mime' => 'application/pdf']);

                    if ($req->paymentRequest && ($req->paymentRequest->is_locked || $req->paymentRequest->status === 'validated')) {
                        $this->attachSinglePaymentRequest($mail, $req->paymentRequest);
                        $attachedPrIds->push((string) $req->paymentRequest->id);
                    }
                } catch (\Throwable $e) {
                    \Log::warning('Rapport quotidien: échec attachement PDF réquisition '.$req->numero_requisition.': '.$e->getMessage());
                }
            }
        }

        if ($prIds->isNotEmpty() || $prVouchers->isNotEmpty()) {
            $extraPrs = PaymentRequest::with([
                'requisition.demandes.splits',
                'requisition.signatures.user',
                'items',
                'attachments',
                'bankAccount',
                'supplier',
                'staffMember',
                'project',
            ])
                ->where(function ($q) use ($prIds, $prVouchers) {
                    if ($prIds->isNotEmpty()) {
                        $q->whereIn('id', $prIds);
                    }
                    if ($prVouchers->isNotEmpty()) {
                        $q->orWhereIn('voucher_number', $prVouchers);
                    }
                })
                ->where('is_locked', true)
                ->limit(10)
                ->get();

            foreach ($extraPrs as $pr) {
                if ($attachedPrIds->contains((string) $pr->id)) {
                    continue;
                }
                $this->attachSinglePaymentRequest($mail, $pr);
            }
        }
    }

    private function attachSinglePaymentRequest(MailMessage $mail, PaymentRequest $pr): void
    {
        try {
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

            $prFilename = 'PaymentRequest_'.str_replace(['/', '\\'], '-', $pr->voucher_number).'.pdf';
            $mail->attachData($prPdf, $prFilename, ['mime' => 'application/pdf']);
        } catch (\Throwable $e) {
            \Log::warning('Rapport quotidien: échec attachement PDF PaymentRequest '.$pr->voucher_number.': '.$e->getMessage());
        }
    }
}