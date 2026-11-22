<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="UTF-8">
    <title>{{ __('Rapport Quotidien — Bon Pasteur ASBL') }}</title>
</head>
<body style="margin:0; padding:0; background-color:#F8FAFC; font-family: Arial, Helvetica, sans-serif; color:#0F172A; font-size:13px; line-height:1.5;">
    <div style="max-width:700px; margin:24px auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:6px; overflow:hidden;">
        <div style="background:#0B192C; color:#FFFFFF; padding:18px 24px;">
            <div style="font-size:11px; text-transform:uppercase; letter-spacing:1px; color:#94A3B8;">
                {{ __('Bon Pasteur Kolwezi ASBL — Rapport Quotidien') }} ({{ $reportDate }})
            </div>
            <div style="font-size:17px; font-weight:bold; margin-top:4px;">
                {{ __('Synthèse des Réquisitions & Payment Requests') }}
            </div>
        </div>

        <div style="padding:22px 24px;">
            <p style="margin-top:0;">{{ __('Bonjour') }} <strong>{{ $recipientName }}</strong> ({{ __($roleLabel) }}),</p>
            <p style="color:#475569;">
                {{ __('Voici votre récapitulatif matinal consolidé avant le début de la journée de travail.') }}
            </p>

            @if(count($pendingRequisitions) > 0)
                <h3 style="font-size:13px; color:#04326D; text-transform:uppercase; border-bottom:1px solid #E2E8F0; padding-bottom:6px; margin-top:22px;">
                    {{ __('1. Dossiers en attente de votre action') }} ({{ count($pendingRequisitions) }})
                </h3>
                <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
                    <thead>
                        <tr style="background:#F1F5F9; color:#334155; text-align:left;">
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Numéro') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Projet / Nature') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Initiateur') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0; text-align:right;">{{ __('Montant') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Statut') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($pendingRequisitions as $row)
                            <tr>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; font-weight:bold; color:#04326D;">
                                    {{ $row['numero'] }}
                                    @if($row['is_urgent'])
                                        <span style="color:#DC2626; font-size:10px;">[URGENT]</span>
                                    @endif
                                </td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ $row['projet'] }} ({{ __($row['nature']) }})</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ $row['initiateur'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; text-align:right; font-weight:bold;">{{ $row['montant'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ __($row['statut']) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @endif

            @if(count($approvedUpdates) > 0)
                <h3 style="font-size:13px; color:#059669; text-transform:uppercase; border-bottom:1px solid #E2E8F0; padding-bottom:6px; margin-top:22px;">
                    {{ __('Réquisitions validées / avancées (dernières 24h)') }} ({{ count($approvedUpdates) }})
                </h3>
                <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
                    <thead>
                        <tr style="background:#ECFDF5; color:#065F46; text-align:left;">
                            <th style="padding:8px; border:1px solid #D1FAE5;">{{ __('Numéro') }}</th>
                            <th style="padding:8px; border:1px solid #D1FAE5;">{{ __('Projet / Nature') }}</th>
                            <th style="padding:8px; border:1px solid #D1FAE5; text-align:right;">{{ __('Montant') }}</th>
                            <th style="padding:8px; border:1px solid #D1FAE5;">{{ __('Étape actuelle') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($approvedUpdates as $row)
                            <tr>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; font-weight:bold;">{{ $row['numero'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ $row['projet'] }} ({{ __($row['nature']) }})</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; text-align:right; font-weight:bold;">{{ $row['montant'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ __($row['statut']) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @endif

            @if(count($paymentRequestsSummary) > 0)
                <h3 style="font-size:13px; color:#0B192C; text-transform:uppercase; border-bottom:1px solid #E2E8F0; padding-bottom:6px; margin-top:22px;">
                    {{ __('Payment Requests (dernières 24h)') }} ({{ count($paymentRequestsSummary) }})
                </h3>
                <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
                    <thead>
                        <tr style="background:#F1F5F9; color:#334155; text-align:left;">
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Voucher #') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('Réq # / Projet') }}</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">Payable To</th>
                            <th style="padding:8px; border:1px solid #E2E8F0; text-align:right;">Montant</th>
                            <th style="padding:8px; border:1px solid #E2E8F0;">{{ __('État') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($paymentRequestsSummary as $pr)
                            <tr>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; font-weight:bold; color:#04326D;">{{ $pr['voucher_number'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ $pr['requisition_numero'] }} ({{ $pr['projet'] }})</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ $pr['payable_to'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0; text-align:right; font-weight:bold;">{{ $pr['montant'] }}</td>
                                <td style="padding:7px 8px; border:1px solid #E2E8F0;">{{ __($pr['statut']) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @endif

            <div style="margin-top:24px; text-align:center;">
                <a href="{{ $dashboardUrl }}" style="display:inline-block; background:#04326D; color:#FFFFFF; text-decoration:none; padding:10px 22px; border-radius:4px; font-weight:bold; font-size:12px;">
                    {{ __('Accéder à mon Tableau de Bord') }}
                </a>
            </div>
        </div>

        <div style="background:#F8FAFC; border-top:1px solid #E2E8F0; padding:12px 24px; font-size:11px; color:#64748B;">
            {{ __('Ceci est un rapport automatique envoyé chaque matin à 07h00 pour éviter la saturation de votre boîte mail. Les alertes en direct restent visibles dans l’application.') }}
        </div>
    </div>
</body>
</html>