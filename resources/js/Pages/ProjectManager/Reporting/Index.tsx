import { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { openPrintPreview } from '@/lib/printPreview';
import {
    BarChart3,
    Calendar,
    Printer,
    Layers,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface ProjectInfo {
    id: string;
    name: string;
    full_name: string;
}

interface ReportingFilters {
    annee: number;
    type_periode: 'monthly' | 'quarterly' | 'annual';
    mois: number;
    trimestre: number;
    labelPeriode: string;
}

interface ReportingStats {
    countTotal: number;
    countDecaissees: number;
    countEnCours: number;
    countRejetees: number;
    
    totalSoumisUSD?: number;
    totalSoumisFC?: number;
    totalSoumisEUR?: number;
    
    totalDecaisseUSD?: number;
    totalDecaisseFC?: number;
    totalDecaisseEUR?: number;
    
    totalEnCoursUSD?: number;
    totalEnCoursFC?: number;
    totalEnCoursEUR?: number;
    
    totalRejeteUSD?: number;
    totalRejeteFC?: number;
    totalRejeteEUR?: number;
    
    countAchats: number;
    countServices: number;
    totalAchatsUSD?: number;
    totalAchatsFC?: number;
    totalAchatsEUR?: number;
    
    totalServicesUSD?: number;
    totalServicesFC?: number;
    totalServicesEUR?: number;
}

interface LigneVentilation {
    code: string;
    nombre_lignes: number;
    total_montant: number;
    activites: string[];
}

interface RequisitionRow {
    id: string;
    numero: string;
    date: string;
    demandeur: string;
    nature: 'Achat' | 'Service';
    montant: number;
    devise: string;
    caisse: string;
    status: string;
    is_decaissee: boolean;
    mode_paiement?: string | null;
    reference_paiement?: string | null;
    date_decaissement?: string | null;
}

interface Props extends PageProps {
    project: ProjectInfo | null;
    filters: ReportingFilters;
    stats: ReportingStats;
    lignesVentilation: LigneVentilation[];
    requisitions: RequisitionRow[];
    availableProjects?: ProjectInfo[];
}

const money = (n: number, dev: string) =>
    `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${dev}`;

export default function ReportingIndex({
    project,
    filters,
    stats,
    lignesVentilation = [],
    requisitions = [],
    availableProjects = [],
}: Props) {
    const { __ } = useTranslation();
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;
    const isAdmin = user.role === 'admin';

    const [typePeriode, setTypePeriode] = useState(filters.type_periode);
    const [annee, setAnnee] = useState(filters.annee);
    const [mois, setMois] = useState(filters.mois);
    const [trimestre, setTrimestre] = useState(filters.trimestre);
    const [selectedProjectId, setSelectedProjectId] = useState(project?.id ?? '');

    const handleApplyFilter = (t = typePeriode, y = annee, m = mois, q = trimestre, pId = selectedProjectId) => {
        router.get(
            route('pm.reporting.index'),
            {
                type_periode: t,
                annee: y,
                mois: m,
                trimestre: q,
                project_id: pId,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    return (
        <AppLayout>
            <Head title={`Rapport d'Activités — ${filters.labelPeriode}`} />

            <style>{`
                @media print {
                    nav, aside, header, .no-print-area, button, select {
                        display: none !important;
                    }
                    #pm-reporting-print-sheet {
                        display: block !important;
                        position: relative !important;
                        left: 0;
                        top: 0;
                        width: 100%;
                        height: auto;
                        padding: 0;
                        background: white !important;
                        color: black !important;
                    }
                }
                @media screen {
                    #pm-reporting-print-sheet { display: none; }
                }
            `}</style>

            <div className="space-y-6 no-print-area">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <BarChart3 className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>{__('Chef de Projet')}{' '}</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">{__('Rapports Périodiques')}{' '}</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            {__('Rapport d\'Engagement & Décaissements —')}{' '}{project?.name ?? "Projet Général"}
                        </h1>
                        <p className="text-[12px] text-gray-500 mt-1">
                            {__('Synthèse consolidée des réquisitions pour la période :')}{' '}<strong className="text-[#0B192C]">{filters.labelPeriode}</strong>.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {isAdmin && availableProjects.length > 0 && (
                            <select
                                value={selectedProjectId}
                                onChange={(e) => {
                                    setSelectedProjectId(e.target.value);
                                    handleApplyFilter(typePeriode, annee, mois, trimestre, e.target.value);
                                }}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs bg-white text-[#0B192C] font-semibold"
                            >
                                <option value="">{__('Tous les projets')}{' '}</option>
                                {availableProjects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        )}

                        <button
                            type="button"
                            onClick={() => void openPrintPreview("pm-reporting-print-sheet")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B192C] hover:bg-[#1B2B44] text-white rounded text-xs font-bold shadow transition"
                        >
                            <Printer className="w-4 h-4 text-emerald-400" />
                            <span>{__('Imprimer Rapport Officiel')}{' '}</span>
                        </button>
                    </div>
                </header>

                <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-700 flex items-center gap-1">
                            <Calendar className="w-4 h-4 text-[#04326D]" />
                            {__('Période :')}{' '}</span>
                        <div className="flex border border-[#B2BED6] rounded overflow-hidden">
                            <button
                                type="button"
                                onClick={() => {
                                    setTypePeriode("monthly");
                                    handleApplyFilter("monthly", annee, mois, trimestre);
                                }}
                                className={`px-3 py-1.5 font-bold text-[11px] transition ${
                                    typePeriode === 'monthly' ? "bg-[#04326D] text-white" : "bg-white text-gray-700 hover:bg-gray-100"
                                }`}
                            >
                                {__('Mensuel')}{' '}</button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTypePeriode("quarterly");
                                    handleApplyFilter("quarterly", annee, mois, trimestre);
                                }}
                                className={`px-3 py-1.5 font-bold text-[11px] transition ${
                                    typePeriode === 'quarterly' ? "bg-[#04326D] text-white" : "bg-white text-gray-700 hover:bg-gray-100"
                                }`}
                            >
                                {__('Trimestriel')}{' '}</button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTypePeriode("annual");
                                    handleApplyFilter("annual", annee, mois, trimestre);
                                }}
                                className={`px-3 py-1.5 font-bold text-[11px] transition ${
                                    typePeriode === 'annual' ? "bg-[#04326D] text-white" : "bg-white text-gray-700 hover:bg-gray-100"
                                }`}
                            >
                                {__('Annuel')}{' '}</button>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {typePeriode === "monthly" && (
                            <select
                                value={mois}
                                onChange={(e) => {
                                    const m = parseInt(e.target.value);
                                    setMois(m);
                                    handleApplyFilter(typePeriode, annee, m, trimestre);
                                }}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white font-semibold"
                            >
                                {[
                                    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
                                    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
                                ].map((nom, idx) => (
                                    <option key={idx + 1} value={idx + 1}>
                                        {nom}
                                    </option>
                                ))}
                            </select>
                        )}

                        {typePeriode === "quarterly" && (
                            <select
                                value={trimestre}
                                onChange={(e) => {
                                    const q = parseInt(e.target.value);
                                    setTrimestre(q);
                                    handleApplyFilter(typePeriode, annee, mois, q);
                                }}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white font-semibold"
                            >
                                <option value="1">{__('1er Trimestre (Jan - Mar)')}{' '}</option>
                                <option value="2">{__('2ème Trimestre (Avr - Juin)')}{' '}</option>
                                <option value="3">{__('3ème Trimestre (Juil - Sept)')}{' '}</option>
                                <option value="4">{__('4ème Trimestre (Oct - Déc)')}{' '}</option>
                            </select>
                        )}

                        <select
                            value={annee}
                            onChange={(e) => {
                                const y = parseInt(e.target.value);
                                setAnnee(y);
                                handleApplyFilter(typePeriode, y, mois, trimestre);
                            }}
                            className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white font-mono font-bold"
                        >
                            {[2024, 2025, 2026, 2027, 2028].map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* STATS : SOUMISES */}
                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            {__('Total Engagé (')}{' '}{stats.countTotal} {__('dossiers)')}{' '}</span>
                        <div className="mt-2 space-y-1">
                            <p className="text-lg font-black text-[#0B192C] font-mono leading-tight">
                                {money(stats.totalSoumisUSD || 0, 'USD')}
                            </p>
                            <p className="text-xs font-bold text-gray-600 font-mono">
                                {money(stats.totalSoumisFC || 0, 'FC')}
                            </p>
                            <p className="text-xs font-bold text-gray-600 font-mono">
                                {money(stats.totalSoumisEUR || 0, 'EUR')}
                            </p>
                        </div>
                    </div>

                    {/* STATS : DÉCAISSEMENTS */}
                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                            {__('Décaissé (')}{' '}{stats.countDecaissees} {__('dossiers)')}{' '}</span>
                        <div className="mt-2 space-y-1">
                            <p className="text-lg font-black text-emerald-700 font-mono leading-tight">
                                {money(stats.totalDecaisseUSD || 0, 'USD')}
                            </p>
                            <p className="text-xs font-bold text-emerald-600 font-mono">
                                {money(stats.totalDecaisseFC || 0, 'FC')}
                            </p>
                            <p className="text-xs font-bold text-emerald-600 font-mono">
                                {money(stats.totalDecaisseEUR || 0, 'EUR')}
                            </p>
                        </div>
                    </div>

                    {/* STATS : EN CIRCUIT */}
                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#F58F20]">
                            {__('En Circuit (')}{' '}{stats.countEnCours} {__('dossiers)')}{' '}</span>
                        <div className="mt-2 space-y-1">
                            <p className="text-lg font-black text-[#F58F20] font-mono leading-tight">
                                {money(stats.totalEnCoursUSD || 0, 'USD')}
                            </p>
                            <p className="text-xs font-bold text-amber-700 font-mono">
                                {money(stats.totalEnCoursFC || 0, 'FC')}
                            </p>
                            <p className="text-xs font-bold text-amber-700 font-mono">
                                {money(stats.totalEnCoursEUR || 0, 'EUR')}
                            </p>
                        </div>
                    </div>

                    {/* STATS : ACHATS / SERVICES */}
                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-2">
                            {__('Répartition Achat / Service')}{' '}</span>
                        <div className="space-y-2 mt-auto">
                            <div className="border-b border-gray-100 pb-1.5">
                                <span className="text-[10px] text-gray-500 font-bold block mb-0.5">{__('Achats (')}{' '}{stats.countAchats})</span>
                                <div className="flex justify-between items-center text-xs font-mono font-bold text-[#04326D]">
                                    <span>{money(stats.totalAchatsUSD || 0, '$')}</span>
                                    <span>{money(stats.totalAchatsFC || 0, 'FC')}</span>
                                    <span>{money(stats.totalAchatsEUR || 0, '€')}</span>
                                </div>
                            </div>
                            <div>
                                <span className="text-[10px] text-gray-500 font-bold block mb-0.5">{__('Services (')}{' '}{stats.countServices})</span>
                                <div className="flex justify-between items-center text-xs font-mono font-bold text-[#F58F20]">
                                    <span>{money(stats.totalServicesUSD || 0, '$')}</span>
                                    <span>{money(stats.totalServicesFC || 0, 'FC')}</span>
                                    <span>{money(stats.totalServicesEUR || 0, '€')}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <header className="p-4 border-b bg-gray-50 flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-[#04326D]" />
                            <span>{__('Ventilation des Dépenses par Code d\'Imputation Budgétaire (Eq. USD)')}{' '}</span>
                        </h3>
                        <span className="text-xs font-mono text-gray-500 font-bold">
                            {lignesVentilation.length} {__('code(s) mobilisé(s)')}{' '}</span>
                    </header>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="py-2.5 px-4">{__('Code Imputation')}{' '}</th>
                                    <th className="py-2.5 px-4">{__('Activités / Désignations Concernées')}{' '}</th>
                                    <th className="py-2.5 px-4 text-center">{__('Nombre Lignes')}{' '}</th>
                                    <th className="py-2.5 px-4 text-right">{__('Volume Financier (Eq. USD)')}{' '}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 text-gray-700">
                                {lignesVentilation.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-8 text-center text-gray-400 italic">
                                            {__('Aucune dépense imputée sur cette période.')}{' '}</td>
                                    </tr>
                                ) : (
                                    lignesVentilation.map((v, idx) => (
                                        <tr key={idx} className="hover:bg-[#F9F9FF]">
                                            <td className="py-3 px-4 font-mono font-bold text-[#04326D]">
                                                {v.code}
                                            </td>
                                            <td className="py-3 px-4 text-gray-600 max-w-md truncate">
                                                {v.activites.join(' • ')}
                                            </td>
                                            <td className="py-3 px-4 text-center font-bold">
                                                {v.nombre_lignes}
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono font-bold text-[#0B192C]">
                                                {v.total_montant.toLocaleString(__('fr-FR'), { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <header className="p-4 border-b bg-gray-50">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                            {__('Détail Chronologique des Réquisitions de la Période (')}{' '}{requisitions.length})
                        </h3>
                    </header>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="py-3 px-4">{__('N° Réquisition')}{' '}</th>
                                    <th className="py-3 px-4">{__('Date')}{' '}</th>
                                    <th className="py-3 px-4">{__('Demandeur')}{' '}</th>
                                    <th className="py-3 px-4">{__('Nature')}{' '}</th>
                                    <th className="py-3 px-4">{__('Caisse')}{' '}</th>
                                    <th className="py-3 px-4 text-right">{__('Montant')}{' '}</th>
                                    <th className="py-3 px-4 text-center">{__('Statut')}{' '}</th>
                                    <th className="py-3 px-4">{__('Décaissement (BSC)')}{' '}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 text-gray-700">
                                {requisitions.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="py-8 text-center text-gray-400 italic">
                                            {__('Aucune réquisition enregistrée pour cette période.')}{' '}</td>
                                    </tr>
                                ) : (
                                    requisitions.map((r) => (
                                        <tr key={r.id} className="hover:bg-[#F9F9FF]">
                                            <td className="py-3 px-4 font-mono font-bold text-[#04326D]">
                                                {r.numero}
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap text-gray-600">
                                                {r.date}
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-gray-800">
                                                {r.demandeur}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold ${
                                                    r.nature === 'Achat' ? "bg-blue-50 text-[#04326D]" : "bg-amber-50 text-amber-800"
                                                }`}>
                                                    {r.nature}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-gray-600">
                                                {r.caisse}
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap text-[#0B192C]">
                                                {money(r.montant, r.devise)}
                                            </td>
                                            <td className="py-3 px-4 text-center whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold ${
                                                    r.is_decaissee ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"
                                                }`}>
                                                    {r.is_decaissee ? __('Décaissé') : r.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-xs font-mono">
                                                {r.reference_paiement ? (
                                                    <span className="text-[#04326D] font-bold">
                                                        {r.reference_paiement} ({r.date_decaissement})
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 italic">{__('Non décaissé')}{' '}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div id="pm-reporting-print-sheet" className="p-8 font-sans text-black space-y-6">
                <div className="flex items-start justify-between border-b-2 border-black pb-4">
                    <div className="space-y-1">
                        <p className="text-xs font-bold uppercase tracking-wider">{__('Bon Pasteur A.S.B.L. — Kolwezi')}{' '}</p>
                        <h1 className="text-lg font-black uppercase">
                            {__('Rapport d\'Activités & Engagements Financiers')}{' '}</h1>
                        <p className="text-xs">
                            {__('Projet :')}{' '}<strong>{project?.name} ({project?.full_name})</strong>
                        </p>
                    </div>
                    <div className="text-right text-xs">
                        <p><strong>{__('Période :')}{' '}</strong> {filters.labelPeriode}</p>
                        <p><strong>{__('Date d\'édition :')}{' '}</strong> {new Date().toLocaleDateString("fr-FR")}</p>
                    </div>
                </div>

                {/* TABLEAU RÉCAPITULATIF POUR IMPRESSION */}
                <div className="grid grid-cols-4 gap-4 border border-black p-3 text-xs">
                    <div>
                        <span className="block text-gray-600 uppercase text-[9px] mb-1">{__('Total Réquisitions')}{' '}</span>
                        <strong className="text-sm font-mono block">{stats.countTotal} {__('dossier(s)')}{' '}</strong>
                    </div>
                    <div>
                        <span className="block text-gray-600 uppercase text-[9px] mb-1">{__('Volume Engagé')}{' '}</span>
                        <div className="font-mono mt-1 space-y-0.5">
                            <div className="font-bold">{money(stats.totalSoumisUSD || 0, 'USD')}</div>
                            <div>{money(stats.totalSoumisFC || 0, 'FC')}</div>
                            <div>{money(stats.totalSoumisEUR || 0, 'EUR')}</div>
                        </div>
                    </div>
                    <div>
                        <span className="block text-gray-600 uppercase text-[9px] mb-1">{__('Volume Décaissé')}{' '}</span>
                        <div className="font-mono mt-1 space-y-0.5 text-emerald-800">
                            <div className="font-bold">{money(stats.totalDecaisseUSD || 0, 'USD')}</div>
                            <div>{money(stats.totalDecaisseFC || 0, 'FC')}</div>
                            <div>{money(stats.totalDecaisseEUR || 0, 'EUR')}</div>
                        </div>
                    </div>
                    <div>
                        <span className="block text-gray-600 uppercase text-[9px] mb-1">{__('En Circuit')}{' '}</span>
                        <div className="font-mono mt-1 space-y-0.5 text-amber-800">
                            <div className="font-bold">{money(stats.totalEnCoursUSD || 0, 'USD')}</div>
                            <div>{money(stats.totalEnCoursFC || 0, 'FC')}</div>
                            <div>{money(stats.totalEnCoursEUR || 0, 'EUR')}</div>
                        </div>
                    </div>
                </div>

                <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider border-b border-black pb-1 mb-2">
                        {__('Ventilation Analytique des Dépenses par Code Budgétaire (USD)')}{' '}</h3>
                    <table className="w-full text-left border border-black text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-100 border-b border-black">
                                <th className="p-1.5 border-r border-black">{__('Code Imputation')}{' '}</th>
                                <th className="p-1.5 border-r border-black">{__('Description Sommaire')}{' '}</th>
                                <th className="p-1.5 border-r border-black text-center">{__('Lignes')}{' '}</th>
                                <th className="p-1.5 text-right">{__('Montant Total')}{' '}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-black">
                            {lignesVentilation.map((v, i) => (
                                <tr key={i}>
                                    <td className="p-1.5 border-r border-black font-mono font-bold">{v.code}</td>
                                    <td className="p-1.5 border-r border-black">{v.activites.join(', ')}</td>
                                    <td className="p-1.5 border-r border-black text-center">{v.nombre_lignes}</td>
                                    <td className="p-1.5 text-right font-mono font-bold">{v.total_montant.toLocaleString("fr-FR", { minimumFractionDigits: 2 })}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                    <div className="space-y-12">
                        <p className="font-bold underline uppercase">{__('Le Manager de Projet')}{' '}</p>
                        <p className="font-bold">{user.name}</p>
                    </div>
                    <div className="space-y-12">
                        <p className="font-bold underline uppercase">{__('La Direction Générale')}{' '}</p>
                        <p className="font-bold">{__('Pour réception et classement')}{' '}</p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}