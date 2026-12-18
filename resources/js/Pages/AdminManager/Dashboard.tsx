import { useState, useMemo, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import RequisitionCorrectionForm, { type RequisitionCorrectionData } from '@/Components/RequisitionCorrectionForm';
import SignatureHistory from '@/Components/Director/SignatureHistory';
import WorkflowStepper from '@/Components/Director/WorkflowStepper';
import OfficialPrintSheet from '@/Components/OfficialPrintSheet';
import { numberToWordsFR } from '@/lib/numberToWords';
import { openPrintPreview } from '@/lib/printPreview';
import type { RequisitionSuivi } from '@/types/requisitionsList';
import {
    Search,
    Printer,
    Download,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    Ban,
    Lock,
    Filter,
    Activity,
    Wallet,
    FolderKanban,
    Building2,
    TrendingUp,
    AlertTriangle,
    X,
    ChevronLeft,
    ChevronRight,
    Calendar,
    ClipboardCheck,
    ListChecks,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface Justificatif {
    id: string;
    nom: string;
    description: string;
    montant: number;
    fileUrl: string | null;
}

interface LigneRequisition {
    id: string;
    activite: string;
    codeBudget: string;
    codeAllocation: string | null;
    nature: string;
    quantiteOuDuree: number;
    unite: string;
    prixUnitaire: number;
    total: number;
    justificatifs: Justificatif[];
}

interface RequisitionAdmin {
    id: string;
    numero: string;
    projet: string;
    project_id?: number | string | null;
    initiateurNom: string;
    initiateurRole: string;
    nature: 'Achat' | 'Service';
    devise: 'USD' | 'FC' | 'EUR';
    montantTotal: number;
    caisseAttribuee?: string;
    observation: string | null;
    derniere_observation?: string | null;
    is_urgent?: boolean;
    is_delayed?: boolean;
    statusCode: string;
    statusLabel: string;
    canDecide: boolean;
    canCorrect?: boolean;
    motifRejet?: string | null;
    dateSoumission: string;
    lignes: LigneRequisition[];
}

interface HistoryRequisition {
    id: string;
    numero: string;
    projet: string;
    project_id?: number | string | null;
    initiateurNom: string;
    nature: 'Achat' | 'Service';
    devise: 'USD' | 'FC' | 'EUR';
    montantTotal: number;
    caisseAttribuee: string;
    statusCode: string;
    statusLabel: string;
    is_urgent: boolean;
    dateSoumission?: string;
    signatures: {
        role: string;
        nom: string;
        action: string;
        date: string;
        code?: string;
        hash: string;
        commentaire?: string | null;
    }[];
}

interface AdminStats {
    en_attente_visa: number;
    urgences_count: number;
    total_dossiers: number;
    validees_count: number;
    renvoyees_pm_count?: number;
    renvoyees_finance_count?: number;
    total_usd: number;
    total_fc: number;
    decaisse_usd: number;
    decaisse_fc: number;
}

interface ProjectStat {
    id: number | string;
    name: string;
    full_name?: string | null;
    count: number;
    en_attente_pam: number;
    total_usd: number;
    total_fc: number;
}

interface Props extends PageProps {
    requisitions?: RequisitionAdmin[];
    historyRequisitions?: HistoryRequisition[];
    adminStats?: AdminStats;
    projectsStats?: ProjectStat[];
    isInterim?: boolean;
}

const PAGE_SIZE = 10;

const money = (amount: number, currency: string) =>
    `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;

export default function AdminManagerDashboard({
    requisitions: initialRequisitions = [],
    historyRequisitions = [],
    adminStats,
    projectsStats = [],
    isInterim = false,
}: Props) {
    const { __ } = useTranslation();
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [requisitions, setRequisitions] = useState<RequisitionAdmin[]>(initialRequisitions);

    useEffect(() => {
        setRequisitions(initialRequisitions);
    }, [initialRequisitions]);

    // --- Onglet principal ---
    const [mainTab, setMainTab] = useState<'pending' | 'tracking'>('pending');

    // --- Filtres onglet "À valider" ---
    const [search, setSearch] = useState('');
    const [filterNature, setFilterNature] = useState<string>('All');
    const [filterUrgency, setFilterUrgency] = useState<string>('All');
    const [filterProject, setFilterProject] = useState<string>('All');

    // --- Filtres onglet "Suivi global" ---
    const [historySearch, setHistorySearch] = useState('');
    const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('All');
    const [historyProjectFilter, setHistoryProjectFilter] = useState<string>('All');
    const [historyDateFrom, setHistoryDateFrom] = useState<string>('');
    const [historyDateTo, setHistoryDateTo] = useState<string>('');

    // --- Pagination ---
    const [pendingPage, setPendingPage] = useState(1);
    const [historyPage, setHistoryPage] = useState(1);

    // --- Modales ---
    const [selected, setSelected] = useState<RequisitionAdmin | null>(null);
    const [historySelected, setHistorySelected] = useState<HistoryRequisition | null>(null);
    const [correcting, setCorrecting] = useState<RequisitionCorrectionData | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [observationApprobation, setObservationApprobation] = useState('');

    const [printReq, setPrintReq] = useState<RequisitionAdmin | null>(null);

    const [passwordModalOpen, setPasswordModalOpen] = useState(false);
    const [passwordSaisi, setPasswordSaisi] = useState('');
    const [processing, setProcessing] = useState(false);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // --- Stats ---
    const stats = useMemo(() => {
        const pendingCount = requisitions.length;
        const urgentCount = requisitions.filter(r => r.is_urgent).length;
        const totalUSD = requisitions.filter(r => r.devise === 'USD').reduce((acc, r) => acc + r.montantTotal, 0);
        const totalFC = requisitions.filter(r => r.devise === 'FC' || (r.devise as string) === 'CDF').reduce((acc, r) => acc + r.montantTotal, 0);

        return {
            pendingCount: adminStats?.en_attente_visa ?? pendingCount,
            urgentCount: adminStats?.urgences_count ?? urgentCount,
            totalDossiers: adminStats?.total_dossiers ?? historyRequisitions.length,
            valideesCount: adminStats?.validees_count ?? 0,
            renvoyeesPmCount: adminStats?.renvoyees_pm_count ?? adminStats?.renvoyees_finance_count ?? 0,
            totalUSD: adminStats?.total_usd ?? totalUSD,
            totalFC: adminStats?.total_fc ?? totalFC,
        };
    }, [requisitions, adminStats, historyRequisitions]);

    const projectOptions = useMemo(() => {
        const set = new Set<string>();
        requisitions.forEach(r => { if (r.projet) set.add(r.projet); });
        return Array.from(set).sort();
    }, [requisitions]);

    const historyProjectOptions = useMemo(() => {
        const set = new Set<string>();
        historyRequisitions.forEach(r => { if (r.projet) set.add(r.projet); });
        return Array.from(set).sort();
    }, [historyRequisitions]);

    // --- Filtrage onglet À valider ---
    const filteredRequisitions = useMemo(() => {
        const q = search.toLowerCase();
        return requisitions.filter(item => {
            const matchesSearch = item.numero.toLowerCase().includes(q) ||
                item.projet.toLowerCase().includes(q) ||
                item.initiateurNom.toLowerCase().includes(q) ||
                (item.observation && item.observation.toLowerCase().includes(q));

            const matchesNature = filterNature === 'All' || item.nature === filterNature;
            const matchesUrgency = filterUrgency === 'All' ||
                (filterUrgency === 'Urgent' && item.is_urgent) ||
                (filterUrgency === 'Normal' && !item.is_urgent);
            const matchesProject = filterProject === 'All' || item.projet === filterProject;

            return matchesSearch && matchesNature && matchesUrgency && matchesProject;
        });
    }, [requisitions, search, filterNature, filterUrgency, filterProject]);

    // --- Filtrage onglet Suivi global ---
    const filteredHistory = useMemo(() => {
        const q = historySearch.toLowerCase();
        return historyRequisitions.filter(item => {
            const matchesSearch = item.numero.toLowerCase().includes(q) ||
                item.projet.toLowerCase().includes(q) ||
                item.initiateurNom.toLowerCase().includes(q);

            let matchesStatus = true;
            if (historyStatusFilter === 'Rejeté') matchesStatus = item.statusCode.startsWith('returned_') || item.statusCode === 'rejetee';
            else if (historyStatusFilter === 'Finalisé') matchesStatus = ['completed', 'decaisse', 'cloture'].includes(item.statusCode);
            else if (historyStatusFilter === 'En cours') matchesStatus = !item.statusCode.startsWith('returned_') && !['completed', 'decaisse', 'cloture', 'rejetee'].includes(item.statusCode);

            const matchesProject = historyProjectFilter === 'All' || item.projet === historyProjectFilter;

            let matchesDate = true;
            if (historyDateFrom || historyDateTo) {
                const raw = item.dateSoumission ?? '';
                // Format attendu : d/m/Y -> on convertit en Y-m-d pour comparaison
                const parts = raw.split('/');
                const d = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : raw.slice(0, 10);
                if (!d) {
                    matchesDate = false;
                } else {
                    if (historyDateFrom && d < historyDateFrom) matchesDate = false;
                    if (historyDateTo && d > historyDateTo) matchesDate = false;
                }
            }

            return matchesSearch && matchesStatus && matchesProject && matchesDate;
        });
    }, [historyRequisitions, historySearch, historyStatusFilter, historyProjectFilter, historyDateFrom, historyDateTo]);

    // --- Pagination ---
    const pendingTotalPages = Math.max(1, Math.ceil(filteredRequisitions.length / PAGE_SIZE));
    const pendingSafePage = Math.min(pendingPage, pendingTotalPages);
    const pagedPending = filteredRequisitions.slice((pendingSafePage - 1) * PAGE_SIZE, pendingSafePage * PAGE_SIZE);

    const historyTotalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
    const historySafePage = Math.min(historyPage, historyTotalPages);
    const pagedHistory = filteredHistory.slice((historySafePage - 1) * PAGE_SIZE, historySafePage * PAGE_SIZE);

    const applyPendingFilter = (updater: () => void) => { updater(); setPendingPage(1); };
    const applyHistoryFilter = (updater: () => void) => { updater(); setHistoryPage(1); };

    // --- Handlers (inchangés) ---
    const handleTriggerApprove = () => {
        if (!selected) return;
        setPasswordSaisi('');
        setPasswordModalOpen(true);
    };

    const handleConfirmSignature = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selected || !passwordSaisi) return;

        setProcessing(true);

        router.patch(route('requisitions.admin-decision', selected.id), {
            decision: 'approve',
            password: passwordSaisi,
            observation: observationApprobation.trim() || null,
        }, {
            preserveScroll: true,
            onFinish: () => setProcessing(false),
            onSuccess: () => {
                const updatedId = selected.id;
                const num = selected.numero;
                setPasswordModalOpen(false);
                setSelected(null);
                setPasswordSaisi('');
                setObservationApprobation('');

                setRequisitions(prev => prev.filter(item => item.id !== updatedId));

                setToast({
                    type: 'success',
                    message: `Visa PAM accordé avec succès sur ${num}. Transmis à la Direction Générale.`,
                });
                setTimeout(() => setToast(null), 5000);
            },
            onError: (errors) => {
                setToast({
                    type: 'error',
                    message: errors.password || errors.pin || 'Erreur lors de la signature administrative.',
                });
            },
        });
    };

    const handleReject = () => {
        if (!selected || !rejectionReason.trim()) {
            setToast({ type: 'error', message: 'Veuillez spécifier obligatoirement le motif du rejet administratif.' });
            return;
        }

        setProcessing(true);

        router.patch(route('requisitions.admin-decision', selected.id), {
            decision: 'reject',
            password: 'skip',
            motif_rejet: rejectionReason.trim(),
        }, {
            preserveScroll: true,
            onFinish: () => setProcessing(false),
            onSuccess: () => {
                const updatedId = selected.id;
                const num = selected.numero;
                setSelected(null);
                setRejecting(false);
                setRejectionReason('');

                setRequisitions(prev => prev.filter(item => item.id !== updatedId));

                setToast({
                    type: 'error',
                    message: `Réquisition ${num} retournée au Manager de Projet pour modification.`,
                });
                setTimeout(() => setToast(null), 5000);
            },
            onError: (errors) => {
                setToast({
                    type: 'error',
                    message: errors.motif_rejet || 'Erreur lors du rejet.',
                });
            },
        });
    };

    const handlePrintPreview = (req: RequisitionAdmin) => {
        setPrintReq(req);
    };

    const handleDownloadPdf = (id: string, numero: string) => {
        const url = route('requisitions.pdf', id);
        const link = document.createElement('a');
        link.href = url;
        link.download = `requisition-${numero}.pdf`;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    useEffect(() => {
        if (!printReq) return;
        void openPrintPreview('bon-pasteur-print-zone')
            .then(() => setPrintReq(null));
    }, [printReq]);

    const printRequisition = printReq ? {
        id: printReq.id,
        numero: printReq.numero,
        projet: printReq.projet,
        site: '',
        nature: printReq.nature,
        caisse: printReq.caisseAttribuee || 'Caisse principale',
        devise: printReq.devise,
        montantTotal: printReq.montantTotal,
        montantLettres: numberToWordsFR(printReq.montantTotal, printReq.devise),
        dateSoumission: printReq.dateSoumission,
        observation: printReq.observation ?? undefined,
        is_urgent: !!printReq.is_urgent,
        etapeActuelle: 'visa_admin' as const,
        articles: printReq.lignes.map((line) => ({
            id: line.id,
            activite: line.activite,
            codeBudget: line.codeAllocation || line.codeBudget || '',
            nature: printReq.nature,
            quantiteOuDuree: line.quantiteOuDuree,
            unite: line.unite,
            prixUnitaire: line.prixUnitaire,
            total: line.total,
            justificatifsCount: line.justificatifs.length,
            justificatifs: line.justificatifs.map((file) => ({
                id: file.id,
                description: file.nom,
                originalName: file.nom,
                date: '',
                montant: 0,
                fileUrl: file.fileUrl,
            })),
        })),
        signatures: [] as any,
        initiateurNom: printReq.initiateurNom,
    } as unknown as RequisitionSuivi : null;

    return (
        <AppLayout>
            <Head title={__('Contrôle Administratif & PAM')} />

            <style>{`
                #bon-pasteur-print-zone { display: none; }
                @media print {
                    @page { size: landscape; }
                    body * { visibility: hidden !important; }
                    #bon-pasteur-print-zone,
                    #bon-pasteur-print-zone * { visibility: visible !important; }
                    #bon-pasteur-print-zone {
                        display: block !important;
                        position: absolute !important;
                        inset: 0 !important;
                        width: 100% !important;
                        min-height: 194mm !important;
                        background: white !important;
                        z-index: 2147483647 !important;
                    }
                    #bon-pasteur-official-sheet { width: 100% !important; }
                }
            `}</style>

            <div className="space-y-6 no-print">
                {isInterim && (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded p-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-500 text-white rounded shadow-sm">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-xs font-black uppercase tracking-wider text-amber-900">
                                    {__('Intérim Direction Générale Actif (Pour Ordre / P.O.)')}
                                </h3>
                                <p className="text-[11px] text-amber-800 mt-0.5">
                                    {__("Vous disposez des prérogatives officielles d'approbation finale pour la Direction Générale.")}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#F58F20]" />
                            <span className="text-[#F58F20]">{__('Étape 4 du Workflow')}</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">{__('PAM (Programme Administration Manager)')}</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            {__('Supervision & Contrôle Administratif (PAM)')}
                        </h1>
                        <p className="text-[12px] text-gray-500 mt-1">
                            {__('Manager Admin :')} <strong className="text-[#0B192C]">{user.name}</strong>{' '}
                            {__('• Examen administratif après le contrôle financier.')}
                        </p>
                    </div>
                </header>

                {/* --- KPI --- */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{__('Dossiers à Viser')}</h3>
                                <div className="text-2xl font-black text-[#F58F20] mt-1">{stats.pendingCount}</div>
                            </div>
                            <div className="p-2 bg-amber-50 rounded-full">
                                <Activity className="w-4 h-4 text-[#F58F20]" />
                            </div>
                        </div>
                        <div className="mt-3 text-[11px] text-gray-500 flex items-center justify-between">
                            <span>{__('Urgences :')}</span>
                            <span className="font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                                {stats.urgentCount} {__('dossier(s)')}
                            </span>
                        </div>
                    </div>

                    <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{__('Volume Global USD')}</h3>
                                <div className="text-lg font-black text-[#0B192C] mt-1 font-mono">
                                    {money(stats.totalUSD, 'USD')}
                                </div>
                            </div>
                            <div className="p-2 bg-emerald-50 rounded-full">
                                <TrendingUp className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>
                        <div className="mt-3 text-[11px] text-gray-500 flex items-center justify-between">
                            <span>{__('Dossiers finalisés (PR) :')}</span>
                            <span className="font-bold text-emerald-700">
                                {money(adminStats?.decaisse_usd ?? 0, 'USD')}
                            </span>
                        </div>
                    </div>

                    <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{__('Volume Global FC')}</h3>
                                <div className="text-lg font-black text-[#0B192C] mt-1 font-mono">
                                    {money(stats.totalFC, 'FC')}
                                </div>
                            </div>
                            <div className="p-2 bg-amber-50 rounded-full">
                                <Wallet className="w-4 h-4 text-[#F58F20]" />
                            </div>
                        </div>
                        <div className="mt-3 text-[11px] text-gray-500 flex items-center justify-between">
                            <span>{__('Total réquisitions :')}</span>
                            <span className="font-bold text-gray-700">{stats.totalDossiers} {__('dossiers')}</span>
                        </div>
                    </div>

                    <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{__('Flux Administratif')}</h3>
                                <div className="text-lg font-black text-emerald-700 mt-1">
                                    {stats.valideesCount} <span className="text-xs font-normal text-gray-500">{__('visés')}</span>
                                </div>
                            </div>
                            <div className="p-2 bg-emerald-50 rounded-full">
                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>
                        <div className="mt-3 text-[11px] text-gray-500 flex items-center justify-between">
                            <span>{__('Renvoyés au Chef de Projet :')}</span>
                            <span className="font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                                {stats.renvoyeesPmCount}
                            </span>
                        </div>
                    </div>
                </section>

                {toast && (
                    <div className={`p-3.5 rounded text-xs font-semibold flex justify-between items-center gap-3 border shadow-sm ${toast.type === 'success' ? 'bg-emerald-50 text-emerald-900 border-emerald-300' : 'bg-red-50 text-red-900 border-red-300'}`}>
                        <div className="flex items-center gap-2">
                            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-700" /> : <AlertCircle className="w-4 h-4 text-red-700" />}
                            <span>{toast.message}</span>
                        </div>
                        <button type="button" onClick={() => setToast(null)} className="underline text-[11px] hover:text-gray-900">{__('Fermer')}</button>
                    </div>
                )}

                {/* --- ONGLETS PRINCIPAUX --- */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="flex items-center gap-1 border-b border-[#E2E8F0] px-2 bg-gray-50/70">
                        <button
                            type="button"
                            onClick={() => setMainTab('pending')}
                            className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-colors -mb-px ${
                                mainTab === 'pending'
                                    ? 'border-[#F58F20] text-[#0B192C] bg-white'
                                    : 'border-transparent text-gray-500 hover:text-gray-800'
                            }`}
                        >
                            <ClipboardCheck className="w-4 h-4 text-[#F58F20]" />
                            <span>{__('À valider')}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono">
                                {requisitions.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMainTab('tracking')}
                            className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-colors -mb-px ${
                                mainTab === 'tracking'
                                    ? 'border-[#04326D] text-[#04326D] bg-white'
                                    : 'border-transparent text-gray-500 hover:text-gray-800'
                            }`}
                        >
                            <ListChecks className="w-4 h-4 text-[#04326D]" />
                            <span>{__('Suivi global')}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-mono">
                                {historyRequisitions.length}
                            </span>
                        </button>
                    </div>

                    {/* ===== ONGLET À VALIDER ===== */}
                    {mainTab === 'pending' && (
                        <>
                            <div className="p-4 border-b border-[#E2E8F0] bg-gray-50/30 space-y-3">
                                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                                    <h2 className="text-sm font-bold text-[#0B192C] uppercase tracking-wider flex items-center gap-2">
                                        {__('Dossiers en Attente de Visa PAM')}
                                        <span className="bg-amber-500 text-white px-2 py-0.5 rounded-full text-[10px]">
                                            {filteredRequisitions.length}
                                        </span>
                                    </h2>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                            <FolderKanban className="w-3.5 h-3.5 text-gray-400" />
                                            <select
                                                value={filterProject}
                                                onChange={(e) => applyPendingFilter(() => setFilterProject(e.target.value))}
                                                className="text-xs border-none bg-transparent focus:ring-0 py-0.5 pl-1 pr-6 cursor-pointer text-gray-700 font-medium"
                                            >
                                                <option value="All">{__('Tous Projets')}</option>
                                                {projectOptions.map(p => (
                                                    <option key={p} value={p}>{p}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                            <Filter className="w-3.5 h-3.5 text-gray-400" />
                                            <select
                                                value={filterNature}
                                                onChange={(e) => applyPendingFilter(() => setFilterNature(e.target.value))}
                                                className="text-xs border-none bg-transparent focus:ring-0 py-0.5 pl-1 pr-6 cursor-pointer text-gray-700 font-medium"
                                            >
                                                <option value="All">{__('Toutes Natures')}</option>
                                                <option value="Achat">{__('Achats')}</option>
                                                <option value="Service">{__('Services')}</option>
                                            </select>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                            <AlertCircle className="w-3.5 h-3.5 text-gray-400" />
                                            <select
                                                value={filterUrgency}
                                                onChange={(e) => applyPendingFilter(() => setFilterUrgency(e.target.value))}
                                                className="text-xs border-none bg-transparent focus:ring-0 py-0.5 pl-1 pr-6 cursor-pointer text-gray-700 font-medium"
                                            >
                                                <option value="All">{__('Toutes Urgences')}</option>
                                                <option value="Urgent">{__('Urgents Uniquement')}</option>
                                                <option value="Normal">{__('Normaux')}</option>
                                            </select>
                                        </div>
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder={__('Recherche rapide...')}
                                                value={search}
                                                onChange={(e) => applyPendingFilter(() => setSearch(e.target.value))}
                                                className="pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D] w-52 bg-white transition-all shadow-sm"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {(search || filterProject !== 'All' || filterNature !== 'All' || filterUrgency !== 'All') && (
                                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                                        <span>
                                            {filteredRequisitions.length} {__('dossier(s) correspondant aux filtres')}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => applyPendingFilter(() => {
                                                setSearch('');
                                                setFilterProject('All');
                                                setFilterNature('All');
                                                setFilterUrgency('All');
                                            })}
                                            className="text-red-600 hover:underline font-bold"
                                        >
                                            {__('Réinitialiser les filtres')}
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                            <th className="px-4 py-3">{__('Numéro')}</th>
                                            <th className="px-4 py-3">{__('Demandeur')}</th>
                                            <th className="px-4 py-3">{__('Projet')}</th>
                                            <th className="px-4 py-3">{__('Observation')}</th>
                                            <th className="px-4 py-3 text-right">{__('Montant')}</th>
                                            <th className="px-4 py-3 text-center">{__('Urgence')}</th>
                                            <th className="px-4 py-3 text-right">{__('Actions')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                                        {pagedPending.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-10 text-center text-gray-400 italic">
                                                    {__('Aucun dossier en attente de visa du PAM.')}
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedPending.map((item) => (
                                                <tr key={item.id} className={`transition ${item.is_delayed ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-[#F9F9FF]'}`}>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        <div className="flex items-center gap-1.5">
                                                            {item.is_delayed && (
                                                                <AlertTriangle className="w-4 h-4 text-red-600 animate-pulse" aria-label="Délai de traitement dépassé (> 48h)" />
                                                            )}
                                                            <span className={`font-mono font-bold ${item.is_delayed ? 'text-red-700' : 'text-[#04326D]'}`}>
                                                                {item.numero}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        <p className="font-bold text-[#0B192C]">{item.initiateurNom}</p>
                                                        <p className="text-[10px] text-gray-400">{item.initiateurRole}</p>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-semibold text-gray-700">
                                                        {item.projet}
                                                    </td>
                                                    <td className="px-4 py-3.5 max-w-xs truncate" title={item.observation || ''}>
                                                        {item.observation || item.lignes.map(l => l.activite).join(', ')}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap text-[#0B192C]">
                                                        {money(item.montantTotal, item.devise)}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                        {item.is_urgent ? (
                                                            <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-black text-[9px] uppercase shadow-sm">
                                                                {__('URGENT')}
                                                            </span>
                                                        ) : (
                                                            <span className="text-gray-400 text-[10px] font-medium">{__('Normal')}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {item.canCorrect && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setCorrecting({
                                                                        id: item.id,
                                                                        numero: item.numero,
                                                                        nature: item.nature,
                                                                        devise: item.devise,
                                                                        caisse: item.caisseAttribuee || 'Caisse principale',
                                                                        observation: item.observation,
                                                                        motifRejet: item.motifRejet,
                                                                        lignes: item.lignes.map((line) => ({
                                                                            id: line.id,
                                                                            activite: line.activite,
                                                                            codeBudget: line.codeBudget,
                                                                            nature: line.nature,
                                                                            quantiteOuDuree: line.quantiteOuDuree,
                                                                            unite: line.unite,
                                                                            prixUnitaire: line.prixUnitaire,
                                                                        })),
                                                                    })}
                                                                    className="rounded border border-amber-600 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-50 transition"
                                                                >
                                                                    {__('Corriger')}
                                                                </button>
                                                            )}
                                                            {item.canDecide && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSelected(item);
                                                                        setRejecting(false);
                                                                        setRejectionReason('');
                                                                        setObservationApprobation('');
                                                                    }}
                                                                    className="px-2.5 py-1 bg-[#04326D] hover:bg-[#06428f] text-white rounded font-bold text-[11px] shadow-sm transition"
                                                                >
                                                                    {__('Examiner & Viser')}
                                                                </button>
                                                            )}
                                                            <div className="w-px h-4 bg-gray-300 mx-1" />
                                                            <IconButton
                                                                title="Aperçu avant impression (Paysage)"
                                                                onClick={() => handlePrintPreview(item)}
                                                                icon={<Printer className="w-4 h-4" />}
                                                            />
                                                            <IconButton
                                                                title="Télécharger le PDF"
                                                                onClick={() => handleDownloadPdf(item.id, item.numero)}
                                                                icon={<Download className="w-4 h-4" />}
                                                            />
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {filteredRequisitions.length > PAGE_SIZE && (
                                <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50/50 text-[11px]">
                                    <span className="text-gray-500">
                                        {__('Affichage')} {(pendingSafePage - 1) * PAGE_SIZE + 1}–{Math.min(pendingSafePage * PAGE_SIZE, filteredRequisitions.length)} {__('sur')} {filteredRequisitions.length}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={pendingSafePage <= 1}
                                            onClick={() => setPendingPage((p) => Math.max(1, p - 1))}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B2BED6] rounded bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-bold"
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5" />
                                            {__('Précédent')}
                                        </button>
                                        <span className="px-2 font-mono font-bold text-[#04326D]">
                                            {pendingSafePage} / {pendingTotalPages}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={pendingSafePage >= pendingTotalPages}
                                            onClick={() => setPendingPage((p) => Math.min(pendingTotalPages, p + 1))}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B2BED6] rounded bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-bold"
                                        >
                                            {__('Suivant')}
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* ===== ONGLET SUIVI GLOBAL ===== */}
                    {mainTab === 'tracking' && (
                        <>
                            <div className="p-4 border-b border-[#E2E8F0] bg-gray-50/30 space-y-3">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                                    <h2 className="text-sm font-bold text-[#0B192C] uppercase tracking-wider flex items-center gap-2">
                                        {__('Suivi Global des Réquisitions')}
                                        <span className="bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full text-[10px]">
                                            {filteredHistory.length}
                                        </span>
                                    </h2>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                            <FolderKanban className="w-3.5 h-3.5 text-gray-400" />
                                            <select
                                                value={historyProjectFilter}
                                                onChange={(e) => applyHistoryFilter(() => setHistoryProjectFilter(e.target.value))}
                                                className="text-xs border-none bg-transparent focus:ring-0 py-0.5 pl-1 pr-6 cursor-pointer text-gray-700 font-medium max-w-[160px]"
                                            >
                                                <option value="All">{__('Tous Projets')}</option>
                                                {historyProjectOptions.map(p => (
                                                    <option key={p} value={p}>{p}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                            <Filter className="w-3.5 h-3.5 text-gray-400" />
                                            <select
                                                value={historyStatusFilter}
                                                onChange={(e) => applyHistoryFilter(() => setHistoryStatusFilter(e.target.value))}
                                                className="text-xs border-none bg-transparent focus:ring-0 py-0.5 pl-1 pr-6 cursor-pointer text-gray-700 font-medium"
                                            >
                                                <option value="All">{__('Tous les statuts')}</option>
                                                <option value="En cours">{__('En cours de traitement')}</option>
                                                <option value="Finalisé">{__('Finalisés (PR Validé)')}</option>
                                                <option value="Rejeté">{__('Renvoyés / Rejetés')}</option>
                                            </select>
                                        </div>
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder={__('Rechercher...')}
                                                value={historySearch}
                                                onChange={(e) => applyHistoryFilter(() => setHistorySearch(e.target.value))}
                                                className="pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D] w-52 bg-white transition shadow-sm"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                        <span className="text-[11px] text-gray-500 font-semibold">{__('Du')}</span>
                                        <input
                                            type="date"
                                            value={historyDateFrom}
                                            onChange={(e) => applyHistoryFilter(() => setHistoryDateFrom(e.target.value))}
                                            className="text-xs border-none bg-transparent focus:ring-0 py-0.5 px-1 text-gray-700 font-medium"
                                        />
                                    </div>
                                    <div className="flex items-center gap-1.5 bg-white border border-[#B2BED6] rounded px-2 py-1">
                                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                        <span className="text-[11px] text-gray-500 font-semibold">{__('Au')}</span>
                                        <input
                                            type="date"
                                            value={historyDateTo}
                                            onChange={(e) => applyHistoryFilter(() => setHistoryDateTo(e.target.value))}
                                            className="text-xs border-none bg-transparent focus:ring-0 py-0.5 px-1 text-gray-700 font-medium"
                                        />
                                    </div>

                                    {(historySearch || historyStatusFilter !== 'All' || historyProjectFilter !== 'All' || historyDateFrom || historyDateTo) && (
                                        <button
                                            type="button"
                                            onClick={() => applyHistoryFilter(() => {
                                                setHistorySearch('');
                                                setHistoryStatusFilter('All');
                                                setHistoryProjectFilter('All');
                                                setHistoryDateFrom('');
                                                setHistoryDateTo('');
                                            })}
                                            className="text-[11px] text-red-600 hover:underline font-bold"
                                        >
                                            {__('Réinitialiser les filtres')}
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                            <th className="px-4 py-3">{__('Numéro')}</th>
                                            <th className="px-4 py-3">{__('Initiateur')}</th>
                                            <th className="px-4 py-3">{__('Projet')}</th>
                                            <th className="px-4 py-3 text-right">{__('Montant')}</th>
                                            <th className="px-4 py-3">{__('Statut')}</th>
                                            <th className="px-4 py-3 text-right">{__('Historique & PDF')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                                        {pagedHistory.map((item) => (
                                            <tr key={item.id} className="hover:bg-[#F9F9FF] transition">
                                                <td className="px-4 py-3 font-mono font-bold text-[#04326D]">{item.numero}</td>
                                                <td className="px-4 py-3 font-semibold">{item.initiateurNom}</td>
                                                <td className="px-4 py-3">{item.projet}</td>
                                                <td className="px-4 py-3 text-right font-mono font-bold">{money(item.montantTotal, item.devise)}</td>
                                                <td className="px-4 py-3">
                                                    <span className={`rounded px-2.5 py-1 text-[10px] font-bold border ${
                                                        item.statusCode.startsWith('returned_') || item.statusCode === 'rejetee'
                                                            ? 'bg-red-50 text-red-800 border-red-200'
                                                            : ['completed', 'decaisse', 'cloture'].includes(item.statusCode)
                                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                              : item.statusCode === 'archived_unprocessed'
                                                                ? 'bg-slate-100 text-slate-700 border-slate-300'
                                                                : 'bg-amber-50 text-amber-800 border-amber-200'
                                                    }`}>
                                                        {item.is_urgent ? `${__('URGENT')} · ` : ''}{item.statusLabel}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setHistorySelected(item)}
                                                            className="rounded border border-[#04326D] px-2.5 py-1 text-[11px] font-bold text-[#04326D] hover:bg-blue-50 transition"
                                                        >
                                                            {__('Consulter Visas')}
                                                        </button>
                                                        <div className="w-px h-4 bg-gray-300 mx-1" />
                                                        <IconButton
                                                            title="Télécharger le PDF"
                                                            onClick={() => handleDownloadPdf(item.id, item.numero)}
                                                            icon={<Download className="w-4 h-4" />}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        {pagedHistory.length === 0 && (
                                            <tr><td colSpan={6} className="py-8 text-center text-gray-400 italic">{__("Aucune réquisition dans le suivi selon vos critères.")}</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {filteredHistory.length > PAGE_SIZE && (
                                <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50/50 text-[11px]">
                                    <span className="text-gray-500">
                                        {__('Affichage')} {(historySafePage - 1) * PAGE_SIZE + 1}–{Math.min(historySafePage * PAGE_SIZE, filteredHistory.length)} {__('sur')} {filteredHistory.length}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={historySafePage <= 1}
                                            onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B2BED6] rounded bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-bold"
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5" />
                                            {__('Précédent')}
                                        </button>
                                        <span className="px-2 font-mono font-bold text-[#04326D]">
                                            {historySafePage} / {historyTotalPages}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={historySafePage >= historyTotalPages}
                                            onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B2BED6] rounded bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-bold"
                                        >
                                            {__('Suivant')}
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* --- SYNTHÈSE PAR PROJET (toujours visible sous les onglets) --- */}
                {projectsStats.length > 0 && (
                    <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                        <div className="p-3 border-b border-[#E2E8F0] bg-gray-50 flex justify-between items-center">
                            <h3 className="text-xs font-bold text-[#0B192C] uppercase flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-[#04326D]" />
                                {__('Synthèse par Projet')}
                            </h3>
                            <span className="text-[10px] text-gray-500 font-semibold">{projectsStats.length} {__('projets')}</span>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#0B192C] text-white text-[9px] uppercase font-bold sticky top-0 z-10">
                                    <tr>
                                        <th className="px-3 py-2">{__('Projet')}</th>
                                        <th className="px-3 py-2 text-center">{__('Dossiers')}</th>
                                        <th className="px-3 py-2 text-center">{__('À Viser')}</th>
                                        <th className="px-3 py-2 text-right">{__('Total USD')}</th>
                                        <th className="px-3 py-2 text-right">{__('Total FC')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 text-gray-700 text-[11px]">
                                    {projectsStats.map((p) => (
                                        <tr key={p.id} className="hover:bg-gray-50">
                                            <td className="px-3 py-2 font-bold text-[#04326D] truncate max-w-[180px]" title={p.name}>
                                                {p.name}
                                            </td>
                                            <td className="px-3 py-2 text-center">{p.count}</td>
                                            <td className="px-3 py-2 text-center">
                                                {p.en_attente_pam > 0 ? (
                                                    <span className="bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                                        {p.en_attente_pam}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">0</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono font-bold">{money(p.total_usd, 'USD')}</td>
                                            <td className="px-3 py-2 text-right font-mono font-bold">{money(p.total_fc, 'FC')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* MODALE D'EXAMEN ET VISA ADMINISTRATIF PAM */}
            {selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in no-print">
                    <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white border border-[#B2BED6] shadow-2xl rounded p-6 space-y-5 animate-slide-down">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] uppercase font-bold text-[#F58F20] tracking-wider flex items-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    {__('VISA 4 : EXAMEN & CONTRÔLE ADMINISTRATIF (PAM)')}
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1">
                                    {__('Réquisition N°')} {selected.numero} ({selected.nature})
                                </h2>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                    {__('Initiée par')} <strong className="text-gray-800">{selected.initiateurNom}</strong> • {__('Projet :')} {selected.projet} • {__('Date :')} {selected.dateSoumission}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelected(null)}
                                className="text-gray-400 hover:text-gray-600 font-bold leading-none transition"
                                aria-label={__('Fermer')}
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        {selected.observation && (
                            <div className="p-3 bg-amber-50 border-l-4 border-[#F58F20] text-xs text-gray-800 rounded-r shadow-sm">
                                <strong>{__('Observation / Contexte :')}</strong> {selected.observation}
                            </div>
                        )}

                        {selected.derniere_observation && (
                            <div className="p-3 bg-blue-50 border-l-4 border-[#04326D] text-xs text-gray-800 rounded-r shadow-sm">
                                <strong>{__('Dernière remarque enregistrée :')}</strong> {selected.derniere_observation}
                            </div>
                        )}

                        <div>
                            <h3 className="text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-2">
                                {__('Articles & Devis Attachés (Conformité Administrative)')}
                            </h3>
                            <div className="border border-[#B2BED6] rounded overflow-hidden shadow-sm">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-[#0B192C] text-white font-bold tracking-wider uppercase text-[10px]">
                                        <tr>
                                            <th className="p-2.5">{__('Désignation')}</th>
                                            <th className="p-2.5">{__('Code Budget (MP)')}</th>
                                            <th className="p-2.5 text-right">{__('Qté/Durée')}</th>
                                            <th className="p-2.5 text-right">{__('Prix Unitaire')}</th>
                                            <th className="p-2.5 text-right">{__('Total')}</th>
                                            <th className="p-2.5">{__('Pièces Jointes')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 text-gray-700">
                                        {selected.lignes.map((line) => (
                                            <tr key={line.id} className="hover:bg-gray-50 transition">
                                                <td className="p-2.5 font-medium">{line.activite}</td>
                                                <td className="p-2.5 font-mono font-bold text-[#04326D]">
                                                    {line.codeAllocation || line.codeBudget || '—'}
                                                </td>
                                                <td className="p-2.5 text-right">{line.quantiteOuDuree} {line.unite}</td>
                                                <td className="p-2.5 text-right">{money(line.prixUnitaire, selected.devise)}</td>
                                                <td className="p-2.5 text-right font-bold text-[#0B192C]">{money(line.total, selected.devise)}</td>
                                                <td className="p-2.5">
                                                    {line.justificatifs.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {line.justificatifs.map(f => (
                                                                <div key={f.id} className="bg-blue-50 text-[#04326D] px-2 py-1 rounded text-[10px] flex items-center justify-between border border-blue-100">
                                                                    <span className="truncate max-w-[120px] font-semibold" title={f.description}>{f.nom}</span>
                                                                    {f.fileUrl && (
                                                                        <a href={f.fileUrl} target="_blank" rel="noreferrer" className="underline font-bold ml-2">
                                                                            {__('Ouvrir')}
                                                                        </a>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-400 italic text-[10px]">{__('Aucun justificatif')}</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-gray-50 font-bold border-t border-gray-200">
                                        <tr>
                                            <td colSpan={4} className="p-2.5 text-right uppercase tracking-wider text-[10px] text-gray-500">{__('Montant Total Général :')}</td>
                                            <td className="p-2.5 text-right text-[#04326D] text-sm font-mono">
                                                {money(selected.montantTotal, selected.devise)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>

                        {selected.canDecide && (
                            <div className="border-t pt-4 space-y-3">
                                {!rejecting ? (
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                                {__('Observations du PAM (Optionnel lors de la validation) :')}
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={observationApprobation}
                                                onChange={(e) => setObservationApprobation(e.target.value)}
                                                placeholder="Ajouter une observation ou recommandation administrative pour la Direction Générale..."
                                                className="w-full border border-gray-300 rounded p-2 text-xs focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D]"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between pt-2">
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(true)}
                                                className="px-3.5 py-1.5 border border-red-300 text-red-600 hover:bg-red-50 rounded text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                                            >
                                                <Ban className="w-3.5 h-3.5" />
                                                {__('Rejeter / Renvoyer au Chef de Projet')}
                                            </button>

                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelected(null)}
                                                    className="px-4 py-1.5 border rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 transition shadow-sm"
                                                >
                                                    {__('Fermer')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleTriggerApprove}
                                                    className="px-4 py-1.5 bg-[#10B981] hover:bg-[#059669] text-white rounded text-xs font-bold shadow flex items-center gap-1.5 transition"
                                                >
                                                    <span>{__('Accorder Visa PAM')}</span>
                                                    <span>→</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-red-50 p-4 rounded border border-red-200 space-y-3 shadow-inner">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-xs font-bold text-red-800 uppercase flex items-center gap-1.5">
                                                <Ban className="w-3.5 h-3.5" /> {__('Motif du Rejet Administratif (Retour au Chef de Projet) *')}
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(false)}
                                                className="text-xs text-gray-500 hover:text-gray-800 font-semibold transition"
                                            >
                                                {__('Annuler')}
                                            </button>
                                        </div>
                                        <textarea
                                            rows={3}
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                            placeholder="Précisez obligatoirement le motif du rejet administratif qui sera transmis au Project Manager..."
                                            className="w-full border border-red-300 rounded p-2 text-xs focus:outline-none focus:ring-1 focus:ring-red-500 bg-white shadow-sm"
                                            required
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(false)}
                                                className="px-3 py-1.5 border border-red-200 rounded text-xs bg-white text-gray-700 hover:bg-gray-50 transition"
                                            >
                                                {__('Annuler')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleReject}
                                                disabled={processing || !rejectionReason.trim()}
                                                className="px-4 py-1.5 bg-[#DC2626] hover:bg-[#b91c1c] text-white rounded text-xs font-bold shadow transition disabled:opacity-50"
                                            >
                                                {processing ? __('Renvoi en cours...') : __('Confirmer le Rejet au Chef de Projet')}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODALE D'AUTHENTIFICATION MOT DE PASSE DU PAM */}
            {passwordModalOpen && selected && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 animate-fade-in no-print">
                    <div className="bg-white rounded border-2 border-[#04326D] shadow-2xl max-w-sm w-full p-6 space-y-4 animate-slide-down">
                        <div className="text-center border-b pb-3">
                            <div className="w-10 h-10 mx-auto rounded-full bg-blue-50 flex items-center justify-center mb-2 shadow-sm">
                                <Lock className="w-5 h-5 text-[#04326D]" />
                            </div>
                            <h3 className="text-[13px] font-black uppercase text-[#0B192C] tracking-wider">
                                {__('Visa Administratif du PAM')}
                            </h3>
                            <p className="text-[10px] text-gray-500 mt-1">
                                {__('Signataire :')} <strong>{user.name}</strong> {__('(PAM)')}
                            </p>
                        </div>

                        <form onSubmit={handleConfirmSignature} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold text-gray-700 mb-1.5">
                                    {__('Mot de passe pour signer le visa du PAM :')}
                                </label>
                                <input
                                    type="password"
                                    placeholder="••••••••"
                                    value={passwordSaisi}
                                    onChange={(e) => setPasswordSaisi(e.target.value)}
                                    className="w-full border border-gray-300 rounded p-2 text-sm tracking-widest text-center focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D] transition shadow-sm"
                                    autoFocus
                                    required
                                />
                            </div>

                            <p className="text-[10px] text-gray-500 leading-tight bg-gray-50 p-2 rounded border border-gray-100">
                                {__('Un certificat électronique unique sera apposé et la demande sera transmise à la Direction Générale pour approbation finale.')}
                            </p>

                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setPasswordModalOpen(false)}
                                    className="px-3.5 py-1.5 border border-gray-300 rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 transition shadow-sm"
                                >
                                    {__('Annuler')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-4 py-1.5 bg-[#10B981] hover:bg-[#059669] text-white font-bold text-xs rounded shadow transition disabled:opacity-50"
                                >
                                    {processing ? __('Signature...') : __('Signer & Valider')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {correcting && (
                <div className="no-print">
                    <RequisitionCorrectionForm
                        key={correcting.id}
                        requisition={correcting}
                        onClose={() => setCorrecting(null)}
                        onSuccess={() => {
                            setRequisitions((items) => items.filter((item) => item.id !== correcting.id));
                            setCorrecting(null);
                            setToast({
                                type: 'success',
                                message: `Réquisition ${correcting.numero} corrigée et resoumise avec succès.`,
                            });
                        }}
                    />
                </div>
            )}

            {historySelected && (
                <div
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 animate-fade-in no-print"
                    onClick={() => setHistorySelected(null)}
                >
                    <div
                        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded border border-[#B2BED6] bg-white p-6 shadow-2xl space-y-5 animate-slide-down"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <h2 className="text-base font-bold text-[#0B192C]">{__('Réquisition')} {historySelected.numero}</h2>
                                <p className="mt-1 text-xs text-gray-500">
                                    {__('Initiateur:')} <strong>{historySelected.initiateurNom}</strong> · {__('Projet:')} <strong>{historySelected.projet}</strong> · {__('Montant:')} <strong className="text-[#04326D] font-mono">{money(historySelected.montantTotal, historySelected.devise)}</strong>
                                </p>
                            </div>
                            <button type="button" onClick={() => setHistorySelected(null)} aria-label={__('Fermer')} className="text-gray-400 hover:text-gray-600 transition">
                                <X className="w-5 h-5" />
                            </button>
                        </header>
                        <div>
                            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#F58F20]">{__('Circuit d’approbation')}</h3>
                            <WorkflowStepper statusCode={historySelected.statusCode} isUrgent={historySelected.is_urgent} />
                        </div>
                        <div>
                            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#F58F20]">{__('Historique des visas électroniques')}</h3>
                            <SignatureHistory signatures={historySelected.signatures} />
                        </div>
                    </div>
                </div>
            )}

            {printRequisition && (
                <div id="bon-pasteur-print-zone">
                    <OfficialPrintSheet requisition={printRequisition} />
                </div>
            )}
        </AppLayout>
    );
}

function IconButton({ title, onClick, icon }: { title: string; onClick: () => void; icon: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={title}
            className="p-1.5 text-gray-500 hover:text-[#04326D] hover:bg-blue-50 rounded transition duration-200"
        >
            {icon}
        </button>
    );
}