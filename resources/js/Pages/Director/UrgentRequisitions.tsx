import { useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import EmptyState from '@/Components/Director/EmptyState';
import { PieChart, Activity } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface UrgenceItem {
    id: string;
    numero: string;
    projet: string;
    demandeurNom: string;
    nature: string;
    montantTotal: number;
    devise: string;
    dateSoumission: string;
    canApprove: boolean;
    statusLabel: string;
}

interface Props {
    urgences?: UrgenceItem[];
}

const fmt = (n: number, currency: string) => `${n.toLocaleString('fr-FR')} ${currency}`;

export default function UrgentRequisitions({ urgences = [] }: Props) {
    const { __ } = useTranslation();
    const graphData = useMemo(() => {
        const totalUrgences = urgences.length || 1;
        const countAttente = urgences.filter(u => u.canApprove).length;
        const countEnCours = urgences.length - countAttente;
        const pctAttente = urgences.length > 0 ? Math.round((countAttente / totalUrgences) * 100) : 0;
        const maxVol = urgences.length > 0 ? Math.max(...urgences.map(u => u.montantTotal)) : 1;

        return { countAttente, countEnCours, pctAttente, maxVol, isEmpty: urgences.length === 0 };
    }, [urgences]);

    return (
        <AppLayout>
            <Head title={__('Suivi des Urgences')} />

            <div className="space-y-6">
                <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5">
                            <span>{__('Direction Générale')}{' '}</span>
                            <span className="mx-1.5">/</span>
                            <span className="text-[#04326D]">{__('Suivi des Urgences')}{' '}</span>
                        </nav>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-xl font-bold text-[#0B192C]">
                                {__('Tableau de suivi des urgences')}{' '}</h1>
                            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full uppercase tracking-wide">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" />
                                {__('Tracker prioritaire')}{' '}</span>
                        </div>
                        <p className="text-[12px] text-gray-500 mt-1">
                            {__('Vue globale des dossiers urgents suivant le circuit normal d’approbation.')}{' '}</p>
                    </div>

                    <Link
                        href={route("dashboard")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-gray-700 border border-[#B2BED6] rounded hover:bg-gray-50"
                    >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {__('Retour au tableau de bord')}{' '}</Link>
                </header>

                {/* --- GRAPHIQUES --- */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Donut Chart */}
                    <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <PieChart className="w-4 h-4 text-[#04326D]" />
                                <span>{__('Statut des Urgences')}{' '}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-500 font-bold">{__('Total:')}{' '}{urgences.length}</span>
                        </div>
                        <div className="flex items-center justify-center gap-6 pt-2">
                            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                    <path
                                        className={graphData.isEmpty ? "text-gray-200" : "text-blue-500"}
                                        strokeWidth="4" stroke="currentColor" fill="none"
                                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                    />
                                    {!graphData.isEmpty && (
                                        <path
                                            className="text-red-600 transition-all duration-700 ease-out"
                                            strokeDasharray={`${graphData.pctAttente}, 100`}
                                            strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none"
                                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                        />
                                    )}
                                </svg>
                                <div className="absolute text-center">
                                    <span className="text-xs font-black font-mono text-[#0B192C] block">
                                        {graphData.isEmpty ? '-' : `${graphData.pctAttente}%`}
                                    </span>
                                    <span className="text-[8px] font-bold uppercase text-gray-400 block -mt-0.5">{__('Direction')}{' '}</span>
                                </div>
                            </div>
                            <div className="space-y-1.5 text-[11px] flex-1">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-gray-600">
                                        <span className={`w-2.5 h-2.5 rounded-full ${graphData.isEmpty ? "bg-gray-300" : "bg-red-600 animate-pulse"}`} />
                                        {__('À l’étape Direction :')}{' '}</span>
                                    <strong className="font-mono text-red-700">{graphData.countAttente}</strong>
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                                    <span className="flex items-center gap-1.5 text-gray-600">
                                        <span className={`w-2.5 h-2.5 rounded-full ${graphData.isEmpty ? "bg-gray-300" : "bg-blue-500"}`} />
                                        {__('En cours dans le circuit :')}{' '}</span>
                                    <strong className="font-mono text-blue-700">{graphData.countEnCours}</strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Timeline des montants urgents */}
                    <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm space-y-3 lg:col-span-2">
                        <div className="flex items-center justify-between border-b pb-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <Activity className="w-4 h-4 text-[#04326D]" />
                                <span>{__('Volume Chronologique des Urgences (10 Dernières)')}{' '}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-500 font-bold">{__('Max:')}{' '}{fmt(graphData.maxVol, "USD/FC")}</span>
                        </div>
                        <div className="pt-5 flex items-end justify-between h-40 gap-2 relative">
                            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 pb-5">
                                {[1,2,3,4].map(i => <div key={i} className="border-b border-gray-400 w-full h-0"></div>)}
                            </div>
                            {urgences.length === 0 ? (
                                <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs italic pb-5">
                                    {__('Aucune urgence enregistrée.')}{' '}</div>
                            ) : (
                                [...urgences].reverse().slice(0, 10).map((u) => {
                                    const heightPct = Math.max((u.montantTotal / graphData.maxVol) * 100, 2);
                                    const color = u.canApprove ? __('bg-red-600') : __('bg-blue-500');
                                    return (
                                        <div key={u.id} className="relative group flex-1 flex flex-col items-center justify-end h-full">
                                            <div className="absolute bottom-[calc(100%+0.5rem)] mb-0 hidden group-hover:block z-10 w-max max-w-[160px] bg-gray-900 text-white text-[10px] p-2.5 rounded shadow-lg text-center animate-fade-in">
                                                <span className="font-bold border-b border-gray-700 pb-1 mb-1 block truncate">{u.numero}</span>
                                                <span className="font-mono text-xs block text-red-300">
                                                    {fmt(u.montantTotal, u.devise)}
                                                </span>
                                            </div>
                                            <div
                                                className={`w-full max-w-[3rem] rounded-t-sm ${color} transition-all duration-700 ease-out hover:opacity-80 cursor-pointer`}
                                                style={{ height: `calc(${heightPct}% - 20px)` }}
                                            />
                                            <span className="text-[9px] font-mono mt-2 text-gray-500 truncate w-full text-center h-4">
                                                ...{u.numero.split('-').pop()}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                <section className="bg-white border border-[#B2BED6] rounded overflow-hidden">
                    {urgences.length === 0 ? (
                        <EmptyState
                            title="Aucune réquisition urgente"
                            description="Les dossiers urgents en cours apparaîtront ici."
                            icon={
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                                    <path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[12.5px] border-collapse">
                                <thead>
                                    <tr className="bg-[#0B192C] text-white text-[10px] uppercase tracking-widest font-bold">
                                        <th className="py-2.5 px-4">{__('Numéro')}{' '}</th>
                                        <th className="py-2.5 px-4">{__('Date')}{' '}</th>
                                        <th className="py-2.5 px-4">{__('Projet')}{' '}</th>
                                        <th className="py-2.5 px-4">{__('Demandeur')}{' '}</th>
                                        <th className="py-2.5 px-4 text-right">{__('Montant')}{' '}</th>
                                        <th className="py-2.5 px-4 text-center">{__('Étape Actuelle')}{' '}</th>
                                        <th className="py-2.5 px-4 text-right">{__('Suivi')}{' '}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                                    {urgences.map((u) => (
                                        <tr key={u.id} className="hover:bg-[#F9F9FF] transition">
                                            <td className="py-3 px-4 font-mono font-bold text-[#04326D] whitespace-nowrap">{u.numero}</td>
                                            <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{u.dateSoumission}</td>
                                            <td className="py-3 px-4 font-bold text-[#0B192C]">{u.projet}</td>
                                            <td className="py-3 px-4 text-gray-700">{u.demandeurNom}</td>
                                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0B192C] whitespace-nowrap">
                                                {fmt(u.montantTotal, u.devise)}
                                            </td>
                                            <td className="py-3 px-4 text-center whitespace-nowrap">
                                                <span className="inline-flex items-center text-[10px] font-bold text-blue-800 bg-blue-100 border border-blue-200 px-2 py-0.5 rounded uppercase tracking-wide">
                                                    {u.statusLabel || __('En traitement')}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                {u.canApprove ? (
                                                    <Link href={route("dashboard")} className="text-[11.5px] font-bold text-[#04326D] hover:underline">
                                                        {__('Ouvrir la file d’approbation ?')}{' '}</Link>
                                                ) : (
                                                    <span className="text-[11.5px] text-gray-400 italic">{__('Circuit normal')}{' '}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

        </AppLayout>
    );
}