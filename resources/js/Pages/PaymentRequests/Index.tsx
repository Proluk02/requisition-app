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
    X,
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
            <Head title={__('Suivi Payment Requests')} />

            <div className="space-y-5">
                <header className="bg-white border border-slate-200 rounded-lg px-5 py-4 shadow-sm">
                    <nav className="text-[11px] font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-[#04326D]" />
                        <span>Trésorerie &amp; Paiements</span>
                        <span>/</span>
                        <span className="text-slate-600">{__('Suivi Payment Requests')}</span>
                    </nav>
                    <h1 className="text-base font-semibold text-slate-900">
                        {__('Suivi Payment Requests')}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Traçabilité complète des demandes de paiement validées et des brouillons en cours.
                    </p>
                </header>

                {/* KPIs sobres */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                        <span className="text-[11px] font-medium text-slate-500 block">Total Payment Requests</span>
                        <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm border-l-4 border-l-emerald-500">
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Validés &amp; Verrouillés
                        </span>
                        <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{stats.validated}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm border-l-4 border-l-amber-500">
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-600" /> {__('Brouillons')}
                        </span>
                        <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">{stats.draft}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm border-l-4 border-l-red-500">
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Délai dépassé
                        </span>
                        <p className="text-xl font-semibold text-red-700 mt-1 tabular-nums">{stats.overdue}</p>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-64">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Rechercher Voucher #, Réq #, bénéficiaire..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full h-8 pl-8 pr-6 border border-slate-300 rounded-md text-xs bg-white focus:outline-none focus:border-[#04326D]"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                            <select
                                value={natureFilter}
                                onChange={(e) => setNatureFilter(e.target.value as 'all' | 'Achat' | 'Service')}
                                className="h-8 border border-slate-300 rounded-md px-2.5 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#04326D]"
                            >
                                <option value="all">{__('Toutes natures')}</option>
                                <option value="Achat">Achat</option>
                                <option value="Service">Service</option>
                            </select>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'validated')}
                                className="h-8 border border-slate-300 rounded-md px-2.5 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#04326D]"
                            >
                                <option value="all">{__('Tous statuts')}</option>
                                <option value="validated">Validés (Verrouillés)</option>
                                <option value="draft">{__('Brouillon')}</option>
                            </select>
                            <select
                                value={currencyFilter}
                                onChange={(e) => setCurrencyFilter(e.target.value)}
                                className="h-8 border border-slate-300 rounded-md px-2.5 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#04326D]"
                            >
                                <option value="all">{__('Toutes devises')}</option>
                                <option value="USD">USD</option>
                                <option value="CDF">CDF</option>
                                <option value="EUR">EUR</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-mono font-medium text-slate-500">
                            {filtered.length} résultat(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-slate-600 uppercase text-[10.5px] font-semibold tracking-wider border-b border-slate-200">
                                    <th className="px-4 py-2.5">Voucher # / Réq #</th>
                                    <th className="px-4 py-2.5">{__('Projet')} / {__('Nature')}</th>
                                    <th className="px-4 py-2.5">Payable To</th>
                                    <th className="px-4 py-2.5">Caisse / Type</th>
                                    <th className="px-4 py-2.5 text-right">{__('Montant')}</th>
                                    <th className="px-4 py-2.5 text-center">{__('Statut')}</th>
                                    <th className="px-4 py-2.5 text-right">{__('Actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400 italic">
                                            Aucun Payment Request trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((pr) => (
                                        <tr key={pr.id} className={`hover:bg-slate-50/70 transition-colors ${pr.is_overdue ? 'bg-red-50/40' : ''}`}>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <p className="font-mono font-semibold text-[#04326D]">{pr.voucher_number}</p>
                                                <p className="text-[10.5px] font-mono text-slate-400">Réq : {pr.requisition_numero}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900">{pr.project_name}</p>
                                                <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-medium ${
                                                    pr.nature === 'Achat' ? 'bg-blue-50 text-[#04326D]' : 'bg-amber-50 text-amber-800'
                                                }`}>
                                                    {pr.nature}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900">{pr.payable_to_name}</p>
                                                <p className="text-[10.5px] text-slate-500">
                                                    {pr.payee_type === 'staff' ? `Avance Staff (${pr.payable_to_matricule || '—'})` : 'Fournisseur'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-[11px]">
                                                <p className="font-medium text-slate-800">{pr.caisse_label || '—'}</p>
                                                <p className="text-slate-500">{pr.voucher_type}</p>
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                {pr.total_amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {pr.currency}
                                            </td>
                                            <td className="px-4 py-3 text-center whitespace-nowrap">
                                                {pr.is_locked ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10.5px] font-medium">
                                                        <Lock className="w-3 h-3" /> {__('Validé')}
                                                    </span>
                                                ) : (
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                                        pr.is_overdue
                                                            ? 'bg-red-50 text-red-700 border-red-200'
                                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                                    }`}>
                                                        <Clock className="w-3 h-3" /> {pr.is_overdue ? 'En retard' : __('Brouillon')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {!pr.is_locked && (
                                                        <Link
                                                            href={route('payment-requests.create-from-requisition', pr.requisition_id)}
                                                            className="inline-flex items-center gap-1 h-7 px-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-[11px] font-medium transition-colors"
                                                        >
                                                            <Pencil className="w-3 h-3" /> Compléter
                                                        </Link>
                                                    )}
                                                    <Link
                                                        href={route('payment-requests.show', pr.id)}
                                                        className="inline-flex items-center gap-1 h-7 px-2.5 bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 rounded text-[11px] font-medium transition-colors"
                                                    >
                                                        <Eye className="w-3 h-3" /> Voir
                                                    </Link>
                                                    <a
                                                        href={route('payment-requests.pdf', pr.id)}
                                                        className="inline-flex items-center gap-1 h-7 px-2.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-[11px] font-medium transition-colors"
                                                    >
                                                        <Download className="w-3 h-3" /> PDF
                                                    </a>
                                                </div>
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