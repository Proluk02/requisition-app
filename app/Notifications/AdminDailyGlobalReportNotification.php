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

class AdminDailyGlobalReportNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $adminName,
        public string $reportDate,
        public array $globalStats,
        public array $delayedRequisitions,
        public array $allPendingRequisitions,
        public array $treatedRequisitions24h,
        public array $paymentRequestsSummary,
        public array $dispatchLog
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $delayedCount = (int) ($this->globalStats['delayed_count'] ?? 0);
        $subjectPrefix = $delayedCount > 0 ? "[{$delayedCount} Hors Délai] " : '';

        $mail = (new MailMessage)
            ->subject("{$subjectPrefix}Rapport Global Admin Bon Pasteur — {$this->reportDate}")
            ->view('emails.admin-daily-digest', [
                'adminName' => $this->adminName,
                'reportDate' => $this->reportDate,
                'globalStats' => $this->globalStats,
                'delayedRequisitions' => $this->delayedRequisitions,
                'allPendingRequisitions' => $this->allPendingRequisitions,
                'treatedRequisitions24h' => $this->treatedRequisitions24h,
                'paymentRequestsSummary' => $this->paymentRequestsSummary,
                'dispatchLog' => $this->dispatchLog,
                'dashboardUrl' => route('dashboard'),
            ]);

        $this->attachRecentValidatedPdfs($mail);

        return $mail;
    }

    private function attachRecentValidatedPdfs(MailMessage $mail): void
    {
        $reqIds = collect($this->treatedRequisitions24h)
            ->pluck('id')
            ->filter()
            ->unique()
            ->take(10)
            ->values();

        $attachedPrIds = collect();

        if ($reqIds->isNotEmpty()) {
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
                ->whereIn('id', $reqIds)
                ->whereIn('status', ['ready_for_payment_request', 'pr_draft', 'completed', 'decaisse', 'cloture'])
                ->get();

            foreach ($requisitions as $req) {
                try {
                    $reqPdf = Pdf::loadView('pdf.requisition', ['requisition' => $req])
                        ->setPaper('a4', 'landscape')
                        ->output();
                    $reqFilename = 'Requisition_'.str_replace(['/', '\\'], '-', $req->numero_requisition).'.pdf';
                    $mail->attachData($reqPdf, $reqFilename, ['mime' => 'application/pdf']);

                    if ($req->paymentRequest && ($req->paymentRequest->is_locked || $req->paymentRequest->status === 'validated')) {
                        $this->attachPaymentRequestPdf($mail, $req->paymentRequest);
                        $attachedPrIds->push((string) $req->paymentRequest->id);
                    }
                } catch (\Throwable $e) {
                    \Log::warning('Rapport Admin: échec attachement PDF réquisition '.$req->numero_requisition.': '.$e->getMessage());
                }
            }
        }

        $prVouchers = collect($this->paymentRequestsSummary)
            ->filter(fn ($pr) => ! empty($pr['is_locked']))
            ->pluck('voucher_number')
            ->filter()
            ->unique()
            ->take(10)
            ->values();

        if ($prVouchers->isNotEmpty()) {
            $prs = PaymentRequest::with([
                'requisition.demandes.splits',
                'requisition.signatures.user',
                'items',
                'attachments',
                'bankAccount',
                'supplier',
                'staffMember',
                'project',
            ])
                ->whereIn('voucher_number', $prVouchers)
                ->where('is_locked', true)
                ->get();

            foreach ($prs as $pr) {
                if ($attachedPrIds->contains((string) $pr->id)) {
                    continue;
                }
                $this->attachPaymentRequestPdf($mail, $pr);
            }
        }
    }

    private function attachPaymentRequestPdf(MailMessage $mail, PaymentRequest $pr): void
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
            \Log::warning('Rapport Admin: échec attachement PDF PR '.$pr->voucher_number.': '.$e->getMessage());
        }
    }
}