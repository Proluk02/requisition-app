<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="UTF-8">
    <title>{{ __('Payment Request') }} {{ $pr->voucher_number }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 10mm 12mm;
        }
        body {
            font-family: 'Helvetica', 'Arial', sans-serif;
            font-size: 9px;
            color: #111827;
            margin: 0;
            padding: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }

        /* --- EN-TÊTE OFFICIEL --- */
        .header-table {
            margin-bottom: 10px;
        }
        .header-table td {
            vertical-align: middle;
        }
        .org-name {
            font-size: 8.5px;
            font-weight: bold;
            color: #111827;
        }
        .org-addr {
            font-size: 7.5px;
            color: #111827;
            line-height: 1.35;
        }
        .title-main {
            font-size: 11px;
            font-weight: bold;
            color: #111827;
            text-align: center;
            text-transform: uppercase;
        }
        .title-sub {
            font-size: 9.5px;
            font-weight: bold;
            text-align: center;
            margin-top: 3px;
        }
        .title-country {
            font-size: 9.5px;
            font-weight: bold;
            text-align: center;
            margin-top: 3px;
        }
        .caisse-label {
            font-size: 9px;
            font-weight: bold;
            text-align: right;
            color: #111827;
        }

        /* --- BLOC PAYABLE TO (GAUCHE) & ACCOUNTING USE ONLY (DROITE) --- */
        .meta-wrapper {
            margin-bottom: 10px;
        }
        .payable-title {
            color: #DC2626;
            font-weight: bold;
            font-size: 9.5px;
            padding-bottom: 4px;
        }
        .payable-table td {
            padding: 2.5px 4px 2.5px 0;
            font-size: 8.8px;
            vertical-align: bottom;
        }
        .payable-lbl {
            width: 26%;
            font-weight: bold;
            color: #111827;
            white-space: nowrap;
        }
        .payable-line {
            border-bottom: 1px solid #374151;
            font-weight: bold;
            color: #111827;
            padding-left: 4px;
        }
        .amount-blue {
            color: #0284C7;
            font-weight: bold;
        }
        .issuance-note {
            padding-top: 5px;
            font-size: 8.2px;
            font-weight: bold;
            color: #111827;
        }

        .accounting-table {
            border: 1px solid #111827;
        }
        .accounting-table th {
            border: 1px solid #111827;
            text-align: center;
            font-weight: bold;
            font-size: 9px;
            padding: 3.5px 6px;
            background: #FFFFFF;
            color: #111827;
        }
        .accounting-table td {
            border-bottom: 1px solid #4B5563;
            padding: 3px 6px;
            font-size: 8.5px;
        }
        .acc-lbl {
            width: 36%;
            font-weight: bold;
            color: #111827;
            border-right: 1px solid #9CA3AF;
        }
        .acc-val {
            font-weight: bold;
            color: #111827;
        }

        /* --- TABLEAU DES LIGNES --- */
        .items-table {
            border: 1.5px solid #111827;
        }
        .items-table th {
            border: 1px solid #111827;
            padding: 4px 4px;
            font-size: 8.5px;
            font-weight: bold;
            text-align: center;
            background: #FFFFFF;
            color: #111827;
        }
        .items-table td {
            border: 1px solid #4B5563;
            padding: 3px 5px;
            font-size: 8.5px;
            height: 15px;
            vertical-align: middle;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }

        /* --- LIGNE TOTAL SOUS TABLEAU --- */
        .total-bar {
            width: 100%;
            border-collapse: collapse;
        }
        .support-note {
            color: #DC2626;
            font-weight: bold;
            font-size: 8.5px;
            padding-top: 4px;
            vertical-align: top;
        }
        .total-lbl-box {
            border: 1.5px solid #111827;
            border-top: none;
            font-weight: bold;
            text-align: center;
            padding: 3.5px 6px;
            font-size: 9px;
        }
        .total-val-box {
            border: 1.5px solid #111827;
            border-top: none;
            border-left: none;
            font-weight: bold;
            text-align: right;
            padding: 3.5px 6px;
            font-size: 9px;
        }

        /* --- SIGNATURES --- */
        .sig-wrapper {
            margin-top: 16px;
        }
        .sig-block td {
            padding: 2px 0;
            font-size: 8.5px;
            vertical-align: bottom;
        }
        .sig-lbl {
            width: 78px;
            font-weight: bold;
            color: #111827;
        }
        .sig-line-val {
            border-bottom: 1px solid #374151;
            font-weight: bold;
            padding-left: 4px;
        }
        .sig-pos-val {
            border-bottom: 1px solid #374151;
            font-weight: bold;
            color: #0284C7;
            padding-left: 4px;
        }
        .sig-spacer {
            height: 16px;
        }
        .footer-meta {
            margin-top: 14px;
            font-size: 7.2px;
            color: #6B7280;
            border-top: 1px solid #E5E7EB;
            padding-top: 4px;
        }
    </style>
