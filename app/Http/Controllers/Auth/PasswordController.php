<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Notifications\PasswordResetOtpNotification;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class PasswordController extends Controller
{
    public const OTP_TTL_MINUTES = 10;

    public const MAX_OTP_ATTEMPTS = 5;

    /**
     * Envoie automatiquement un code OTP à 6 chiffres sur l'e-mail de l'utilisateur connecté.
     *
     * @throws ValidationException
     */
    public function sendOtp(Request $request): RedirectResponse
    {
        $user = $request->user();
        $emailNormalized = strtolower(trim($user->email));
        $throttleKey = 'profile-otp-send:'.sha1($user->id.'|'.$request->ip());

        if (RateLimiter::tooManyAttempts($throttleKey, 3)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            throw ValidationException::withMessages([
                'otp' => "Trop de demandes d'OTP. Veuillez patienter {$seconds} secondes.",
            ]);
        }

        RateLimiter::hit($throttleKey, 600);

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($otp),
                'created_at' => now(),
            ]
        );

        RateLimiter::clear('profile-otp-verify:'.sha1($emailNormalized));

        try {
            $user->notify(new PasswordResetOtpNotification(
                otp: $otp,
                expiresInMinutes: self::OTP_TTL_MINUTES,
                actionUrl: route('profile.edit'),
                subjectLine: 'Code OTP — Changement de mot de passe'
            ));
        } catch (\Throwable $e) {
            Log::error('Échec envoi OTP changement mot de passe profil : '.$e->getMessage());

            throw ValidationException::withMessages([
                'otp' => "Impossible d'envoyer le code OTP par e-mail. Vérifiez la configuration SMTP.",
            ]);
        }

        return back()->with('success', "Code OTP envoyé à {$user->email} (valable 10 minutes).");
    }

    /**
     * Met à jour le mot de passe après vérification du mot de passe actuel ET du code OTP reçu par e-mail.
     *
     * @throws ValidationException
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'otp' => ['required', 'string', 'regex:/^\d{6}$/'],
            'password' => ['required', Password::min(8)->letters()->numbers(), 'confirmed'],
        ], [
            'otp.required' => 'Veuillez saisir le code OTP à 6 chiffres reçu par e-mail.',
            'otp.regex' => 'Le code OTP doit contenir exactement 6 chiffres.',
            'password.confirmed' => 'La confirmation du mot de passe ne correspond pas.',
        ]);

        $user = $request->user();
        $emailNormalized = strtolower(trim($user->email));
        $attemptKey = 'profile-otp-verify:'.sha1($emailNormalized);

        if (RateLimiter::tooManyAttempts($attemptKey, self::MAX_OTP_ATTEMPTS)) {
            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

            throw ValidationException::withMessages([
                'otp' => 'Trop de tentatives incorrectes. Ce code OTP a été invalidé. Veuillez en demander un nouveau.',
            ]);
        }

        $record = DB::table('password_reset_tokens')
            ->whereRaw('LOWER(email) = ?', [$emailNormalized])
            ->first();

        if (! $record || empty($record->created_at)) {
            RateLimiter::hit($attemptKey, 600);

            throw ValidationException::withMessages([
                'otp' => 'Aucun code OTP actif. Cliquez sur « Envoyer un code OTP ».',
            ]);
        }

        $isExpired = Carbon::parse($record->created_at)
            ->addMinutes(self::OTP_TTL_MINUTES)
            ->isPast();

        if ($isExpired) {
            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

            throw ValidationException::withMessages([
                'otp' => 'Ce code OTP a expiré (validité 10 minutes). Demandez un nouveau code.',
            ]);
        }

        if (! Hash::check($validated['otp'], $record->token)) {
            RateLimiter::hit($attemptKey, 600);
            $remaining = RateLimiter::remaining($attemptKey, self::MAX_OTP_ATTEMPTS);

            if ($remaining <= 0) {
                DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

                throw ValidationException::withMessages([
                    'otp' => 'Code OTP incorrect. Nombre maximal de tentatives atteint : demandez un nouveau code.',
                ]);
            }

            throw ValidationException::withMessages([
                'otp' => "Code OTP incorrect. Il vous reste {$remaining} tentative(s).",
            ]);
        }

        DB::transaction(function () use ($user, $validated, $emailNormalized) {
            $user->forceFill([
                'password' => Hash::make($validated['password']),
                'remember_token' => Str::random(60),
            ])->save();

            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();
        });

        RateLimiter::clear($attemptKey);

        return back()->with('success', 'Mot de passe mis à jour avec succès.');
    }
}