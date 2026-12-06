<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Notifications\PasswordResetOtpNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetLinkController extends Controller
{
    public const OTP_TTL_MINUTES = 10;

    /**
     * Affiche le formulaire de demande d'OTP.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    /**
     * Génère et envoie automatiquement un code OTP à 6 chiffres par e-mail.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ], [
            'email.required' => 'Veuillez saisir votre adresse e-mail.',
            'email.email' => 'Veuillez saisir une adresse e-mail valide.',
        ]);

        $emailNormalized = strtolower(trim($validated['email']));
        $sendThrottleKey = 'otp-send:'.sha1($emailNormalized.'|'.$request->ip());

        if (RateLimiter::tooManyAttempts($sendThrottleKey, 3)) {
            $seconds = RateLimiter::availableIn($sendThrottleKey);

            throw ValidationException::withMessages([
                'email' => "Trop de demandes d'OTP. Veuillez patienter {$seconds} secondes avant de réessayer.",
            ]);
        }

        RateLimiter::hit($sendThrottleKey, 600);

        $user = User::whereRaw('LOWER(email) = ?', [$emailNormalized])->first();

        if ($user && $user->isActive()) {
            $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($otp),
                    'created_at' => now(),
                ]
            );

            // Réinitialise le compteur d'essais de saisie pour le nouvel OTP
            RateLimiter::clear('otp-verify:'.sha1($emailNormalized));

            try {
                $user->notify(new PasswordResetOtpNotification($otp, self::OTP_TTL_MINUTES));
            } catch (\Throwable $e) {
                Log::error('Échec envoi OTP réinitialisation mot de passe : '.$e->getMessage());

                throw ValidationException::withMessages([
                    'email' => "Impossible d'envoyer l'e-mail de vérification pour le moment. Vérifiez la configuration SMTP.",
                ]);
            }
        }

        $neutralStatus = 'Si cette adresse e-mail correspond à un compte actif, un code OTP à 6 chiffres valable '
            .self::OTP_TTL_MINUTES.' minutes vient de vous être envoyé.';

        return redirect()
            ->route('password.reset', ['email' => $emailNormalized])
            ->with('status', $neutralStatus);
    }
}