<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class NewPasswordController extends Controller
{
    public const MAX_OTP_ATTEMPTS = 5;

    /**
     * Affiche le formulaire de vérification OTP + nouveau mot de passe.
     */
    public function create(Request $request): Response
    {
        return Inertia::render('Auth/ResetPassword', [
            'email' => $request->query('email', ''),
            'token' => $request->route('token', ''),
            'status' => session('status'),
        ]);
    }

    /**
     * Vérifie le code OTP à 6 chiffres, met à jour le mot de passe et révoque le code.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'otp' => ['required', 'string', 'regex:/^\d{6}$/'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ], [
            'otp.required' => 'Veuillez saisir le code OTP à 6 chiffres reçu par e-mail.',
            'otp.regex' => 'Le code OTP doit contenir exactement 6 chiffres.',
            'password.confirmed' => 'La confirmation du mot de passe ne correspond pas.',
        ]);

        $emailNormalized = strtolower(trim($validated['email']));
        $attemptKey = 'otp-verify:'.sha1($emailNormalized);

        if (RateLimiter::tooManyAttempts($attemptKey, self::MAX_OTP_ATTEMPTS)) {
            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

            throw ValidationException::withMessages([
                'otp' => 'Trop de tentatives incorrectes. Pour votre sécurité, ce code OTP a été invalidé. Veuillez en demander un nouveau.',
            ]);
        }

        $record = DB::table('password_reset_tokens')
            ->whereRaw('LOWER(email) = ?', [$emailNormalized])
            ->first();

        if (! $record || empty($record->created_at)) {
            RateLimiter::hit($attemptKey, 600);

            throw ValidationException::withMessages([
                'otp' => 'Aucun code OTP actif pour cette adresse e-mail. Veuillez demander un nouveau code.',
            ]);
        }

        $isExpired = Carbon::parse($record->created_at)
            ->addMinutes(PasswordResetLinkController::OTP_TTL_MINUTES)
            ->isPast();

        if ($isExpired) {
            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

            throw ValidationException::withMessages([
                'otp' => 'Ce code OTP a expiré (validité 10 minutes). Veuillez demander un nouveau code.',
            ]);
        }

        if (! Hash::check($validated['otp'], $record->token)) {
            RateLimiter::hit($attemptKey, 600);
            $remaining = RateLimiter::remaining($attemptKey, self::MAX_OTP_ATTEMPTS);

            if ($remaining <= 0) {
                DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

                throw ValidationException::withMessages([
                    'otp' => 'Code OTP incorrect. Nombre maximal de tentatives atteint : veuillez demander un nouveau code.',
                ]);
            }

            throw ValidationException::withMessages([
                'otp' => "Code OTP incorrect. Il vous reste {$remaining} tentative(s).",
            ]);
        }

        $user = User::whereRaw('LOWER(email) = ?', [$emailNormalized])->first();

        if (! $user || ! $user->isActive()) {
            throw ValidationException::withMessages([
                'email' => 'Ce compte est introuvable ou désactivé.',
            ]);
        }

        DB::transaction(function () use ($user, $validated, $emailNormalized) {
            $user->forceFill([
                'password' => Hash::make($validated['password']),
                'remember_token' => Str::random(60),
            ])->save();

            // Usage unique : suppression immédiate du code OTP
            DB::table('password_reset_tokens')->whereRaw('LOWER(email) = ?', [$emailNormalized])->delete();

            // Ferme les autres sessions actives si le driver est "database"
            if (config('session.driver') === 'database') {
                DB::table(config('session.table', 'sessions'))
                    ->where('user_id', $user->id)
                    ->delete();
            }
        });

        RateLimiter::clear($attemptKey);
        event(new PasswordReset($user));

        return redirect()
            ->route('login')
            ->with('status', 'Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.');
    }
}