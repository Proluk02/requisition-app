@php
    $logoUrl = asset('assets/images/logo.png');
@endphp
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Code OTP — Bon Pasteur Kolwezi</title>
</head>
<body style="margin:0; padding:0; background-color:#F1F5F9; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#1E293B;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F1F5F9; padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px; background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(15,23,42,0.06);">
                    <!-- En-tête avec logo officiel Bon Pasteur -->
                    <tr>
                        <td style="background-color:#0B192C; padding:18px 28px; border-bottom:4px solid #F58F20;">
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
                                                        Bon Pasteur A.S.B.L.
                                                    </div>
                                                    <div style="color:#CBD5E1; font-size:10.5px; text-transform:uppercase; letter-spacing:0.8px; margin-top:2px;">
                                                        Kolwezi — RDC
                                                    </div>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                    <td align="right" style="vertical-align:middle; color:#F58F20; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px;">
                                        Sécurité Compte
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Contenu principal -->
                    <tr>
                        <td style="padding:28px;">
                            <h1 style="margin:0 0 12px 0; font-size:18px; font-weight:700; color:#0B192C;">
                                Code de vérification (OTP)
                            </h1>

                            <p style="margin:0 0 14px 0; font-size:13.5px; line-height:1.6; color:#334155;">
                                Bonjour <strong>{{ $userName }}</strong>,
                            </p>

                            <p style="margin:0 0 20px 0; font-size:13.5px; line-height:1.6; color:#334155;">
                                Vous avez demandé la modification ou réinitialisation de votre mot de passe sur la plateforme <strong>Bon Pasteur Kolwezi ASBL</strong>. Utilisez le code de vérification ci-dessous :
                            </p>

                            <!-- Boîte OTP -->
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px 0;">
                                <tr>
                                    <td align="center" style="background-color:#F8FAFC; border:1.5px dashed #04326D; border-radius:8px; padding:20px 16px;">
                                        <span style="display:block; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:1.2px; color:#64748B; margin-bottom:8px;">
                                            Votre code OTP à usage unique
                                        </span>
                                        <span style="display:inline-block; font-family:'Courier New', Courier, monospace; font-size:32px; font-weight:800; letter-spacing:10px; color:#04326D;">
                                            {{ $otp }}
                                        </span>
                                        <span style="display:block; font-size:11.5px; color:#B45309; font-weight:600; margin-top:10px;">
                                            Valable pendant {{ $expiresInMinutes }} minutes
                                        </span>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px 0;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $resetUrl }}" style="display:inline-block; background-color:#04326D; color:#FFFFFF; text-decoration:none; font-size:13px; font-weight:600; padding:10px 22px; border-radius:6px;">
                                            Accéder au formulaire
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <div style="background-color:#FEF2F2; border-left:3px solid #DC2626; padding:10px 14px; border-radius:4px; font-size:12px; line-height:1.5; color:#7F1D1D;">
                                <strong>Conseil de sécurité :</strong> Ne communiquez jamais ce code à qui que ce soit. Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail ; votre mot de passe actuel reste inchangé.
                            </div>
                        </td>
                    </tr>

                    <!-- Pied de page institutionnel -->
                    <tr>
                        <td style="background-color:#F8FAFC; border-top:1px solid #E2E8F0; padding:16px 28px; text-align:center;">
                            <p style="margin:0 0 4px 0; font-size:11px; font-weight:600; color:#475569;">
                                Bon Pasteur A.S.B.L. — Kolwezi, Province du Lualaba, RDC
                            </p>
                            <p style="margin:0; font-size:10.5px; color:#94A3B8;">
                                N° 04, Avenue Bon Pasteur contre Sendwe, Quartier Kanina, Commune Dilala
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>