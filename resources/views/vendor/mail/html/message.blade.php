@php
    $appName = config('app.name');
    $brandName = (empty($appName) || strtolower($appName) === 'laravel')
        ? 'Bon Pasteur Kolwezi A.S.B.L.'
        : $appName;
@endphp
<x-mail::layout>
<x-slot:header>
<x-mail::header :url="config('app.url')">
{{ $brandName }}
</x-mail::header>
</x-slot:header>

{{ $slot }}

@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{{ $subcopy }}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

<x-slot:footer>
<x-mail::footer>
© {{ date('Y') }} {{ $brandName }}. {{ __('Tous droits réservés.') }}
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>