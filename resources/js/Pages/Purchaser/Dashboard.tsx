import { useState, useMemo } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { ShoppingCart, Search, FileCheck2, Clock, CheckCircle2, Plus, Eye, Pencil, Download, Info } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface PurchaserRequisition {
    id: string;
    numero: string;
    target_month?: string | null;
    projet: string;
    project_id: string;
    initiateurNom: string;
    caisse: string;
    devise: string;
    montantTotal: number;
    observation?: string | null;
    is_urgent: boolean;
    statusCode: string;
    statusLabel: string;
    dateSoumission: string;
    lignesCount: number;
    payment_request_id?: string | null;
    payment_request_voucher?: string | null;
    payment_request_locked?: boolean;
    can_manage_pr?: boolean;
}

interface Props extends PageProps {
    requisitions?: PurchaserRequisition[];
    canManagePr?: boolean;
    servicePendingInfo?: { numero: string; projet: string }[];
}

export default function PurchaserDashboard({
    requisitions = [],
    canManagePr = true,
    servicePendingInfo = [],
}: Props) {
    const { __ } = useTranslation();
    const { auth } = usePage<PageProps>().props;
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const filtered = useMemo(() => {
        const q = search.toLowerCase().trim();
        return requisitions.filter((r) => {
            if (statusFilter !== 'all' && r.statusCode !== statusFilter) return false;
            if (!q) return true;
            return (
                r.numero.toLowerCase().includes(q) ||
                r.projet.toLowerCase().includes(q) ||
                r.initiateurNom.toLowerCase().includes(q) ||
                (r.payment_request_voucher?.toLowerCase().includes(q) ?? false) ||
                (r.observation?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [requisitions, search, statusFilter]);

    const readyCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'ready_for_payment_request').length, [requisitions]);
    const draftCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'pr_draft').length, [requisitions]);
    const completedCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'completed').length, [requisitions]);

    return (
        <AppLayout>
            <Head title={__('Responsable des Achats — Payment Requests')} />

            <div className="space-y-6">
                <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <ShoppingCart className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>{__('Approvisionnement & Achats')}</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">{__('Payment Requests (Achats)')}</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            {__("Réquisitions d'Achat Approuvées — Payment Requests")}
                        </h1>
                        <p className="text-xs text-gray-500 mt-1">
                            {__('Responsable des achats :')} <strong className="text-[#0B192C]">{auth.user.name}</strong> {__("• Établissez les Payment Requests pour les demandes d'achat validées par la Direction.")}
                        </p>
                    </div>

                    <Link
                        href={route('payment-requests.index')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow transition"
                    >
                        <FileCheck2 className="w-4 h-4" />
                        <span>{__('Suivi Payment Requests')}</span>
                    </Link>
                </header>

                {!canManagePr && (
                    <div className="p-3.5 bg-amber-50 border border-amber-300 rounded text-xs text-amber-900 flex items-center gap-2">
                        <Info className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>
                            Votre compte est actuellement en lecture seule (pouvoir délégué ou adjoint sans délégation active). Vous ne pouvez pas créer ou verrouiller de Payment Request tant que la délégation n’est pas active.
                        </span>
                    </div>
                )}

                {servicePendingInfo.length > 0 && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-900 flex items-start gap-2">
                        <Info className="w-4 h-4 text-[#04326D] shrink-0 mt-0.5" />
                        <span>
                            <strong>Information :</strong> {servicePendingInfo.length} réquisition(s) approuvée(s) de type <strong>Service</strong> ({servicePendingInfo.map((s) => `${s.numero} - ${s.projet}`).join(', ')}) sont gérées directement par leur <strong>Manager de Projet</strong> pour l’établissement du Payment Request. Cet écran affiche uniquement les dossiers <strong>Achat</strong>.
                        </span>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#F58F20]">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#F58F20]" /> {__('PR à créer')}
                        </span>
                        <p className="text-2xl font-black text-[#F58F20] mt-2">{readyCount}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#04326D]">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <FileCheck2 className="w-3.5 h-3.5 text-[#04326D]" /> {__('PR en brouillon')}
                        </span>
                        <p className="text-2xl font-black text-[#04326D] mt-2">{draftCount}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-emerald-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {__('PR validés (définitifs)')}
                        </span>
                        <p className="text-2xl font-black text-emerald-700 mt-2">{completedCount}</p>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="relative w-72">
                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder={__('Rechercher N°, Voucher #, projet, initiateur...')}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                        >
                            <option value="all">{__('Tous les statuts')}</option>
                            <option value="ready_for_payment_request">{__('Prêtes pour PR')}</option>
                            <option value="pr_draft">{__('PR en brouillon')}</option>
                            <option value="completed">{__('PR validé')}</option>
                        </select>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">{__('Numéro')}</th>
                                    <th className="px-4 py-3">{__('Projet / Caisse')}</th>
                                    <th className="px-4 py-3">{__('Initiateur')}</th>
                                    <th className="px-4 py-3">{__('Mois / Voucher #')}</th>
                                    <th className="px-4 py-3 text-right">{__('Montant')}</th>
                                    <th className="px-4 py-3 text-center">{__('Statut PR')}</th>
                                    <th className="px-4 py-3 text-right">{__('Action')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400 italic">
                                            {__("Aucune réquisition d'achat approuvée pour le moment.")}
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((req) => {
                                        const canAct = req.can_manage_pr ?? canManagePr;

                                        return (
                                            <tr key={req.id} className="hover:bg-[#F9F9FF]">
                                                <td className="px-4 py-3.5 font-mono font-bold text-[#04326D]">
                                                    {req.numero}
                                                    {req.is_urgent && (
                                                        <span className="ml-2 bg-red-100 text-red-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">{__('URGENT')}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-bold text-[#0B192C]">{req.projet}</p>
                                                    <p className="text-[10px] text-gray-500">{req.caisse}</p>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold">{req.initiateurNom}</td>
                                                <td className="px-4 py-3.5 font-mono text-gray-600">
                                                    <p>{req.target_month || '—'}</p>
                                                    {req.payment_request_voucher && (
                                                        <span className="text-[10px] font-bold text-[#04326D]">{req.payment_request_voucher}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-mono font-bold">
                                                    {req.montantTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {req.devise}
                                                </td>
                                                <td className="px-4 py-3.5 text-center">
                                                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                                        req.statusCode === 'completed'
                                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                                    }`}>
                                                        {req.statusLabel}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                    {req.statusCode === 'ready_for_payment_request' && canAct && (
                                                        <Link
                                                            href={route('payment-requests.create-from-requisition', req.id)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#F58F20] hover:bg-[#d97c18] text-white rounded text-xs font-bold shadow-sm transition"
                                                        >
                                                            <Plus className="w-3.5 h-3.5" />
                                                            <span>{__('Créer Payment Request')}</span>
                                                        </Link>
                                                    )}
                                                    {req.statusCode === 'pr_draft' && canAct && (
                                                        <Link
                                                            href={route('payment-requests.create-from-requisition', req.id)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                            <span>{__('Compléter Brouillon')}</span>
                                                        </Link>
                                                    )}
                                                    {req.statusCode === 'completed' && req.payment_request_id && (
                                                        <div className="inline-flex gap-1.5">
                                                            <Link
                                                                href={route('payment-requests.show', req.payment_request_id)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold shadow-sm transition"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                                <span>{__('Voir PR')}</span>
                                                            </Link>
                                                            <a
                                                                href={route('payment-requests.pdf', req.payment_request_id)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                                                            >
                                                                <Download className="w-3.5 h-3.5" />
                                                                <span>{__('Télécharger PDF')}</span>
                                                            </a>
                                                        </div>
                                                    )}
                                                    {!canAct && req.statusCode !== 'completed' && (
                                                        <span className="text-[11px] text-gray-400 italic">Lecture seule</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}