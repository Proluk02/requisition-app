import { useState, useMemo } from 'react';
import { router } from '@inertiajs/react';
import { CalendarClock, CheckCircle2, XCircle, Send, Clock, LockOpen, X, History, Search, Filter } from 'lucide-react';

export interface SpecialSessionItem {
    id: string;
    project_id: string;
    project_name: string;
    requester_name: string;
    director_name?: string | null;
    finance_name?: string | null;
    status: 'pending_director' | 'director_approved' | 'active' | 'rejected' | 'closed';
    is_currently_active: boolean;
    reason: string;
    director_comment?: string | null;
    finance_comment?: string | null;
    allowed_target_month?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    created_at?: string | null;
}

export interface SubmissionWindowProp {
    is_normal_window: boolean;
    current_day: number;
    window_start_day: number;
    window_end_day: number;
    current_month: string;
    current_month_label: string;
    next_month: string;
    next_month_label: string;
    default_month: string;
    allowed_months: { value: string; label: string }[];
}

interface Props {
    mode: 'pm' | 'director' | 'finance';
    submissionWindow?: SubmissionWindowProp;
    sessions?: SpecialSessionItem[];
    projects?: { id: string; name: string }[];
    canProjectSubmitNow?: boolean;
}

const PAGE_SIZE = 10;

