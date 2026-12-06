@props(['url'])
@php
    $logoUrl = asset('assets/images/logo.png');
@endphp
<tr>
<td class="header" style="background-color: #0B192C; border-bottom: 4px solid #F58F20; padding: 18px 24px; text-align: left;">
<a href="{{ $url }}" style="display: inline-block; text-decoration: none; color: #ffffff;">
<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
<tr>
<td style="vertical-align: middle; padding-right: 12px;">
<div style="width: 38px; height: 38px; border-radius: 50%; background-color: #ffffff; padding: 3px; text-align: center;">
<img src="{{ $logoUrl }}" alt="BP" width="32" height="32" style="display: block; width: 32px; height: 32px; border-radius: 50%; object-fit: contain;">
</div>
</td>
<td style="vertical-align: middle;">
<div style="font-size: 15px; font-weight: 700; color: #ffffff; line-height: 1.2;">Bon Pasteur Kolwezi A.S.B.L.</div>
<div style="font-size: 10.5px; color: #cbd5e1; text-transform: uppercase; letter-spacing: 0.8px; margin-top: 2px;">Système de Gestion des Réquisitions</div>
</td>
</tr>
</table>
</a>
</td>
</tr>