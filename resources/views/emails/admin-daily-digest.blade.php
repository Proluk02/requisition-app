@php
    $logoUrl = asset('assets/images/logo.png');
@endphp
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rapport Global Admin — {{ $reportDate }}</title>
</head>
<body style="margin:0; padding:0; background-color:#F1F5F9; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#1E293B;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F1F5F9; padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:760px; background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(15,23,42,0.06);">
                    <!-- En-tête -->
                    <tr>
                        <td style="background-color:#0B192C; padding:18px 24px; border-bottom:4px solid #F58F20;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="vertical-align:middle;">
                                        <table role="presentation" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td style="vertical-align:middle; padding-right:12px;">
                                                    <div style="width:40px; height:40px; border-radius:50%; background-color:#FFFFFF; padding:3px; text-align:center;">
                                                        <img src="{{ $logoUrl }}" alt="BP" width="34" height="34" style="display:block; width:34px; height:34px; border-radius:50%; object-fit:contain;">
                                                    </div>
                                                </td>
                                                <td style="vertical-align:middle;">
                                                    <div style="color:#FFFFFF; font-size:15px; font-weight:700; line-height:1.2;">
                                                        Bon Pasteur Kolwezi A.S.B.L.
                                                    </div>
                                                    <div style="color:#CBD5E1; font-size:10.5px; text-transform:uppercase; letter-spacing:0.8px; margin-top:2px;">
                                                        Supervision &amp; Audit — {{ $reportDate }}
                                                    </div>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                    <td align="right" style="vertical-align:middle; color:#F58F20; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px;">
                                        Rapport Global Admin
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Corps -->
                    <tr>
                        <td style="padding:24px;">
                            <p style="margin:0 0 12px 0; font-size:13.5px; color:#334155;">
                                Bonjour <strong>{{ $adminName }}</strong>,
                            </p>
                            <p style="margin:0 0 18px 0; font-size:13px; line-height:1.55; color:#475569;">
                                Voici la synthèse globale de l’activité des réquisitions et des Payment Requests arrêtée au <strong>{{ $reportDate }}</strong>, accompagnée de la copie des rapports envoyés aux utilisateurs.
                            </p>

                            <!-- KPIs globaux -->
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:22px; border-collapse:separate; border-spacing:8px 0;">
                                <tr>
                                    <td style="width:20%; background:#FFFBEB; border:1px solid #FDE68A; border-radius:6px; padding:10px; text-align:center;">
                                        <div style="font-size:10px; text-transform:uppercase; color:#92400E; font-weight:700;">En attente</div>
                                        <div style="font-size:20px; font-weight:800; color:#B45309; margin-top:4px;">{{ $globalStats['pending_count'] ?? 0 }}</div>
                                    </td>
                                    <td style="width:20%; background:{{ ($globalStats['delayed_count'] ?? 0) > 0 ? '#FEF2F2' : '#F0FDF4' }}; border:1px solid {{ ($globalStats['delayed_count'] ?? 0) > 0 ? '#FECACA' : '#BBF7D0' }}; border-radius:6px; padding:10px; text-align:center;">
                                        <div style="font-size:10px; text-transform:uppercase; color:{{ ($globalStats['delayed_count'] ?? 0) > 0 ? '#991B1B' : '#166534' }}; font-weight:700;">Hors délai (&gt;48h)</div>
                                        <div style="font-size:20px; font-weight:800; color:{{ ($globalStats['delayed_count'] ?? 0) > 0 ? '#DC2626' : '#15803D' }}; margin-top:4px;">{{ $globalStats['delayed_count'] ?? 0 }}</div>
                                    </td>
                                    <td style="width:20%; background:#ECFDF5; border:1px solid #A7F3D0; border-radius:6px; padding:10px; text-align:center;">
                                        <div style="font-size:10px; text-transform:uppercase; color:#065F46; font-weight:700;">Traitées (24h)</div>
                                        <div style="font-size:20px; font-weight:800; color:#059669; margin-top:4px;">{{ $globalStats['treated_24h_count'] ?? 0 }}</div>
                                    </td>
                                    <td style="width:20%; background:#EFF6FF; border:1px solid #BFDBFE; border-radius:6px; padding:10px; text-align:center;">
                                        <div style="font-size:10px; text-transform:uppercase; color:#1E40AF; font-weight:700;">PR (24h/Brouil.)</div>
                                        <div style="font-size:20px; font-weight:800; color:#04326D; margin-top:4px;">{{ $globalStats['pr_count'] ?? 0 }}</div>
                                    </td>
                                    <td style="width:20%; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:10px; text-align:center;">
                                        <div style="font-size:10px; text-transform:uppercase; color:#334155; font-weight:700;">Mails envoyés</div>
                                        <div style="font-size:20px; font-weight:800; color:#0B192C; margin-top:4px;">{{ count($dispatchLog) }}</div>
                                    </td>
                                </tr>
                            </table>

                            <!-- 1. HORS DÉLAI (> 48h) -->
                            <h2 style="margin:0 0 8px 0; font-size:13px; font-weight:700; text-transform:uppercase; color:#B91C1C; border-bottom:2px solid #FECACA; padding-bottom:4px;">
                                1. Dossiers Hors Délai de Traitement (&gt; 48h) — ({{ count($delayedRequisitions) }})
                            </h2>
                            @if(empty($delayedRequisitions))
                                <p style="margin:0 0 18px 0; font-size:12px; color:#15803D; background:#F0FDF4; border:1px solid #BBF7D0; padding:8px 12px; border-radius:4px;">
                                    Aucun dossier en retard de traitement (&gt; 48h) actuellement.
                                </p>
                            @else
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px; border-collapse:collapse; font-size:11.5px; border:1px solid #FECACA;">
                                    <thead>
                                        <tr style="background:#FEE2E2; color:#991B1B; text-align:left;">
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA;">N°</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA;">Projet</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA;">Demandeur</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA; text-align:right;">Montant</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA;">Bloqué à l'étape</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #FECACA; text-align:center;">Retard</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($delayedRequisitions as $row)
                                            <tr style="border-bottom:1px solid #FEE2E2; background:#FFFBFB;">
                                                <td style="padding:6px 8px; font-family:monospace; font-weight:700; color:#991B1B;">{{ $row['numero'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['projet'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['initiateur'] }}</td>
                                                <td style="padding:6px 8px; text-align:right; font-family:monospace; font-weight:700;">{{ $row['montant'] }}</td>
                                                <td style="padding:6px 8px; font-weight:600; color:#B91C1C;">{{ $row['statut'] }}</td>
                                                <td style="padding:6px 8px; text-align:center; font-weight:700; color:#DC2626;">{{ $row['retard'] }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif

                            <!-- 2. TOUTES LES RÉQUISITIONS EN ATTENTE -->
                            <h2 style="margin:0 0 8px 0; font-size:13px; font-weight:700; text-transform:uppercase; color:#B45309; border-bottom:2px solid #FDE68A; padding-bottom:4px;">
                                2. Réquisitions En Attente (Tous Projets) — ({{ count($allPendingRequisitions) }})
                            </h2>
                            @if(empty($allPendingRequisitions))
                                <p style="margin:0 0 18px 0; font-size:12px; color:#64748B; font-style:italic;">Aucune réquisition en attente.</p>
                            @else
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px; border-collapse:collapse; font-size:11.5px; border:1px solid #E2E8F0;">
                                    <thead>
                                        <tr style="background:#0B192C; color:#FFFFFF; text-align:left;">
                                            <th style="padding:7px 8px;">N°</th>
                                            <th style="padding:7px 8px;">Projet</th>
                                            <th style="padding:7px 8px;">Nature</th>
                                            <th style="padding:7px 8px;">Initiateur</th>
                                            <th style="padding:7px 8px; text-align:right;">Montant</th>
                                            <th style="padding:7px 8px;">Étape actuelle</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($allPendingRequisitions as $row)
                                            <tr style="border-bottom:1px solid #E2E8F0;">
                                                <td style="padding:6px 8px; font-family:monospace; font-weight:700; color:#04326D;">
                                                    {{ $row['numero'] }}
                                                    @if(!empty($row['is_urgent']))
                                                        <span style="color:#DC2626; font-size:9.5px;">[URGENT]</span>
                                                    @endif
                                                </td>
                                                <td style="padding:6px 8px;">{{ $row['projet'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['nature'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['initiateur'] }}</td>
                                                <td style="padding:6px 8px; text-align:right; font-family:monospace; font-weight:700;">{{ $row['montant'] }}</td>
                                                <td style="padding:6px 8px; color:#B45309; font-weight:600;">{{ $row['statut'] }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif

                            <!-- 3. RÉQUISITIONS TRAITÉES / APPROUVÉES (24H) -->
                            <h2 style="margin:0 0 8px 0; font-size:13px; font-weight:700; text-transform:uppercase; color:#065F46; border-bottom:2px solid #A7F3D0; padding-bottom:4px;">
                                3. Réquisitions Traitées / Validées (Dernières 24h) — ({{ count($treatedRequisitions24h) }})
                            </h2>
                            @if(empty($treatedRequisitions24h))
                                <p style="margin:0 0 18px 0; font-size:12px; color:#64748B; font-style:italic;">Aucun mouvement validé sur les dernières 24h.</p>
                            @else
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px; border-collapse:collapse; font-size:11.5px; border:1px solid #E2E8F0;">
                                    <thead>
                                        <tr style="background:#ECFDF5; color:#065F46; text-align:left;">
                                            <th style="padding:7px 8px; border-bottom:1px solid #A7F3D0;">N°</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #A7F3D0;">Projet</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #A7F3D0;">Initiateur</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #A7F3D0; text-align:right;">Montant</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #A7F3D0;">Statut actuel</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($treatedRequisitions24h as $row)
                                            <tr style="border-bottom:1px solid #E2E8F0;">
                                                <td style="padding:6px 8px; font-family:monospace; font-weight:700; color:#04326D;">{{ $row['numero'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['projet'] }}</td>
                                                <td style="padding:6px 8px;">{{ $row['initiateur'] }}</td>
                                                <td style="padding:6px 8px; text-align:right; font-family:monospace; font-weight:700;">{{ $row['montant'] }}</td>
                                                <td style="padding:6px 8px; color:#065F46; font-weight:600;">{{ $row['statut'] }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif

                            <!-- 4. PAYMENT REQUESTS -->
                            <h2 style="margin:0 0 8px 0; font-size:13px; font-weight:700; text-transform:uppercase; color:#04326D; border-bottom:2px solid #BFDBFE; padding-bottom:4px;">
                                4. Payment Requests (Brouillons &amp; Validés 24h) — ({{ count($paymentRequestsSummary) }})
                            </h2>
                            @if(empty($paymentRequestsSummary))
                                <p style="margin:0 0 18px 0; font-size:12px; color:#64748B; font-style:italic;">Aucun Payment Request en cours ou validé sur les dernières 24h.</p>
                            @else
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px; border-collapse:collapse; font-size:11.5px; border:1px solid #E2E8F0;">
                                    <thead>
                                        <tr style="background:#EFF6FF; color:#1E3A8A; text-align:left;">
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE;">Voucher #</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE;">Réq #</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE;">Projet</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE;">Payable To</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE; text-align:right;">Montant</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #BFDBFE;">Statut</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($paymentRequestsSummary as $pr)
                                            <tr style="border-bottom:1px solid #E2E8F0;">
                                                <td style="padding:6px 8px; font-family:monospace; font-weight:700; color:#04326D;">{{ $pr['voucher_number'] }}</td>
                                                <td style="padding:6px 8px; font-family:monospace;">{{ $pr['requisition_numero'] }}</td>
                                                <td style="padding:6px 8px;">{{ $pr['projet'] }}</td>
                                                <td style="padding:6px 8px;">{{ $pr['payable_to'] }}</td>
                                                <td style="padding:6px 8px; text-align:right; font-family:monospace; font-weight:700;">{{ $pr['montant'] }}</td>
                                                <td style="padding:6px 8px; font-weight:600; color:{{ !empty($pr['is_overdue']) ? '#DC2626' : (!empty($pr['is_locked']) ? '#059669' : '#B45309') }};">{{ $pr['statut'] }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif

                            <!-- 5. COPIE / JOURNAL DES RAPPORTS ENVOYÉS AUX COLLABORATEURS -->
                            <h2 style="margin:0 0 8px 0; font-size:13px; font-weight:700; text-transform:uppercase; color:#0B192C; border-bottom:2px solid #CBD5E1; padding-bottom:4px;">
                                5. Copie &amp; Suivi des Rapports Envoyés aux Utilisateurs — ({{ count($dispatchLog) }})
                            </h2>
                            @if(empty($dispatchLog))
                                <p style="margin:0 0 18px 0; font-size:12px; color:#64748B; font-style:italic;">Aucun rapport individuel n'a nécessité d'envoi aujourd'hui.</p>
                            @else
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:22px; border-collapse:collapse; font-size:11px; border:1px solid #E2E8F0;">
                                    <thead>
                                        <tr style="background:#F8FAFC; color:#334155; text-align:left;">
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1;">Destinataire</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1;">Rôle</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1; text-align:center;">À traiter</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1; text-align:center;">Suivi</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1; text-align:center;">PR</th>
                                            <th style="padding:7px 8px; border-bottom:1px solid #CBD5E1;">Dossiers transmis</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($dispatchLog as $log)
                                            <tr style="border-bottom:1px solid #E2E8F0;">
                                                <td style="padding:6px 8px;">
                                                    <strong>{{ $log['name'] }}</strong><br>
                                                    <span style="color:#64748B; font-size:10px;">{{ $log['email'] }}</span>
                                                </td>
                                                <td style="padding:6px 8px; color:#04326D; font-weight:600;">{{ $log['role'] }}</td>
                                                <td style="padding:6px 8px; text-align:center; font-weight:700; color:{{ $log['pending_count'] > 0 ? '#B45309' : '#64748B' }};">{{ $log['pending_count'] }}</td>
                                                <td style="padding:6px 8px; text-align:center; font-weight:700;">{{ $log['updates_count'] }}</td>
                                                <td style="padding:6px 8px; text-align:center; font-weight:700;">{{ $log['pr_count'] }}</td>
                                                <td style="padding:6px 8px; font-family:monospace; font-size:10px; color:#334155;">{{ $log['references'] ?: '—' }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $dashboardUrl }}" style="display:inline-block; background-color:#04326D; color:#FFFFFF; text-decoration:none; font-size:13px; font-weight:600; padding:10px 24px; border-radius:6px;">
                                            Ouvrir le Tableau de Bord
                                        </a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Pied de page -->
                    <tr>
                        <td style="background-color:#F8FAFC; border-top:1px solid #E2E8F0; padding:14px 24px; text-align:center;">
                            <p style="margin:0; font-size:10.5px; color:#64748B;">
                                Bon Pasteur Kolwezi A.S.B.L. — Rapport de supervision automatique envoyé chaque jour à 07h00.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>