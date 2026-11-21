interface PrintItem {
    id?: string;
    description: string;
    charge_name?: string | null;
    donor_code?: string | null;
    project_code?: string | null;
    logfram_code?: string | null;
    expenditure_type?: string | null;
    amount: number;
}

export interface PrintablePaymentRequest {
    voucher_number: string;
    voucher_type: string;
    caisse_label?: string | null;
    requisition_numero: string;
    payable_to_name: string;
    payable_to_matricule?: string | null;
    payable_to_address?: string | null;
    payable_to_phone?: string | null;
    payable_to_email?: string | null;
    invoice_number?: string | null;
    invoice_date?: string | null;
    request_date?: string | null;
    debited_account?: string | null;
    credit_account?: string | null;
    currency: string;
    total_amount: number;
    issuance_note?: string | null;
    is_locked: boolean;
    validated_at?: string | null;
    prepared_by_name?: string | null;
    prepared_by_position?: string | null;
    reviewed_by_name?: string | null;
    reviewed_by_position?: string | null;
    approved_by_name?: string | null;
    approved_by_position?: string | null;
    verification_hash?: string;
    items: PrintItem[];
}

export default function PaymentRequestPrintSheet({ pr }: { pr: PrintablePaymentRequest }) {
    const emptyRowsCount = Math.max(0, 8 - pr.items.length);

    return (
        <div
            id="bon-pasteur-pr-sheet"
            className="bg-white text-[#111827] p-6 max-w-[210mm] mx-auto text-[11px] leading-snug font-sans"
        >
            {/* En-tête Institutionnel */}
            <table className="w-full border-collapse border-2 border-[#0B192C] mb-3">
                <tbody>
                    <tr>
                        <td className="w-16 p-2 text-center align-middle border-r border-gray-300">
                            <img
                                src="/assets/images/logo.png"
                                alt="Logo Bon Pasteur"
                                className="w-12 h-12 object-contain mx-auto"
                            />
                        </td>
                        <td className="w-[36%] p-2 align-middle border-r border-gray-300">
                            <div className="font-bold text-xs text-[#0B192C]">Bon Pasteur A.S.B.L</div>
                            <div className="text-[9.5px] text-gray-700 leading-tight mt-0.5">
                                N° 04, Avenue Bon Pasteur contre Sendwe,<br />
                                Quartier Kanina, Commune Dilala,<br />
                                Ville de Kolwezi, Province du Lualaba/RDC<br />
                                Référence : Concession Domaine Mariale
                            </div>
                        </td>
                        <td className="w-[34%] p-2 text-center align-middle border-r border-gray-300">
                            <div className="text-base font-black text-[#04326D] tracking-wide">
                                PAYMENT REQUEST
                            </div>
                            <div className="text-[11px] font-bold text-[#0B192C] mt-0.5">
                                {pr.voucher_type}
                            </div>
                            <div className="text-[10px] text-gray-600 mt-0.5">D.R. Congo BP</div>
                        </td>
                        <td className="p-2 text-center align-middle">
                            <div className="border border-[#04326D] bg-blue-50 text-[#04326D] font-bold px-2 py-1 text-[10px]">
                                {pr.caisse_label || 'Compte Principal'}
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* Blocs Payable To & Accounting Use Only */}
            <div className="grid grid-cols-12 gap-3 mb-3">
                <div className="col-span-7">
                    <table className="w-full border-collapse border border-gray-400 text-[10px]">
                        <thead>
                            <tr>
                                <th colSpan={2} className="bg-[#0B192C] text-white text-left px-2 py-1 uppercase text-[9.5px]">
                                    Payable To :
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1 w-1/3">Name :</td>
                                <td className="border border-gray-300 px-2 py-1 font-bold">{pr.payable_to_name}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Matricule :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono">{pr.payable_to_matricule || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Address :</td>
                                <td className="border border-gray-300 px-2 py-1">{pr.payable_to_address || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">No Tel :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono">{pr.payable_to_phone || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Mail :</td>
                                <td className="border border-gray-300 px-2 py-1">{pr.payable_to_email || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Invoice Date :</td>
                                <td className="border border-gray-300 px-2 py-1">{pr.invoice_date || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Amount in {pr.currency} :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono font-bold text-[#04326D]">
                                    {pr.total_amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                </td>
                            </tr>
                            <tr>
                                <td colSpan={2} className="border border-gray-300 px-2 py-1 text-[9px] italic text-gray-600">
                                    {pr.issuance_note || '(if left blank, issuance is within 10 days of date received)'}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div className="col-span-5">
                    <table className="w-full border-collapse border border-gray-400 text-[10px]">
                        <thead>
                            <tr>
                                <th colSpan={2} className="bg-[#0B192C] text-white text-left px-2 py-1 uppercase text-[9.5px]">
                                    Accounting Use Only
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1 w-2/5">Voucher # :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono font-bold text-[#04326D]">{pr.voucher_number}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Requisition # :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono">{pr.requisition_numero}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Debited Acct. :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono font-bold">{pr.debited_account || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Credit Acct. :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono">{pr.credit_account || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Invoice # :</td>
                                <td className="border border-gray-300 px-2 py-1">{pr.invoice_number || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Date :</td>
                                <td className="border border-gray-300 px-2 py-1">{pr.request_date || '—'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Amount :</td>
                                <td className="border border-gray-300 px-2 py-1 font-mono font-bold text-[#04326D]">
                                    {pr.total_amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-gray-300 bg-gray-50 font-bold px-2 py-1">Currency :</td>
                                <td className="border border-gray-300 px-2 py-1 font-bold">{pr.currency}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Tableau des lignes */}
            <table className="w-full border-collapse border border-gray-500 text-[10px] mb-4">
                <thead>
                    <tr className="bg-[#0B192C] text-white">
                        <th rowSpan={2} className="border border-gray-600 px-2 py-1 text-left w-[30%]">In Payment of</th>
                        <th rowSpan={2} className="border border-gray-600 px-2 py-1 text-center w-[11%]">Charge Name</th>
                        <th rowSpan={2} className="border border-gray-600 px-2 py-1 text-center w-[10%]">Donor</th>
                        <th colSpan={3} className="border border-gray-600 px-2 py-1 text-center">Charge Number</th>
                        <th rowSpan={2} className="border border-gray-600 px-2 py-1 text-right w-[13%]">Amount ({pr.currency})</th>
                    </tr>
                    <tr className="bg-[#0B192C] text-white">
                        <th className="border border-gray-600 px-2 py-0.5 text-center w-[10%]">Project</th>
                        <th className="border border-gray-600 px-2 py-0.5 text-center w-[11%]">Logfram</th>
                        <th className="border border-gray-600 px-2 py-0.5 text-center w-[15%]">Expenditure Type</th>
                    </tr>
                </thead>
                <tbody>
                    {pr.items.map((item, idx) => (
                        <tr key={idx}>
                            <td className="border border-gray-400 px-2 py-1">{item.description}</td>
                            <td className="border border-gray-400 px-2 py-1 text-center">{item.charge_name || '—'}</td>
                            <td className="border border-gray-400 px-2 py-1 text-center">{item.donor_code || '—'}</td>
                            <td className="border border-gray-400 px-2 py-1 text-center">{item.project_code || '—'}</td>
                            <td className="border border-gray-400 px-2 py-1 text-center font-mono">{item.logfram_code || '—'}</td>
                            <td className="border border-gray-400 px-2 py-1 text-center">{item.expenditure_type || '—'}</td>
                            <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold">
                                {item.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                            </td>
                        </tr>
                    ))}
                    {Array.from({ length: emptyRowsCount }).map((_, idx) => (
                        <tr key={`empty-${idx}`}>
                            <td className="border border-gray-400 px-2 py-2">&nbsp;</td>
                            <td className="border border-gray-400" />
                            <td className="border border-gray-400" />
                            <td className="border border-gray-400" />
                            <td className="border border-gray-400" />
                            <td className="border border-gray-400" />
                            <td className="border border-gray-400" />
                        </tr>
                    ))}
                    <tr className="bg-gray-100 font-bold border-t-2 border-[#0B192C]">
                        <td colSpan={5} className="border border-gray-400 px-2 py-1.5 italic font-normal text-gray-700">
                            Supporting documentation must be attached.
                        </td>
                        <td className="border border-gray-400 px-2 py-1.5 text-right">Total</td>
                        <td className="border border-gray-400 px-2 py-1.5 text-right font-mono text-[#04326D]">
                            {pr.total_amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {pr.currency}
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* 3 Signataires Physiques */}
            <div className="grid grid-cols-2 gap-4 text-[10px]">
                <div className="border border-gray-400 p-2.5">
                    <p><strong>Prepared by :</strong> {pr.prepared_by_name}</p>
                    <p className="mt-0.5"><strong>Position :</strong> {pr.prepared_by_position}</p>
                    <div className="mt-7 border-t border-dashed border-gray-500 pt-1 flex justify-between text-[9px] text-gray-600">
                        <span>Signature :</span>
                        <span>Date : ____________</span>
                    </div>
                </div>
                <div className="border border-gray-400 p-2.5">
                    <p><strong>Reviewed by :</strong> {pr.reviewed_by_name}</p>
                    <p className="mt-0.5"><strong>Position :</strong> {pr.reviewed_by_position}</p>
                    <div className="mt-7 border-t border-dashed border-gray-500 pt-1 flex justify-between text-[9px] text-gray-600">
                        <span>Signature :</span>
                        <span>Date : ____________</span>
                    </div>
                </div>
                <div className="border border-gray-400 p-2.5">
                    <p><strong>Approved by :</strong> {pr.approved_by_name}</p>
                    <p className="mt-0.5"><strong>Position :</strong> {pr.approved_by_position}</p>
                    <div className="mt-7 border-t border-dashed border-gray-500 pt-1 flex justify-between text-[9px] text-gray-600">
                        <span>Signature :</span>
                        <span>Date : ____________</span>
                    </div>
                </div>
                <div className="flex flex-col justify-end items-end text-[9px] text-gray-600 p-1">
                    <p>Statut : <strong className="text-[#0B192C]">{pr.is_locked ? 'VALIDÉ & VERROUILLÉ' : 'BROUILLON'}</strong></p>
                    {pr.validated_at && <p>Enregistré le : {pr.validated_at}</p>}
                    {pr.verification_hash && <p className="font-mono text-[8px] mt-1">Réf : {pr.verification_hash.slice(0, 24)}...</p>}
                </div>
            </div>
        </div>
    );
}