import { useState, useMemo } from 'react';
import { Head, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { ShoppingCart, Search, FileCheck2, Clock, CheckCircle2 } from 'lucide-react';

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
}

interface Props extends PageProps {
    requisitions?: PurchaserRequisition[];
}

export default function PurchaserDashboard({ requisitions = [] }: Props) {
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
                (r.observation?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [requisitions, search, statusFilter]);

    const readyCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'ready_for_payment_request').length, [requisitions]);
    const draftCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'pr_draft').length, [requisitions]);
    const completedCount = useMemo(() => requisitions.filter((r) => r.statusCode === 'completed').length, [requisitions]);

    return (
        <AppLayout>
            <Head title="Responsable des Achats — Payment Requests" />

            <div className="space-y-6">
                <header className="border-b border-[#E2E8F0] pb-4">
                    <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                        <ShoppingCart className="w-3.5 h-3.5 text-[#04326D]" />
                        <span>Approvisionnement &amp; Achats</span>
                        <span className="mx-1">/</span>
                        <span className="text-[#04326D]">Payment Requests (Achats)</span>
                    </nav>
                    <h1 className="text-xl font-bold text-[#0B192C]">
                        Réquisitions d&apos;Achat Approuvées — Payment Requests
                    </h1>
                    <p className="text-xs text-gray-500 mt-1">
                        Responsable des achats : <strong className="text-[#0B192C]">{auth.user.name}</strong> • Établissez les Payment Requests pour les demandes d&apos;achat validées par la Direction.
                    </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#F58F20]">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#F58F20]" /> PR à créer
                        </span>
                        <p className="text-2xl font-black text-[#F58F20] mt-2">{readyCount}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#04326D]">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <FileCheck2 className="w-3.5 h-3.5 text-[#04326D]" /> PR en brouillon
                        </span>
                        <p className="text-2xl font-black text-[#04326D] mt-2">{draftCount}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-emerald-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> PR validés (définitifs)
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
                                placeholder="Rechercher N°, projet, initiateur..."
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
                            <option value="all">Tous les statuts</option>
                            <option value="ready_for_payment_request">Prêtes pour PR</option>
                            <option value="pr_draft">PR en brouillon</option>
                            <option value="completed">PR validé</option>
                        </select>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">Numéro</th>
                                    <th className="px-4 py-3">Projet / Caisse</th>
                                    <th className="px-4 py-3">Initiateur</th>
                                    <th className="px-4 py-3">Mois</th>
                                    <th className="px-4 py-3 text-right">Montant</th>
                                    <th className="px-4 py-3 text-center">Statut PR</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400 italic">
                                            Aucune réquisition d&apos;achat approuvée pour le moment.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((req) => (
                                        <tr key={req.id} className="hover:bg-[#F9F9FF]">
                                            <td className="px-4 py-3.5 font-mono font-bold text-[#04326D]">
                                                {req.numero}
                                                {req.is_urgent && (
                                                    <span className="ml-2 bg-red-100 text-red-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">URGENT</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-bold text-[#0B192C]">{req.projet}</p>
                                                <p className="text-[10px] text-gray-500">{req.caisse}</p>
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold">{req.initiateurNom}</td>
                                            <td className="px-4 py-3.5 font-mono text-gray-600">{req.target_month || '—'}</td>
                                            <td className="px-4 py-3.5 text-right font-mono font-bold">
                                                {req.montantTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {req.devise}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                                    {req.statusLabel}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                <span className="text-[11px] font-semibold text-[#04326D] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded">
                                                    PR activé à l&apos;Étape 5
                                                </span>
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