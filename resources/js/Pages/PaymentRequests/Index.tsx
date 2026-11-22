import { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    Search,
    Eye,
    Download,
    FileCheck2,
    Clock,
    CheckCircle2,
    AlertTriangle,
    Lock,
    Pencil,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface PaymentRequestRow {
    id: string;
    requisition_id: string;
    requisition_numero: string;
    nature: 'Achat' | 'Service';
    project_name: string;
    voucher_number: string;
    voucher_type: string;
    caisse_label?: string | null;
    payee_type: 'supplier' | 'staff';
    payable_to_name: string;
    payable_to_matricule?: string | null;
    currency: string;
    total_amount: number;
    request_date?: string | null;
    status: 'draft' | 'validated';
    is_locked: boolean;
    is_overdue: boolean;
    draft_deadline_at?: string | null;
    validated_at?: string | null;
    creator_name: string;
}

interface Props extends PageProps {
    paymentRequests?: PaymentRequestRow[];
}

export default function PaymentRequestsIndex({ paymentRequests = [] }: Props) {
    const { __ } = useTranslation();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'validated'>('all');
    const [natureFilter, setNatureFilter] = useState<'all' | 'Achat' | 'Service'>('all');
    const [currencyFilter, setCurrencyFilter] = useState('all');

    const filtered = useMemo(() => {
        const q = search.toLowerCase().trim();
        return paymentRequests.filter((pr) => {
            if (statusFilter !== 'all' && pr.status !== statusFilter) return false;
            if (natureFilter !== 'all' && pr.nature !== natureFilter) return false;
            if (currencyFilter !== 'all' && pr.currency !== currencyFilter) return false;
            if (!q) return true;
            return (
                pr.voucher_number.toLowerCase().includes(q) ||
                pr.requisition_numero.toLowerCase().includes(q) ||
                pr.payable_to_name.toLowerCase().includes(q) ||
                pr.project_name.toLowerCase().includes(q) ||
                (pr.payable_to_matricule?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [paymentRequests, search, statusFilter, natureFilter, currencyFilter]);

    const stats = useMemo(() => ({
        total: paymentRequests.length,
        validated: paymentRequests.filter((p) => p.status === 'validated').length,
        draft: paymentRequests.filter((p) => p.status === 'draft').length,
        overdue: paymentRequests.filter((p) => p.is_overdue).length,
    }), [paymentRequests]);

    return (
        <AppLayout>
            <Head title={__('Suivi des Payment Requests')} />

            <div className="space-y-6">
                <header className="border-b border-[#E2E8F0] pb-4">
                    <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-[#04326D]" />
                        <span>{__('Trésorerie & Paiements')}{' '}</span>
                        <span className="mx-1">/</span>
                        <span className="text-[#04326D]">{__('Tracking Payment Requests')}{' '}</span>
                    </nav>
                    <h1 className="text-xl font-bold text-[#0B192C]">
                        {__('Suivi Global des Payment Requests')}{' '}</h1>
                    <p className="text-xs text-gray-500 mt-1">
                        {__('Traçabilité complète des demandes de paiement validées (enregistrées à vie) et des brouillons en cours.')}{' '}</p>
                </header>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm">
                        <span className="text-[10px] font-bold uppercase text-gray-500">{__('Total Payment Requests')}{' '}</span>
                        <p className="text-2xl font-black text-[#0B192C] mt-1">{stats.total}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-emerald-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {__('Validés & Verrouillés')}{' '}</span>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{stats.validated}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#F58F20]">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#F58F20]" /> {__('Brouillons')}{' '}</span>
                        <p className="text-2xl font-black text-[#F58F20] mt-1">{stats.draft}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-red-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> {__('Délai Brouillon Dépassé')}{' '}</span>
                        <p className="text-2xl font-black text-red-700 mt-1">{stats.overdue}</p>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder={__('Rechercher Voucher #, Réq #, bénéficiaire, projet...')}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                                />
                            </div>
                            <select
                                value={natureFilter}
                                onChange={(e) => setNatureFilter(e.target.value as 'all'| "Achat" | "Service")}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">{__('Achat & Service')}{' '}</option>
                                <option value="Achat">{__('Achat')}{' '}</option>
                                <option value="Service">{__('Service')}{' '}</option>
                            </select>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | "draft" | "validated")}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">{__('Tous statuts')}{' '}</option>
                                <option value="validated">{__('Validés (Verrouillés)')}{' '}</option>
                                <option value="draft">{__('Brouillons')}{' '}</option>
                            </select>
                            <select
                                value={currencyFilter}
                                onChange={(e) => setCurrencyFilter(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">{__('Toutes devises')}{' '}</option>
                                <option value="USD">USD</option>
                                <option value="CDF">CDF</option>
                                <option value="EUR">EUR</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                            {filtered.length} {__('résultat(s)')}{' '}</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">{__('Voucher # / Réq #')}{' '}</th>
                                    <th className="px-4 py-3">{__('Projet / Nature')}{' '}</th>
                                    <th className="px-4 py-3">{__('Payable To')}{' '}</th>
                                    <th className="px-4 py-3">{__('Caisse / Type')}{' '}</th>
                                    <th className="px-4 py-3 text-right">{__('Montant')}{' '}</th>
                                    <th className="px-4 py-3 text-center">{__('Statut')}{' '}</th>
                                    <th className="px-4 py-3 text-right">{__('Actions')}{' '}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400 italic">
                                            {__('Aucun Payment Request trouvé.')}{' '}</td>
                                    </tr>
                                ) : (
                                    filtered.map((pr) => (
                                        <tr key={pr.id} className={`hover:bg-[#F9F9FF] ${pr.is_overdue ? "bg-red-50/50" : ''}`}>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <p className="font-mono font-bold text-[#04326D]">{pr.voucher_number}</p>
                                                <p className="text-[10px] font-mono text-gray-500">{__('Réq :')}{' '}{pr.requisition_numero}</p>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-bold text-[#0B192C]">{pr.project_name}</p>
                                                <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                                    pr.nature === 'Achat' ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800"
                                                }`}>
                                                    {pr.nature}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-bold text-[#0B192C]">{pr.payable_to_name}</p>
                                                <p className="text-[10px] text-gray-500">
                                                    {pr.payee_type === 'staff' ? `Avance Staff (${pr.payable_to_matricule || '—'})` : __('Fournisseur')}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-[11px]">
                                                <p className="font-semibold">{pr.caisse_label || '—'}</p>
                                                <p className="text-gray-500">{pr.voucher_type}</p>
                                            </td>
                                            <td className="px-4 py-3.5 text-right font-mono font-bold text-[#0B192C] whitespace-nowrap">
                                                {pr.total_amount.toLocaleString(__('fr-FR'), { minimumFractionDigits: 2 })} {pr.currency}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                {pr.is_locked ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded text-[10px] font-bold">
                                                        <Lock className="w-3 h-3" /> {__('Validé')}{' '}</span>
                                                ) : (
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                        pr.is_overdue
                                                            ? "bg-red-100 text-red-800 border-red-300"
                                                            : "bg-amber-50 text-amber-800 border-amber-200"
                                                    }`}>
                                                        <Clock className="w-3 h-3" /> {pr.is_overdue ? __('Brouillon en retard') : __('Brouillon')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                                                {!pr.is_locked && (
                                                    <Link
                                                        href={route("payment-requests.create-from-requisition", pr.requisition_id)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F58F20] text-white rounded text-[11px] font-bold hover:bg-[#d97c18]"
                                                        title="Compléter le brouillon"
                                                    >
                                                        <Pencil className="w-3 h-3" /> {__('Compléter')}{' '}</Link>
                                                )}
                                                <Link
                                                    href={route("payment-requests.show", pr.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-[#04326D] border border-blue-200 rounded text-[11px] font-bold hover:bg-blue-100"
                                                >
                                                    <Eye className="w-3 h-3" /> {__('Voir / Imprimer')}{' '}</Link>
                                                <a
                                                    href={route("payment-requests.pdf", pr.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#04326D] text-white rounded text-[11px] font-bold hover:bg-[#06428f]"
                                                >
                                                    <Download className="w-3 h-3" /> PDF
                                                </a>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}