export default function SpecialSessionPanel({
    mode,
    submissionWindow,
    sessions = [],
    projects = [],
    canProjectSubmitNow = true,
}: Props) {
    const [requestModalOpen, setRequestModalOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [allowedMonth, setAllowedMonth] = useState(submissionWindow?.current_month ?? '');
    const [submitting, setSubmitting] = useState(false);

    // Finance : ouverture directe ou sur approbation DG
    const [openModalSession, setOpenModalSession] = useState<SpecialSessionItem | null>(null);
    const [directOpenModal, setDirectOpenModal] = useState(false);
    const [financeProjectId, setFinanceProjectId] = useState(projects[0]?.id ?? '');
    const [durationHours, setDurationHours] = useState('24');
    const [financeComment, setFinanceComment] = useState('');
    const [financeReason, setFinanceReason] = useState('');

    // UX : onglet actif + filtres historique
    const [activeTab, setActiveTab] = useState<'actions' | 'history'>('actions');
    const [historySearch, setHistorySearch] = useState('');
    const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'rejected' | 'closed' | 'expired'>('all');
    const [historyMonthFilter, setHistoryMonthFilter] = useState<string>('all');
    const [historyPage, setHistoryPage] = useState(1);
    const [showHistoryFilters, setShowHistoryFilters] = useState(false);

    const handlePmRequest = (e: React.FormEvent) => {
        e.preventDefault();
        if (!reason.trim()) return;
        setSubmitting(true);
        router.post(
            route('special-sessions.request'),
            {
                reason: reason.trim(),
                allowed_target_month: allowedMonth || undefined,
            },
            {
                preserveScroll: true,
                onFinish: () => setSubmitting(false),
                onSuccess: () => {
                    setRequestModalOpen(false);
                    setReason('');
                },
            }
        );
    };

    const handleDirectorDecision = (sessionId: string, decision: 'approve' | 'reject') => {
        const comment = decision === 'reject' ? window.prompt('Motif du refus (optionnel) :') ?? '' : '';
        router.patch(
            route('special-sessions.director-decision', sessionId),
            { decision, director_comment: comment || null },
            { preserveScroll: true }
        );
    };

    const handleFinanceOpen = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        router.post(
            route('special-sessions.open'),
            {
                session_id: openModalSession?.id ?? undefined,
                project_id: openModalSession ? undefined : financeProjectId,
                duration_hours: Number(durationHours) || 24,
                allowed_target_month: allowedMonth || undefined,
                reason: openModalSession ? undefined : financeReason.trim() || 'Ouverture sur instruction de la Direction',
                finance_comment: financeComment.trim() || undefined,
            },
            {
                preserveScroll: true,
                onFinish: () => setSubmitting(false),
                onSuccess: () => {
                    setOpenModalSession(null);
                    setDirectOpenModal(false);
                    setFinanceComment('');
                    setFinanceReason('');
                },
            }
        );
    };

    const handleFinanceClose = (sessionId: string) => {
        router.patch(route('special-sessions.close', sessionId), {}, { preserveScroll: true });
    };

    const statusBadge = (s: SpecialSessionItem) => {
        if (s.is_currently_active) {
            return <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">ACTIVE (jusqu&apos;au {s.ends_at})</span>;
        }
        switch (s.status) {
            case 'pending_director':
                return <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">En attente Directrice</span>;
            case 'director_approved':
                return <span className="px-2 py-0.5 rounded bg-blue-100 text-[#04326D] border border-blue-200 text-[10px] font-bold">Autorisée DG — Attente Finance</span>;
            case 'rejected':
                return <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold">Refusée</span>;
            default:
                return <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200 text-[10px] font-bold">Clôturée / Expirée</span>;
        }
    };

    const relevantSessions = mode === 'director'
        ? sessions.filter((s) => s.status === 'pending_director' || s.is_currently_active)
        : sessions;

    if (mode === 'director' && relevantSessions.length === 0) {
        return null;
    }

    // --- Classification des sessions ---
    const liveStatuses = new Set<SpecialSessionItem['status']>(['pending_director', 'director_approved']);
    const isLive = (s: SpecialSessionItem) => s.is_currently_active || liveStatuses.has(s.status);

    // Mode director : pending_director = action immédiate, le reste va dans l'historique
    const immediateSessions = mode === 'director'
        ? relevantSessions.filter((s) => s.status === 'pending_director')
        : [];

    const liveSessions = mode === 'director'
        ? relevantSessions.filter((s) => s.status !== 'pending_director')
        : relevantSessions.filter(isLive);

    const historySessions = mode === 'director'
        ? relevantSessions.filter((s) => s.status !== 'pending_director')
        : relevantSessions.filter((s) => !isLive(s));

    // --- Filtrage de l'historique ---
    const filteredHistory = useMemo(() => {
        return historySessions.filter((s) => {
            // Filtre statut
            if (historyStatusFilter !== 'all') {
                if (historyStatusFilter === 'expired') {
                    // Expirée = ni active, ni rejected, ni pending, ni director_approved
                    if (s.is_currently_active || s.status === 'rejected' || s.status === 'pending_director' || s.status === 'director_approved') {
                        return false;
                    }
                } else {
                    if (s.status !== historyStatusFilter) return false;
                    if (historyStatusFilter === 'closed' && s.is_currently_active) return false;
                }
            }
            // Filtre mois
            if (historyMonthFilter !== 'all' && s.allowed_target_month !== historyMonthFilter) {
                return false;
            }
            // Recherche texte
            if (historySearch.trim()) {
                const q = historySearch.trim().toLowerCase();
                const hay = `${s.project_name} ${s.requester_name} ${s.reason}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [historySessions, historyStatusFilter, historyMonthFilter, historySearch]);

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
    const safePage = Math.min(historyPage, totalPages);
    const pagedHistory = filteredHistory.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    // Reset page quand filtres changent
    const applyHistoryFilter = (updater: () => void) => {
        updater();
        setHistoryPage(1);
    };

    // Mois disponibles pour le filtre (dérivés des sessions)
    const availableMonths = useMemo(() => {
        const set = new Set<string>();
        historySessions.forEach((s) => {
            if (s.allowed_target_month) set.add(s.allowed_target_month);
        });
        return Array.from(set).sort();
    }, [historySessions]);

    const renderSessionRow = (s: SpecialSessionItem) => (
        <div key={s.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#0B192C]">{s.project_name}</strong>
                    {statusBadge(s)}
                    <span className="text-[10px] text-gray-400">par {s.requester_name} • {s.created_at}</span>
                </div>
                <p className="text-[11px] text-gray-600">{s.reason}</p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
                {mode === 'director' && s.status === 'pending_director' && (
                    <>
                        <button
                            type="button"
                            onClick={() => handleDirectorDecision(s.id, 'approve')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold transition"
                        >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Autoriser
                        </button>
                        <button
                            type="button"
                            onClick={() => handleDirectorDecision(s.id, 'reject')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[11px] font-bold transition"
                        >
                            <XCircle className="w-3.5 h-3.5" />
                            Refuser
                        </button>
                    </>
                )}

                {mode === 'finance' && (s.status === 'director_approved' || s.status === 'pending_director') && (
                    <button
                        type="button"
                        onClick={() => setOpenModalSession(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-[11px] font-bold transition"
                    >
                        <Clock className="w-3.5 h-3.5" />
                        Définir durée &amp; Ouvrir
                    </button>
                )}

                {mode === 'finance' && s.is_currently_active && (
                    <button
                        type="button"
                        onClick={() => handleFinanceClose(s.id)}
                        className="px-2.5 py-1 border border-red-300 text-red-700 hover:bg-red-50 rounded text-[11px] font-bold transition"
                    >
                        Clôturer
                    </button>
                )}
            </div>
        </div>
    );

    const renderHistoryBlock = (list: SpecialSessionItem[]) => {
        if (list.length === 0) {
            return (
                <p className="text-[11px] text-gray-500 italic py-2">
                    Aucune session dans l&apos;historique.
                </p>
            );
        }
        return (
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 text-xs pr-1">
                {list.map(renderSessionRow)}
            </div>
        );
    };

    return (
        <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2.5">
                <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#04326D]" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                        Fenêtre de Soumission (20 au 25) &amp; Sessions Spéciales
                    </h2>
                    {submissionWindow && (
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            submissionWindow.is_normal_window
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}>
                            {submissionWindow.is_normal_window
                                ? `Ouverte (Jour ${submissionWindow.current_day})`
                                : `Hors délai (Jour ${submissionWindow.current_day})`}
                        </span>
                    )}
                </div>

                {mode === 'pm' && !canProjectSubmitNow && (
                    <button
                        type="button"
                        onClick={() => setRequestModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F58F20] hover:bg-[#d97c18] text-white rounded text-xs font-bold shadow-sm transition"
                    >
                        <Send className="w-3.5 h-3.5" />
                        <span>Demander une Session Spéciale (Directrice)</span>
                    </button>
                )}

                {mode === 'finance' && (
                    <button
                        type="button"
                        onClick={() => setDirectOpenModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                    >
                        <LockOpen className="w-3.5 h-3.5" />
                        <span>Ouvrir une Session Spéciale</span>
                    </button>
                )}
            </div>

            {/* --- Mode director : actions immédiates --- */}
            {mode === 'director' && immediateSessions.length > 0 && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        <span>À traiter</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                            {immediateSessions.length}
                        </span>
                    </div>
                    <div className="divide-y divide-gray-100 text-xs">
                        {immediateSessions.map(renderSessionRow)}
                    </div>
                </div>
            )}

            {/* --- Mode pm/finance : onglets --- */}
            {mode !== 'director' && (
                <>
                    {relevantSessions.length === 0 ? (
                        <p className="text-[11px] text-gray-500 italic">
                            {mode === 'pm'
                                ? canProjectSubmitNow
                                    ? 'Les soumissions sont actuellement ouvertes pour votre projet.'
                                    : 'Aucune demande de session spéciale enregistrée pour ce projet.'
                                : 'Aucune demande ou session spéciale en cours.'}
                        </p>
                    ) : (
                        <>
                            {/* Barre d'onglets */}
                            <div className="flex items-center gap-1 border-b">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('actions')}
                                    className={`px-3 py-1.5 text-[11px] font-bold border-b-2 transition -mb-px ${
                                        activeTab === 'actions'
                                            ? 'border-[#04326D] text-[#04326D]'
                                            : 'border-transparent text-gray-500 hover:text-gray-700'
                                    }`}
                                >
                                    En cours
                                    {liveSessions.length > 0 && (
                                        <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-blue-50 text-[#04326D] border border-blue-200 text-[10px] leading-none">
                                            {liveSessions.length}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('history')}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold border-b-2 transition -mb-px ${
                                        activeTab === 'history'
                                            ? 'border-[#04326D] text-[#04326D]'
                                            : 'border-transparent text-gray-500 hover:text-gray-700'
                                    }`}
                                >
                                    <History className="w-3.5 h-3.5" />
                                    <span>Historique</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200 text-[10px] leading-none">
                                        {historySessions.length}
                                    </span>
                                </button>
                            </div>

                            {/* Onglet En cours */}
                            {activeTab === 'actions' && (
                                <div className="divide-y divide-gray-100 text-xs">
                                    {liveSessions.length === 0 ? (
                                        <p className="text-[11px] text-gray-500 italic py-2">
                                            Aucune session active. Consultez l&apos;historique pour les sessions passées.
                                        </p>
                                    ) : (
                                        liveSessions.map(renderSessionRow)
                                    )}
                                </div>
                            )}

                            {/* Onglet Historique */}
                            {activeTab === 'history' && (
                                <div className="space-y-2">
                                    {/* Barre recherche + toggle filtres */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1">
                                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={historySearch}
                                                onChange={(e) => applyHistoryFilter(() => setHistorySearch(e.target.value))}
                                                placeholder="Rechercher (projet, demandeur, motif)..."
                                                className="w-full pl-7 pr-2 py-1.5 border border-[#B2BED6] rounded text-[11px]"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowHistoryFilters((v) => !v)}
                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded text-[11px] font-bold transition ${
                                                showHistoryFilters
                                                    ? 'bg-[#04326D] text-white border-[#04326D]'
                                                    : 'bg-white text-gray-700 border-[#B2BED6] hover:bg-gray-50'
                                            }`}
                                        >
                                            <Filter className="w-3.5 h-3.5" />
                                            Filtres
                                        </button>
                                    </div>

                                    {/* Filtres avancés */}
                                    {showHistoryFilters && (
                                        <div className="flex flex-wrap items-center gap-2 p-2 bg-gray-50 border border-gray-200 rounded text-[11px]">
                                            <div className="flex items-center gap-1.5">
                                                <label className="font-bold text-gray-700">Statut :</label>
                                                <select
                                                    value={historyStatusFilter}
                                                    onChange={(e) => applyHistoryFilter(() => setHistoryStatusFilter(e.target.value as any))}
                                                    className="border border-[#B2BED6] rounded px-2 py-1 text-[11px] bg-white"
                                                >
                                                    <option value="all">Tous</option>
                                                    <option value="rejected">Refusées</option>
                                                    <option value="closed">Clôturées</option>
                                                    <option value="expired">Expirées</option>
                                                </select>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <label className="font-bold text-gray-700">Mois cible :</label>
                                                <select
                                                    value={historyMonthFilter}
                                                    onChange={(e) => applyHistoryFilter(() => setHistoryMonthFilter(e.target.value))}
                                                    className="border border-[#B2BED6] rounded px-2 py-1 text-[11px] bg-white"
                                                >
                                                    <option value="all">Tous</option>
                                                    {availableMonths.map((m) => (
                                                        <option key={m} value={m}>{m}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            {(historySearch || historyStatusFilter !== 'all' || historyMonthFilter !== 'all') && (
                                                <button
                                                    type="button"
                                                    onClick={() => applyHistoryFilter(() => {
                                                        setHistorySearch('');
                                                        setHistoryStatusFilter('all');
                                                        setHistoryMonthFilter('all');
                                                    })}
                                                    className="text-[11px] text-red-600 hover:underline font-bold ml-auto"
                                                >
                                                    Réinitialiser
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {/* Résultat filtré */}
                                    {renderHistoryBlock(pagedHistory)}

                                    {/* Pagination */}
                                    {filteredHistory.length > PAGE_SIZE && (
                                        <div className="flex items-center justify-between pt-2 border-t text-[11px]">
                                            <span className="text-gray-500">
                                                {filteredHistory.length} résultat{filteredHistory.length > 1 ? 's' : ''} — page {safePage}/{totalPages}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={safePage <= 1}
                                                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                                                    className="px-2 py-1 border rounded disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                                                >
                                                    Précédent
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={safePage >= totalPages}
                                                    onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                                                    className="px-2 py-1 border rounded disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                                                >
                                                    Suivant
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </>
            )}

            {/* --- Mode director : historique avec filtres (details) --- */}
            {mode === 'director' && liveSessions.length > 0 && (
                <details className="border-t pt-2 group">
                    <summary className="cursor-pointer select-none text-[11px] font-bold text-gray-600 hover:text-[#04326D] inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5" />
                        <span>Historique des sessions</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200 text-[10px] leading-none">
                            {liveSessions.length}
                        </span>
                    </summary>

                    <div className="mt-2 space-y-2">
                        {/* Recherche + filtres */}
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={historySearch}
                                    onChange={(e) => applyHistoryFilter(() => setHistorySearch(e.target.value))}
                                    placeholder="Rechercher..."
                                    className="w-full pl-7 pr-2 py-1.5 border border-[#B2BED6] rounded text-[11px]"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowHistoryFilters((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded text-[11px] font-bold transition ${
                                    showHistoryFilters
                                        ? 'bg-[#04326D] text-white border-[#04326D]'
                                        : 'bg-white text-gray-700 border-[#B2BED6] hover:bg-gray-50'
                                }`}
                            >
                                <Filter className="w-3.5 h-3.5" />
                                Filtres
                            </button>
                        </div>

                        {showHistoryFilters && (
                            <div className="flex flex-wrap items-center gap-2 p-2 bg-gray-50 border border-gray-200 rounded text-[11px]">
                                <div className="flex items-center gap-1.5">
                                    <label className="font-bold text-gray-700">Statut :</label>
                                    <select
                                        value={historyStatusFilter}
                                        onChange={(e) => applyHistoryFilter(() => setHistoryStatusFilter(e.target.value as any))}
                                        className="border border-[#B2BED6] rounded px-2 py-1 text-[11px] bg-white"
                                    >
                                        <option value="all">Tous</option>
                                        <option value="rejected">Refusées</option>
                                        <option value="closed">Clôturées</option>
                                        <option value="expired">Expirées</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <label className="font-bold text-gray-700">Mois cible :</label>
                                    <select
                                        value={historyMonthFilter}
                                        onChange={(e) => applyHistoryFilter(() => setHistoryMonthFilter(e.target.value))}
                                        className="border border-[#B2BED6] rounded px-2 py-1 text-[11px] bg-white"
                                    >
                                        <option value="all">Tous</option>
                                        {availableMonths.map((m) => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                {(historySearch || historyStatusFilter !== 'all' || historyMonthFilter !== 'all') && (
                                    <button
                                        type="button"
                                        onClick={() => applyHistoryFilter(() => {
                                            setHistorySearch('');
                                            setHistoryStatusFilter('all');
                                            setHistoryMonthFilter('all');
                                        })}
                                        className="text-[11px] text-red-600 hover:underline font-bold ml-auto"
                                    >
                                        Réinitialiser
                                    </button>
                                )}
                            </div>
                        )}

                        {renderHistoryBlock(pagedHistory)}

                        {filteredHistory.length > PAGE_SIZE && (
                            <div className="flex items-center justify-between pt-2 border-t text-[11px]">
                                <span className="text-gray-500">
                                    {filteredHistory.length} résultat{filteredHistory.length > 1 ? 's' : ''} — page {safePage}/{totalPages}
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={safePage <= 1}
                                        onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                                        className="px-2 py-1 border rounded disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                                    >
                                        Précédent
                                    </button>
                                    <button
                                        type="button"
                                        disabled={safePage >= totalPages}
                                        onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                                        className="px-2 py-1 border rounded disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                                    >
                                        Suivant
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </details>
            )}

            {/* Modale demande PM */}
            {requestModalOpen && (
                <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 p-4">
                    <form onSubmit={handlePmRequest} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-md w-full p-5 space-y-3 text-xs">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h3 className="font-bold text-[#0B192C] uppercase">Demande de Session Spéciale</h3>
                            <button type="button" onClick={() => setRequestModalOpen(false)}><X className="w-4 h-4 text-gray-400" /></button>
                        </div>
                        <p className="text-[11px] text-gray-600">
                            Un email sera envoyé à la Directrice. Dès son autorisation, les Finances ouvriront la session pour votre projet.
                        </p>
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Mois cible concerné</label>
                            <select
                                value={allowedMonth}
                                onChange={(e) => setAllowedMonth(e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs"
                            >
                                {(submissionWindow?.allowed_months ?? []).map((m) => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Motif du retard / Justification *</label>
                            <textarea
                                rows={3}
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="Expliquez pourquoi le projet doit soumettre hors délai (20-25)..."
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs"
                                required
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t">
                            <button type="button" onClick={() => setRequestModalOpen(false)} className="px-3 py-1.5 border rounded">Annuler</button>
                            <button type="submit" disabled={submitting} className="px-4 py-1.5 bg-[#F58F20] text-white rounded font-bold">
                                {submitting ? 'Envoi...' : 'Envoyer à la Directrice'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modale ouverture Finance */}
            {(openModalSession || directOpenModal) && (
                <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 p-4">
                    <form onSubmit={handleFinanceOpen} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-md w-full p-5 space-y-3 text-xs">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h3 className="font-bold text-[#0B192C] uppercase">
                                {openModalSession ? `Ouvrir Session — ${openModalSession.project_name}` : 'Ouvrir Session Spéciale (Finance)'}
                            </h3>
                            <button type="button" onClick={() => { setOpenModalSession(null); setDirectOpenModal(false); }}><X className="w-4 h-4 text-gray-400" /></button>
                        </div>

                        {!openModalSession && (
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Projet concerné *</label>
                                <select
                                    value={financeProjectId}
                                    onChange={(e) => setFinanceProjectId(e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 text-xs font-semibold"
                                    required
                                >
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Durée d&apos;ouverture (en heures) *</label>
                            <div className="flex gap-2 mb-1.5">
                                {['12', '24', '48', '72'].map((h) => (
                                    <button
                                        key={h}
                                        type="button"
                                        onClick={() => setDurationHours(h)}
                                        className={`px-2.5 py-1 rounded border text-[11px] font-bold ${durationHours === h ? 'bg-[#04326D] text-white border-[#04326D]' : 'bg-gray-50 text-gray-700'}`}
                                    >
                                        {h}h
                                    </button>
                                ))}
                            </div>
                            <input
                                type="number"
                                min="1"
                                max="720"
                                value={durationHours}
                                onChange={(e) => setDurationHours(e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs font-mono font-bold"
                                required
                            />
                        </div>

                        {!openModalSession && (
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Motif / Autorisation DG</label>
                                <input
                                    type="text"
                                    value={financeReason}
                                    onChange={(e) => setFinanceReason(e.target.value)}
                                    placeholder="Ex : Accord verbal de la Directrice..."
                                    className="w-full border border-[#B2BED6] rounded p-2 text-xs"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Note Finance (Optionnel)</label>
                            <input
                                type="text"
                                value={financeComment}
                                onChange={(e) => setFinanceComment(e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t">
                            <button type="button" onClick={() => { setOpenModalSession(null); setDirectOpenModal(false); }} className="px-3 py-1.5 border rounded">Annuler</button>
                            <button type="submit" disabled={submitting} className="px-4 py-1.5 bg-[#04326D] text-white rounded font-bold">
                                {submitting ? 'Ouverture...' : 'Activer la Session'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}