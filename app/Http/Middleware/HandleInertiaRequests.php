<?php

namespace App\Http\Middleware;

use App\Models\DailyExchangeRate;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();

        if ($user) {
            $user->load([
                'project:id,name,full_name',
                'site:id,name,location',
                'roles:id,name',
            ]);
        }

        $userNotifications = [];
        if ($user) {
            $userNotifications = $user->unreadNotifications()
                ->latest()
                ->limit(20)
                ->get()
                ->map(function ($n) {
                    $payload = is_array($n->data) ? $n->data : (json_decode($n->data, true) ?: []);

                    return [
                        'id' => (string) $n->id,
                        'titre' => $payload['titre'] ?? 'Notification Système',
                        'message' => $payload['message'] ?? '',
                        'date' => $n->created_at?->format('d/m/Y H:i') ?? '',
                        'lu' => false,
                        'urgent' => (bool) ($payload['urgent'] ?? false),
                    ];
                })
                ->all();
        }

        $locale = $request->session()->get('locale', $request->cookie('locale', 'fr'));
        $locale = in_array($locale, ['fr', 'en'], true) ? $locale : 'fr';
        app()->setLocale($locale);

        $translationPath = lang_path("{$locale}.json");
        $translations = is_file($translationPath)
            ? json_decode(file_get_contents($translationPath), true, 512, JSON_THROW_ON_ERROR)
            : [];

        $activeRate = DailyExchangeRate::getActiveRate();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user,
            ],
            'notifications' => $userNotifications,
            'locale' => $locale,
            'translations' => $translations,
            'activeExchangeRate' => $activeRate ? [
                'date_taux' => $activeRate->date_taux?->format('d/m/Y'),
                'taux_eur_usd' => (float) $activeRate->taux_eur_usd,
                'taux_eur_cdf' => (float) $activeRate->taux_eur_cdf,
            ] : null,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}