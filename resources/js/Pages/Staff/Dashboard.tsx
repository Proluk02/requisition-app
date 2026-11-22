import { useState, useMemo } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    ClipboardList,
    CheckCircle2,
    FileCheck2,
    Plus,
    ChevronRight,
    Filter,
    AlertCircle,
    Eye,
    LayoutTemplate,
    X,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface EtapeWorkflow {
    nom: string;
    statut: string;
    validateurActuel: string;
}

interface Signature {
    role: string;
    nom: string;
    action: string;
    commentaire?: string | null;
    date: string;
    hash: string;
    code: string;
}

interface RequisitionItem {
    id: string;
    code: string;
    motif: string;
    projet: string;
    is_urgent?: boolean;
    dateSoumission: string;
    montant: string;
    devise: string;
    articlesCount: number;
    etapeWorkflow: EtapeWorkflow;
    statusCode: string;
    statusLabel?: string;
    motifRejet?: string | null;
    signatures: Signature[];
}

interface StaffStats {
    enCoursCount: number;
    valideesPretesCount: number;
    valideesPretesMontantUSD: number;
    valideesPretesMontantFC: number;
    vouchersMoisCount: number;
    vouchersMoisTotalUSD: number;
    justificatifsADeposerCount: number;
    activiteEnSouffrance: string;
    dechargeRef: string;
}

interface StaffDashboardProps extends PageProps {
    stats?: StaffStats;
    requisitions?: RequisitionItem[];
}