</head>
<body>
    @php
        $logoPath = public_path('assets/images/logo.png');
        $displayCurrency = $pr->currency === 'FC' ? 'CDF' : $pr->currency;
        $totalFormatted = number_format((float) $pr->total_amount, 2, ',', ' ');
        $rowCount = max(16, $pr->items->count());
    @endphp

    <!-- 1. EN-TÊTE -->
    <table class="header-table">
        <tr>
            <td style="width: 11%; text-align: left;">
                @if(file_exists($logoPath))
                    <img src="{{ $logoPath }}" alt="Logo" style="width: 54px; height: 54px;">
                @endif
            </td>
            <td style="width: 33%;">
                <div class="org-name">Bon Pasteur A.S.B.L</div>
                <div class="org-addr">
                    N° 04, Avenue Bon Pasteur contre Sendwe,<br>
                    Quartier Kanina, Commune Dilala,<br>
                    Ville de Kolwezi, Province du Lualaba/RDC<br>
                    <strong>Référence : Concession Domaine Mariale</strong>
                </div>
            </td>
            <td style="width: 36%;">
                <div class="title-main">PAYMENT REQUEST</div>
                <div class="title-sub">{{ $pr->voucher_type }}</div>
                <div class="title-country">D.R. Congo BP</div>
            </td>
            <td style="width: 20%; text-align: right;">
                <div class="caisse-label">{{ $pr->caisse_label ?: 'Compte Principal' }}</div>
            </td>
        </tr>
    </table>

    <!-- 2. PAYABLE TO & ACCOUNTING USE ONLY -->
    <table class="meta-wrapper">
        <tr>
            <td style="width: 58%; vertical-align: top; padding-right: 14px;">
                <div class="payable-title">{{ __('Payable To:') }}</div>
                <table class="payable-table">
                    <tr>
                        <td class="payable-lbl">{{ __('Name :') }}</td>
                        <td class="payable-line">{{ $pr->payable_to_name }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">{{ __('Matricule :') }}</td>
                        <td class="payable-line">{{ $pr->payable_to_matricule ?: '' }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">{{ __('Address :') }}</td>
                        <td class="payable-line">{{ $pr->payable_to_address ?: '' }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">{{ __('No Tel :') }}</td>
                        <td class="payable-line">{{ $pr->payable_to_phone ?: '' }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">{{ __('Mail :') }}</td>
                        <td class="payable-line">{{ $pr->payable_to_email ?: '' }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">{{ __('Invoice Date:') }}</td>
                        <td class="payable-line">{{ $pr->invoice_date?->format('d/m/Y') ?: '' }}</td>
                    </tr>
                    <tr>
                        <td class="payable-lbl">Amount in {{ $displayCurrency }}:</td>
                        <td style="padding-left: 4px; text-align: center;" class="amount-blue">{{ $totalFormatted }}</td>
                    </tr>
                </table>
                <div class="issuance-note">
                    {{ $pr->issuance_note ?: __('(if left blank, issuance is within 10 days of date received)') }}
                </div>
            </td>

            <td style="width: 42%; vertical-align: top;">
                <table class="accounting-table">
                    <tr>
                        <th colspan="2">{{ __('Accounting Use Only') }}</th>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Voucher #') }}</td>
                        <td class="acc-val">{{ $pr->voucher_number }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Debited Acct.') }}</td>
                        <td class="acc-val">{{ $pr->debited_account ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Credit Acct.:') }}</td>
                        <td class="acc-val">{{ $pr->credit_account ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Invoice #:') }}</td>
                        <td class="acc-val">{{ $pr->invoice_number ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Date:') }}</td>
                        <td class="acc-val">{{ $pr->request_date?->format('j-M-y') }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl">{{ __('Amount:') }}</td>
                        <td class="amount-blue">{{ $totalFormatted }}</td>
                    </tr>
                    <tr>
                        <td class="acc-lbl" style="border-bottom: none;">{{ __('Currency:') }}</td>
                        <td class="amount-blue" style="border-bottom: none;">{{ $displayCurrency }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- 3. TABLEAU DES LIGNES DE PAIEMENT -->
    <table class="items-table">
        <thead>
            <tr>
                <th rowspan="2" style="width: 39%;">{{ __('In Payment of') }}</th>
                <th rowspan="2" style="width: 9%;">{{ __('Charge Name') }}</th>
                <th rowspan="2" style="width: 9%;">{{ __('Donor') }}</th>
                <th colspan="3">{{ __('Charge Number') }}</th>
                <th rowspan="2" style="width: 11%;">{{ __('Amount') }}</th>
            </tr>
            <tr>
                <th style="width: 8%;">{{ __('Project') }}</th>
                <th style="width: 10%;">{{ __('Logfram') }}</th>
                <th style="width: 14%;">{{ __('Expenditure Type') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach($pr->items as $item)
                <tr>
                    <td>{{ $item->description }}</td>
                    <td class="text-center"><strong>{{ $item->charge_name ?: '' }}</strong></td>
                    <td class="text-center"><strong>{{ $item->donor_code ?: '' }}</strong></td>
                    <td class="text-center"><strong>{{ $item->project_code ?: '' }}</strong></td>
                    <td class="text-center"><strong>{{ $item->logfram_code ?: '' }}</strong></td>
                    <td class="text-center"><strong>{{ $item->expenditure_type ?: '' }}</strong></td>
                    <td class="text-right"><strong>{{ number_format((float) $item->amount, 2, ',', ' ') }}</strong></td>
                </tr>
            @endforeach

            @for($i = $pr->items->count(); $i < $rowCount; $i++)
                <tr>
                    <td>&nbsp;</td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                </tr>
            @endfor
        </tbody>
    </table>

    <!-- 4. NOTE ROUGE À GAUCHE & TOTAL ENCADRÉ À DROITE -->
    <table class="total-bar">
        <tr>
            <td class="support-note" style="width: 75%;">
                {{ __('Supporting documentation must be attached.') }}
            </td>
            <td class="total-lbl-box" style="width: 14%;">{{ __('Total') }}</td>
            <td class="total-val-box" style="width: 11%;">{{ $totalFormatted }}</td>
        </tr>
    </table>

    <!-- 5. SIGNATURES -->
    <div class="sig-wrapper">
        <table>
            <tr>
                <td style="width: 64%; vertical-align: top; padding-right: 18px;">
                    <table class="sig-block">
                        <tr>
                            <td class="sig-lbl">{{ __('Prepared by :') }}</td>
                            <td class="sig-line-val" colspan="3">{{ $pr->prepared_by_name }}</td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Position:') }}</td>
                            <td class="sig-pos-val" colspan="3">{{ $pr->prepared_by_position }}</td>
                        </tr>
                        <tr>
                            <td colspan="4" class="sig-spacer"></td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Signature') }}</td>
                            <td style="width: 34%; border-bottom: 1px solid #374151;"></td>
                            <td style="width: 12%; font-weight: bold; padding-left: 8px;">{{ __('Date:') }}</td>
                            <td style="border-bottom: 1px solid #374151;"></td>
                        </tr>
                    </table>
                </td>

                <td style="width: 36%; vertical-align: top;">
                    <table class="sig-block">
                        <tr>
                            <td class="sig-lbl">{{ __('Reviewed by :') }}</td>
                            <td class="sig-line-val" colspan="3">{{ $pr->reviewed_by_name }}</td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Position:') }}</td>
                            <td class="sig-pos-val" colspan="3">{{ $pr->reviewed_by_position }}</td>
                        </tr>
                        <tr>
                            <td colspan="4" class="sig-spacer"></td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Signature') }}</td>
                            <td style="width: 34%; border-bottom: 1px solid #374151;"></td>
                            <td style="width: 16%; font-weight: bold; padding-left: 6px;">{{ __('Date:') }}</td>
                            <td style="border-bottom: 1px solid #374151;"></td>
                        </tr>
                    </table>
                </td>
            </tr>

            <tr>
                <td colspan="2" style="height: 16px;"></td>
            </tr>

            <tr>
                <td style="width: 64%; vertical-align: top; padding-right: 18px;">
                    <table class="sig-block">
                        <tr>
                            <td class="sig-lbl">{{ __('Approved by :') }}</td>
                            <td class="sig-line-val" colspan="3">{{ $pr->approved_by_name }}</td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Position:') }}</td>
                            <td class="sig-pos-val" colspan="3">{{ $pr->approved_by_position }}</td>
                        </tr>
                        <tr>
                            <td colspan="4" class="sig-spacer"></td>
                        </tr>
                        <tr>
                            <td class="sig-lbl">{{ __('Signature') }}</td>
                            <td style="width: 34%; border-bottom: 1px solid #374151;"></td>
                            <td style="width: 12%; font-weight: bold; padding-left: 8px;">{{ __('Date:') }}</td>
                            <td style="border-bottom: 1px solid #374151;"></td>
                        </tr>
                    </table>
                </td>

                <td style="width: 36%; vertical-align: bottom; text-align: right;">
                    @if(!empty($qrDataUri))
                        <img src="{{ $qrDataUri }}" alt="QR" style="width: 42px; height: 42px; display: inline-block;">
                    @endif
                </td>
            </tr>
        </table>
    </div>

    <div class="footer-meta">
        <span>Réquisition : <strong>{{ $pr->requisition?->numero_requisition ?? '—' }}</strong></span>
        &nbsp;·&nbsp;
        <span>Statut : <strong>{{ $pr->is_locked ? __('VALIDÉ & VERROUILLÉ') : __('BROUILLON') }}</strong></span>
        @if($pr->validated_at)
            &nbsp;·&nbsp; <span>Enregistré le {{ $pr->validated_at->format('d/m/Y H:i') }}</span>
        @endif
        &nbsp;·&nbsp; <span>Réf. : {{ substr($pr->verification_hash, 0, 20) }}</span>
    </div>
</body>
</html>