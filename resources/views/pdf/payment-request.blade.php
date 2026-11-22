<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="UTF-8">
    <title>{{ __('Payment Request') }} {{ $pr->voucher_number }}</title>
    <style>
        @page { margin: 12mm 12mm; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 9.5px; color: #111827; margin: 0; }
        table { width: 100%; border-collapse: collapse; }
        .header-box { border: 1.5px solid #0B192C; margin-bottom: 10px; }
        .header-box td { padding: 6px 8px; vertical-align: middle; }
        .org-name { font-size: 11px; font-weight: bold; color: #0B192C; }
        .org-addr { font-size: 8px; color: #374151; line-height: 1.35; }
        .title-main { font-size: 15px; font-weight: bold; color: #04326D; text-align: center; letter-spacing: 0.5px; }
        .title-sub { font-size: 10px; font-weight: bold; text-align: center; margin-top: 2px; }
        .title-country { font-size: 9px; text-align: center; color: #4B5563; margin-top: 2px; }
        .caisse-pill { border: 1px solid #04326D; background: #EFF6FF; color: #04326D; font-weight: bold; text-align: center; padding: 4px; font-size: 9px; }

        .meta-grid { margin-bottom: 10px; }
        .meta-table { border: 1px solid #374151; }
        .meta-table th { background: #0B192C; color: #FFFFFF; text-align: left; padding: 4px 6px; font-size: 9px; text-transform: uppercase; }
        .meta-table td { border: 1px solid #D1D5DB; padding: 3.5px 6px; font-size: 9px; }
        .lbl { font-weight: bold; width: 32%; background: #F9FAFB; color: #1F2937; }
        .val { font-weight: normal; color: #111827; }
        .val-mono { font-family: DejaVu Sans Mono, monospace; font-weight: bold; color: #04326D; }

        .items-table th { background: #0B192C; color: #FFFFFF; border: 1px solid #1F2937; padding: 4px 5px; font-size: 8.5px; text-align: center; }
        .items-table td { border: 1px solid #9CA3AF; padding: 4px 5px; font-size: 8.8px; vertical-align: top; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .total-row td { background: #F3F4F6; font-weight: bold; border-top: 1.5px solid #0B192C; }

        .sig-table { margin-top: 16px; }
        .sig-box { border: 1px solid #9CA3AF; padding: 7px 9px; width: 48%; vertical-align: top; }
        .sig-line { margin-top: 26px; border-top: 1px dashed #6B7280; padding-top: 3px; font-size: 8.5px; color: #374151; }
        .footer-note { margin-top: 10px; font-size: 7.5px; color: #6B7280; border-top: 1px solid #E5E7EB; padding-top: 4px; }
    </style>
</head>
<body>
    @php
        $logoPath = public_path('assets/images/logo.png');
        $displayCurrency = $pr->currency === 'FC' ? 'CDF' : $pr->currency;
    @endphp

    <table class="header-box">
        <tr>
            <td style="width: 12%; text-align: center;">
                @if(file_exists($logoPath))
                    <img src="{{ $logoPath }}" alt="Logo" style="width: 52px; height: 52px;">
                @endif
            </td>
            <td style="width: 34%;">
                <div class="org-name">Bon Pasteur A.S.B.L</div>
                <div class="org-addr">
                    N° 04, Avenue Bon Pasteur contre Sendwe,<br>
                    Quartier Kanina, Commune Dilala,<br>
                    Ville de Kolwezi, Province du Lualaba/RDC<br>
                    Référence : Concession Domaine Mariale
                </div>
            </td>
            <td style="width: 34%;">
                <div class="title-main">PAYMENT REQUEST</div>
                <div class="title-sub">{{ $pr->voucher_type }}</div>
                <div class="title-country">D.R. Congo BP</div>
            </td>
            <td style="width: 20%; text-align: center;">
                <div class="caisse-pill">{{ $pr->caisse_label ?: 'Compte Principal' }}</div>
                <div style="margin-top: 4px;">
                    <img src="{{ $qrDataUri }}" alt="QR" style="width: 52px; height: 52px;">
                </div>
            </td>
        </tr>
    </table>

    <table class="meta-grid">
        <tr>
            <td style="width: 53%; vertical-align: top; padding-right: 6px;">
                <table class="meta-table">
                    <tr><th colspan="2">{{ __('Payable To :') }}</th></tr>
                    <tr>
                        <td class="lbl">{{ __('Name :') }}</td>
                        <td class="val"><strong>{{ $pr->payable_to_name }}</strong></td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Matricule :') }}</td>
                        <td class="val-mono">{{ $pr->payable_to_matricule ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Address :') }}</td>
                        <td class="val">{{ $pr->payable_to_address ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('No Tel :') }}</td>
                        <td class="val-mono">{{ $pr->payable_to_phone ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Mail :') }}</td>
                        <td class="val">{{ $pr->payable_to_email ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Invoice Date :') }}</td>
                        <td class="val">{{ $pr->invoice_date?->format('d/m/Y') ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">Amount in {{ $displayCurrency }} :</td>
                        <td class="val-mono">{{ number_format($pr->total_amount, 2, ',', ' ') }}</td>
                    </tr>
                    <tr>
                        <td colspan="2" style="font-size: 7.8px; font-style: italic; color: #4B5563;">
                            {{ $pr->issuance_note ?: __('(if left blank, issuance is within 10 days of date received)') }}
                        </td>
                    </tr>
                </table>
            </td>

            <td style="width: 47%; vertical-align: top; padding-left: 6px;">
                <table class="meta-table">
                    <tr><th colspan="2">{{ __('Accounting Use Only') }}</th></tr>
                    <tr>
                        <td class="lbl">{{ __('Voucher # :') }}</td>
                        <td class="val-mono">{{ $pr->voucher_number }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Requisition # :') }}</td>
                        <td class="val-mono">{{ $pr->requisition?->numero_requisition ?? '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Debited Acct. :') }}</td>
                        <td class="val-mono">{{ $pr->debited_account ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Credit Acct. :') }}</td>
                        <td class="val-mono">{{ $pr->credit_account ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Invoice # :') }}</td>
                        <td class="val">{{ $pr->invoice_number ?: '—' }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Date :') }}</td>
                        <td class="val">{{ $pr->request_date?->format('d-M-y') }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Amount :') }}</td>
                        <td class="val-mono">{{ number_format($pr->total_amount, 2, ',', ' ') }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">{{ __('Currency :') }}</td>
                        <td class="val"><strong>{{ $displayCurrency }}</strong></td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th rowspan="2" style="width: 30%;">{{ __('In Payment of') }}</th>
                <th rowspan="2" style="width: 11%;">{{ __('Charge Name') }}</th>
                <th rowspan="2" style="width: 10%;">{{ __('Donor') }}</th>
                <th colspan="3">{{ __('Charge Number') }}</th>
                <th rowspan="2" style="width: 13%;">{{ __('Amount') }} ({{ $displayCurrency }})</th>
            </tr>
            <tr>
                <th style="width: 10%;">{{ __('Project') }}</th>
                <th style="width: 11%;">{{ __('Logfram') }}</th>
                <th style="width: 15%;">{{ __('Expenditure Type') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach($pr->items as $item)
                <tr>
                    <td>{{ $item->description }}</td>
                    <td class="text-center">{{ $item->charge_name ?: '—' }}</td>
                    <td class="text-center">{{ $item->donor_code ?: '—' }}</td>
                    <td class="text-center">{{ $item->project_code ?: '—' }}</td>
                    <td class="text-center" style="font-family: DejaVu Sans Mono, monospace;">{{ $item->logfram_code ?: '—' }}</td>
                    <td class="text-center">{{ $item->expenditure_type ?: '—' }}</td>
                    <td class="text-right" style="font-family: DejaVu Sans Mono, monospace; font-weight: bold;">
                        {{ number_format($item->amount, 2, ',', ' ') }}
                    </td>
                </tr>
            @endforeach

            @for($i = $pr->items->count(); $i < 8; $i++)
                <tr>
                    <td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td>
                </tr>
            @endfor

            <tr class="total-row">
                <td colspan="5" style="font-style: italic; font-weight: normal; color: #374151;">
                    {{ __('Supporting documentation must be attached.') }}
                </td>
                <td class="text-right">{{ __('Total') }}</td>
                <td class="text-right" style="font-family: DejaVu Sans Mono, monospace; font-size: 10px; color: #04326D;">
                    {{ number_format($pr->total_amount, 2, ',', ' ') }} {{ $displayCurrency }}
                </td>
            </tr>
        </tbody>
    </table>

    <table class="sig-table">
        <tr>
            <td class="sig-box">
                <div><strong>{{ __('Prepared by :') }}</strong> {{ $pr->prepared_by_name }}</div>
                <div style="margin-top: 2px;"><strong>{{ __('Position :') }}</strong> {{ $pr->prepared_by_position }}</div>
                <div class="sig-line">
                    {{ __('Signature :') }} ________________________ &nbsp;&nbsp; {{ __('Date :') }} ____________
                </div>
            </td>
            <td style="width: 4%;"></td>
            <td class="sig-box">
                <div><strong>{{ __('Reviewed by :') }}</strong> {{ $pr->reviewed_by_name }}</div>
                <div style="margin-top: 2px;"><strong>{{ __('Position :') }}</strong> {{ $pr->reviewed_by_position }}</div>
                <div class="sig-line">
                    {{ __('Signature :') }} ________________________ &nbsp;&nbsp; {{ __('Date :') }} ____________
                </div>
            </td>
        </tr>
        <tr><td colspan="3" style="height: 8px;"></td></tr>
        <tr>
            <td class="sig-box">
                <div><strong>{{ __('Approved by :') }}</strong> {{ $pr->approved_by_name }}</div>
                <div style="margin-top: 2px;"><strong>{{ __('Position :') }}</strong> {{ $pr->approved_by_position }}</div>
                <div class="sig-line">
                    {{ __('Signature :') }} ________________________ &nbsp;&nbsp; {{ __('Date :') }} ____________
                </div>
            </td>
            <td colspan="2" style="vertical-align: bottom; text-align: right; font-size: 8px; color: #4B5563;">
                {{ __('System status:') }} <strong>{{ $pr->is_locked ? __('VALIDATED & LOCKED') : __('DRAFT') }}</strong><br>
                @if($pr->validated_at)
                    {{ __('Recorded on') }} {{ $pr->validated_at->format('d/m/Y H:i') }}
                @endif
            </td>
        </tr>
    </table>

    <div class="footer-note">
        Document généré électroniquement depuis le système de gestion Bon Pasteur Kolwezi ASBL — Réf. interne : {{ $pr->verification_hash }}
    </div>
</body>
</html>