<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetOtpNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $otp,
        public int $expiresInMinutes = 10,
        public ?string $actionUrl = null,
        public ?string $subjectLine = null
    ) {
        $this->locale = app()->getLocale();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject($this->subjectLine ?? 'Code de vérification OTP — Sécurité du mot de passe')
            ->view('emails.password-reset-otp', [
                'userName' => $notifiable->name ?? 'Utilisateur',
                'otp' => $this->otp,
                'expiresInMinutes' => $this->expiresInMinutes,
                'resetUrl' => $this->actionUrl ?? route('password.reset', ['email' => $notifiable->email ?? '']),
            ]);
    }
}