export default function StaffDashboard({
    stats: initialStats,
    requisitions: initialReqs,
}: StaffDashboardProps) {
    const { __ } = useTranslation();
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [filtreEtat, setFiltreEtat] = useState<string>('all');
    const [requisitions] = useState<RequisitionItem[]>(initialReqs ?? []);

    const [directorPreviewReq, setDirectorPreviewReq] = useState<RequisitionItem | null>(null);

    const stats: StaffStats = initialStats ?? {
        enCoursCount: 0,
        valideesPretesCount: 0,
        valideesPretesMontantUSD: 0,
        valideesPretesMontantFC: 0,
        vouchersMoisCount: 0,
        vouchersMoisTotalUSD: 0,
        justificatifsADeposerCount: 0,
        activiteEnSouffrance: 'Aucune',
        dechargeRef: '#DCH-000',
    };

    const aCorrigerCount = useMemo(
        () =>
            requisitions.filter(
                (r) =>
                    r.etapeWorkflow.statut === 'brouillon' ||
                    r.statusCode === 'returned_to_beneficiary'
            ).length,
        [requisitions]
    );

    const prEnCoursCount = useMemo(
        () =>
            requisitions.filter(
                (r) =>
                    r.etapeWorkflow.statut === 'payment_request' ||
                    r.statusCode === 'ready_for_payment_request' ||
                    r.statusCode === 'pr_draft'
            ).length,
        [requisitions]
    );

    const filteredReqs = useMemo(() => {
        if (filtreEtat === 'all') return requisitions;
        return requisitions.filter((r) => r.etapeWorkflow.statut === filtreEtat);
    }, [requisitions, filtreEtat]);

    return (
        <AppLayout>
            <Head title={__('Espace Collaborateur — Mes Demandes & Activités')} />

            {/* En-tête */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
                <div>
                    <nav className="text-[11px] text-gray-500 font-medium mb-1 flex items-center gap-1">
                        <span>{__('Espace Opérationnel')}{' '}</span>
                        <ChevronRight className="w-3 h-3" />
                        <span className="text-[#0B192C] font-semibold">
                            {user.project?.name || (user.site ? `Site ${user.site.name}` : "Projets Généraux")}
                        </span>
                    </nav>
                    <h1 className="text-xl font-bold text-[#0B192C] tracking-tight">
                        {__('Espace Collaborateur — Mes Demandes & Activités')}{' '}</h1>
                    <p className="text-xs text-gray-600 mt-1">
                        {__('Suivi des réquisitions, visas hiérarchiques et transmission vers les Payment Requests.')}{' '}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                    <Link
                        href={route("requisitions.create")}
                        className="inline-flex items-center justify-center gap-2 bg-[#04326D] hover:bg-[#06428f] text-white px-3.5 py-2 rounded-md text-xs font-semibold shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
                    >
                        <Plus className="w-4 h-4 text-emerald-400" strokeWidth={2.5} />
                        <span>{__('Nouvelle Réquisition')}{' '}</span>
                    </Link>
                    <Link
                        href={route("requisitions.index")}
                        className="inline-flex items-center justify-center gap-2 bg-white border border-[#B2BED6] text-[#0B192C] hover:bg-gray-50 px-3.5 py-2 rounded-md text-xs font-semibold shadow-sm transition"
                    >
                        <FileCheck2 className="w-4 h-4 text-[#04326D]" />
                        <span>{__('Suivi Mes Réquisitions')}{' '}</span>
                    </Link>
                </div>
            </div>

            {/* KPI */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                            {__('Demandes en cours')}{' '}</span>
                        <div className="w-8 h-8 rounded-md bg-blue-50 flex items-center justify-center">
                            <ClipboardList className="w-4 h-4 text-[#04326D]" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-[#0B192C]">
                        {stats.enCoursCount}{' '}
                        <span className="text-base font-bold text-gray-500">{__('dossier(s)')}{' '}</span>
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">{__('En circuit d\'approbation')}{' '}</p>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                            {__('Approuvées Direction')}{' '}</span>
                        <div className="w-8 h-8 rounded-md bg-emerald-50 flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-[#0B192C] mb-1">
                        {stats.valideesPretesCount}{' '}
                        <span className="text-base font-bold text-gray-500">{__('approuvée(s)')}{' '}</span>
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px] font-mono">
                            ${stats.valideesPretesMontantUSD.toLocaleString("fr-FR", { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-emerald-800 font-bold text-[10px] font-mono">
                            {stats.valideesPretesMontantFC.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} FC
                        </span>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                            {__('Payment Requests')}{' '}</span>
                        <div className="w-8 h-8 rounded-md bg-blue-50 flex items-center justify-center">
                            <FileCheck2 className="w-4 h-4 text-[#04326D]" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-[#0B192C]">
                        {prEnCoursCount}{' '}
                        <span className="text-base font-bold text-gray-500">{__('dossier(s)')}{' '}</span>
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">
                        {__('Transmis pour établissement PR')}{' '}</p>
                </div>

                <div className="bg-white border-2 border-[#F58F20]/40 rounded-lg p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-[#0B192C] uppercase tracking-widest">
                            {__('Dossiers à corriger')}{' '}</span>
                        <div className="w-8 h-8 rounded-md bg-amber-50 flex items-center justify-center">
                            <AlertCircle className="w-4 h-4 text-[#F58F20]" />
                        </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <p className="text-2xl font-black text-[#0B192C]">
                            {aCorrigerCount}{' '}
                            <span className="text-base font-bold text-gray-500">{__('retour(s)')}{' '}</span>
                        </p>
                        {aCorrigerCount > 0 && (
                            <span className="bg-red-50 text-red-800 font-bold text-[10px] px-1.5 py-0.5 rounded">
                                {__('Action requise')}{' '}</span>
                        )}
                    </div>
                    <p className="text-[11px] text-gray-600 truncate mt-1">
                        {__('Corrections demandées par les visas')}{' '}</p>
                </div>
            </div>

            {/* Tableau */}
            <div className="bg-white border border-[#B2BED6] rounded-lg shadow-sm overflow-hidden mt-6">
                <div className="p-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50">
                    <div>
                        <h2 className="text-sm font-bold text-[#0B192C]">
                            {__('Aperçu de mes réquisitions récentes')}{' '}</h2>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                            {__('Tracez chaque signature hiérarchique jusqu\'à l\'établissement du Payment Request.')}{' '}</p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Filter className="w-3.5 h-3.5 text-gray-400" />
                        <select
                            value={filtreEtat}
                            onChange={(e) => setFiltreEtat(e.target.value)}
                            className="text-xs border border-[#B2BED6] rounded-md px-2.5 py-1.5 bg-white text-gray-700 font-semibold focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D]/20 transition"
                        >
                            <option value="all">{__('Toutes les étapes')}{' '}</option>
                            <option value="brouillon">{__('Brouillon / À corriger')}{' '}</option>
                            <option value="visa_mp">{__('Visa Manager Projet')}{' '}</option>
                            <option value="visa_pam">{__('Examen PAM')}{' '}</option>
                            <option value="controle_finance">{__('Contrôle Finances')}{' '}</option>
                            <option value="approbation_direction">{__('Direction Générale')}{' '}</option>
                            <option value="payment_request">{__('Payment Request')}{' '}</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                <th className="py-3 px-4">{__('Code Réquisition')}{' '}</th>
                                <th className="py-3 px-4">{__('Motif / Contexte')}{' '}</th>
                                <th className="py-3 px-4">{__('Date Soumission')}{' '}</th>
                                <th className="py-3 px-4 text-right">{__('Montant')}{' '}</th>
                                <th className="py-3 px-4">{__('Étape Actuelle (Workflow)')}{' '}</th>
                                <th className="py-3 px-4 text-right">{__('Actions')}{' '}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                            {filteredReqs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center">
                                        <ClipboardList
                                            className="w-10 h-10 mx-auto text-gray-300 mb-2"
                                            strokeWidth={1.5}
                                        />
                                        <p className="text-gray-500 font-medium text-sm">
                                            {__('Aucune réquisition trouvée pour ce filtre.')}{' '}</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredReqs.map((req) => {
                                    const isRejected = req.statusCode === __('returned_to_beneficiary');
                                    const isInternalRevision = req.statusCode === __('returned_to_project_manager') || req.statusCode === __('returned_to_finance');

                                    return (
                                        <tr key={req.id} className="hover:bg-blue-50/40 transition-colors">
                                            <td className="py-4 px-4 font-mono font-bold text-[#04326D] whitespace-nowrap">
                                                {req.code}
                                                {req.is_urgent && (
                                                    <span className="ml-2 bg-red-100 text-red-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">
                                                        {__('URGENT')}{' '}</span>
                                                )}
                                            </td>
                                            <td className="py-4 px-4 max-w-xs">
                                                <p className="font-semibold text-[#0B192C] leading-snug">
                                                    {req.motif}
                                                </p>
                                                <p className="text-[10px] text-gray-500 mt-0.5 font-bold">
                                                    {req.projet} • {req.articlesCount} {__('ligne(s)')}{' '}</p>
                                            </td>
                                            <td className="py-4 px-4 whitespace-nowrap text-gray-600">
                                                {req.dateSoumission}
                                            </td>
                                            <td className="py-4 px-4 font-bold text-[#0B192C] whitespace-nowrap font-mono text-right">
                                                {req.montant}
                                            </td>
                                            <td className="py-4 px-4">
                                                {isRejected ? (
                                                    <div className="bg-red-50 border border-red-200 text-red-800 p-2 rounded max-w-xs shadow-sm">
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-red-700 mb-0.5">
                                                            <AlertCircle className="w-3 h-3" />
                                                            {__('À CORRIGER PAR VOUS')}{' '}</span>
                                                        <p className="text-[10px] font-medium leading-tight">
                                                            {req.motifRejet || __('Veuillez corriger votre demande et la resoumettre.')}
                                                        </p>
                                                    </div>
                                                ) : isInternalRevision ? (
                                                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-2 rounded max-w-xs shadow-sm">
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-0.5">
                                                            <AlertCircle className="w-3 h-3" />
                                                            {__('EN ARBITRAGE HIÉRARCHIQUE')}{' '}</span>
                                                        <p className="text-[10px] font-medium leading-tight">
                                                            {__('Le dossier est en révision auprès du Chef de Projet.')}{' '}</p>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#04326D] bg-blue-50 px-2 py-0.5 rounded">
                                                            {req.etapeWorkflow.nom}
                                                        </span>
                                                        <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wide font-semibold">
                                                            {__('En attente :')}{' '}{req.etapeWorkflow.validateurActuel}
                                                        </p>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-4 px-4 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDirectorPreviewReq(req)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition"
                                                        title="Aperçu des signatures"
                                                    >
                                                        <LayoutTemplate className="w-3.5 h-3.5 text-[#04326D]" />
                                                        <span className="hidden xl:inline">{__('Détails')}{' '}</span>
                                                    </button>

                                                    <Link
                                                        href={route("requisitions.index")}
                                                        className="inline-flex items-center gap-1 bg-white border border-[#04326D] text-[#04326D] hover:bg-blue-50 px-3 py-1.5 rounded font-bold text-xs shadow-sm transition"
                                                        title="Ouvrir dans Mes Réquisitions pour corriger ou suivre"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                        <span>{__('Gérer')}{' '}</span>
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* APERÇU CONSOLIDÉ */}
            {directorPreviewReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
                    <div className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-4xl w-full p-6 space-y-4 max-h-[95vh] overflow-y-auto">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] bg-blue-100 text-[#04326D] font-bold uppercase px-2 py-0.5 rounded">
                                    {__('Aperçu & Historique des Visas')}{' '}</span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1 flex items-center gap-2">
                                    {__('Réquisition')}{' '}{directorPreviewReq.code}
                                    {directorPreviewReq.is_urgent && (
                                        <span className="bg-red-100 text-red-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">
                                            {__('URGENT')}{' '}</span>
                                    )}
                                </h2>
                                <p className="text-xs text-gray-500">
                                    {__('Projet :')}{' '}<strong>{directorPreviewReq.projet}</strong>
                                </p>
                            </div>
                            <button onClick={() => setDirectorPreviewReq(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        <div className="space-y-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                {__('Chaîne des Visas & Signatures Numériques')}{' '}</h3>
                            {directorPreviewReq.signatures.length === 0 ? (
                                <p className="text-xs text-gray-400 italic">{__('Aucune signature enregistrée pour le moment.')}{' '}</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {directorPreviewReq.signatures.map((sig, idx) => (
                                        <div key={idx} className="p-2.5 rounded border border-gray-200 bg-gray-50 text-[11px] space-y-1">
                                            <div className="flex justify-between items-center">
                                                <span className="font-bold uppercase text-[#04326D]">{sig.role}</span>
                                                <span className="text-[9px] text-gray-400 font-mono">{sig.date}</span>
                                            </div>
                                            <p className="font-semibold text-gray-800">{sig.nom}</p>
                                            <p className="text-[10px] text-gray-500 font-mono truncate" title={sig.hash}>
                                                {sig.code}
                                            </p>
                                            {sig.commentaire && (
                                                <p className="text-[10px] italic text-gray-600 bg-white p-1 rounded border mt-1">
                                                    « {sig.commentaire} »
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setDirectorPreviewReq(null)}
                                className="px-4 py-2 bg-gray-800 text-white rounded text-xs font-semibold hover:bg-black transition"
                            >
                                {__('Fermer')}{' '}</button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}