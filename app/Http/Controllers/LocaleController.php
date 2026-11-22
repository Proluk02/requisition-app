<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;

class LocaleController extends Controller
{
    public function switch(Request $request, string $locale)
    {
        if (in_array($locale, ['fr', 'en'], true)) {
            session(['locale' => $locale]);
            App::setLocale($locale);
            cookie()->queue(cookie()->forever('locale', $locale));
        }

        return redirect()->back();
    }
}