import { useState, useMemo, useRef, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import RequisitionCorrectionForm, { type RequisitionCorrectionData } from '@/Components/RequisitionCorrectionForm';
import SpecialSessionPanel, { type SpecialSessionItem, type SubmissionWindowProp } from '@/Components/SpecialSessionPanel';
import { PageProps } from '@/types';
import {
    convertToLineCurrency,
    evaluateArticlesBudget,
    normalizeCurrency,
    type ExchangeRateInfo,
} from '@/lib/currency';
import {
    ShieldCheck,
    Plus,
    Eye,
    X,
    AlertCircle,
    CheckCircle2,
    PieChart,
    BarChart3,
    Search,
    Check,
    UserCheck,
    LayoutTemplate,
    AlertTriangle,
    Layers,
    Trash2,
    MapPin,
    Download,
    Pencil,
    Clock,
    Coins,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface Signature {
    role: string;
    nom: string;
    action: string;
    commentaire?: string;
    date: string;
    code: string;
    hash: string;
}

interface Justificatif {
    id: string;
    date: string;
    description: string;
    montant: number;
    scan: string;
    fileUrl: string | null;
}

interface SplitItem {
    code_allocation: string;
    montant: number;
}

interface LigneDemande {
    id: string;
    activite: string;
    codeAllBudget: string;
    code_allocation?: string;
    libelleAllocation: string;
    nature: string;
    quantiteOuDuree: number;
    unite: string;
    frais: number;
    total: number;
    budget_solde_actuel?: number | null;
    splits?: SplitItem[];
    justif: Justificatif[];
}

interface RequisitionMP {
    id: string;
    user_id: string;
    numero: string;
    projet: string;
    project_id?: string;
    initiateurNom: string;
    initiateurRole: string;
    initiateurSite?: string;
    nature: 'Achat' | 'Service';
    devise: 'USD' | 'FC' | 'EUR';
    montantTotal: number;
    caisseSouhaitee: string;
    caisseAttribuee?: string;
    observation?: string;
    derniere_observation?: string | null;
    motifRejet?: string | null;
    is_urgent: boolean;
    is_delayed?: boolean;
    statut: string;
    statusCode: string;
    statusLabel: string;
    canDecide: boolean;
    canCorrect: boolean;
    canEdit?: boolean;
    financeReturned: boolean;
    needsCorrection: boolean;
    dateSoumission: string;
    payment_request_id?: string | null;
    payment_request_voucher?: string | null;
    payment_request_locked?: boolean;
    signatures: Signature[];
    lignes: LigneDemande[];
}

interface CashRegisterOption {
    id: string;
    name: string;
    devise: string;
}

interface BudgetLineOption {
    id: string;
    project_id?: string;
    code: string;
    libelle: string;
    normalizedCode: string;
    solde: number;
    devise: string;
    budget_initial: number;
}

interface PmStats {
    budget_total_usd: number;
    budget_solde_usd: number;
    budget_consomme_usd: number;
    budget_total_fc: number;
    budget_solde_fc: number;
    budget_consomme_fc: number;
    req_en_attente: number;
    req_validees: number;
    req_a_corriger: number;
}

const money = (amount: number, currency: string) =>
    `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;

const roundNum = (num: number) => Math.round(num * 100) / 100;

function PmBudgetLinePicker({
    currentCode,
    projectId,
    budgetLines,
    lineTotal,
    devise,
    activeRate,
    onSelectCode,
}: {
    currentCode: string;
    projectId?: string;
    budgetLines: BudgetLineOption[];
    lineTotal: number;
    devise: string;
    activeRate?: ExchangeRateInfo | null;
    onSelectCode: (code: string) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState(currentCode);
    const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setSearchTerm(currentCode);
    }, [currentCode]);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const width = Math.max(rect.width, 320);
        const left = Math.min(rect.left, Math.max(8, window.innerWidth - width - 16));
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < 240 && rect.top > 260 ? Math.max(8, rect.top - 250) : rect.bottom + 4;
        setCoords({ top, left, width });
    };

    useEffect(() => {
        if (!isOpen) return;
        updatePosition();
        const handleReposition = () => updatePosition();
        window.addEventListener('scroll', handleReposition, true);
        window.addEventListener('resize', handleReposition);
        return () => {
            window.removeEventListener('scroll', handleReposition, true);
            window.removeEventListener('resize', handleReposition);
        };
    }, [isOpen]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node;
            if (
                containerRef.current &&
                !containerRef.current.contains(target) &&
                (!dropdownRef.current || !dropdownRef.current.contains(target))
            ) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const matchingLines = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return budgetLines.filter((b) => {
            if (projectId && b.project_id && b.project_id !== projectId) return false;
            if (!q) return true;
            return b.code.toLowerCase().includes(q) || b.libelle.toLowerCase().includes(q);
        });
    }, [budgetLines, projectId, searchTerm]);

    const activeLine = useMemo(() => {
        const norm = currentCode.trim().toLowerCase();
        return budgetLines.find(
            (l) => l.normalizedCode === norm && (!projectId || !l.project_id || l.project_id === projectId)
        ) || null;
    }, [budgetLines, currentCode, projectId]);

    const lineDevise = activeLine?.devise || 'EUR';
    const conversion = activeLine
        ? convertToLineCurrency(lineTotal, devise, lineDevise, activeRate)
        : { converted: null, error: null };

    const soldeRestant = activeLine && conversion.converted !== null ? roundNum(activeLine.solde - conversion.converted) : null;
    const isOverdraft = soldeRestant !== null && soldeRestant < -0.01;
    const isDiffCurrency = activeLine && normalizeCurrency(devise) !== normalizeCurrency(lineDevise);

    return (
        <div ref={containerRef} className="relative w-full space-y-1">
            <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                    type="text"
                    placeholder="Tapez (ex: 2.2)..."
                    value={searchTerm}
                    onFocus={() => {
                        updatePosition();
                        setIsOpen(true);
                    }}
                    onChange={(e) => {
                        setSearchTerm(e.target.value);
                        onSelectCode(e.target.value);
                        updatePosition();
                        setIsOpen(true);
                    }}
                    className="w-full pl-7 pr-6 border border-[#04326D] rounded p-1.5 text-xs font-mono font-bold text-[#04326D] bg-white focus:outline-none focus:ring-1 focus:ring-[#04326D]"
                    required
                />
                {searchTerm && (
                    <button
                        type="button"
                        onClick={() => {
                            setSearchTerm('');
                            onSelectCode('');
                            updatePosition();
                            setIsOpen(true);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                        <X className="w-3 h-3" />
                    </button>
                )}
            </div>

            {isOpen && coords && matchingLines.length > 0 && (
                <div
                    ref={dropdownRef}
                    style={{ position: 'fixed', top: coords.top, left: coords.left, width: coords.width }}
                    className="bg-white border-2 border-[#04326D] rounded shadow-2xl z-[9999] max-h-60 overflow-y-auto divide-y text-xs"
                >
                    {matchingLines.map((sug) => {
                        const conv = convertToLineCurrency(lineTotal, devise, sug.devise || 'EUR', activeRate);
                        const isEnough = conv.converted !== null ? sug.solde + 0.01 >= conv.converted : false;
                        return (
                            <button
                                key={sug.id}
                                type="button"
                                onClick={() => {
                                    setSearchTerm(sug.code);
                                    onSelectCode(sug.code);
                                    setIsOpen(false);
                                }}
                                className="w-full p-2.5 text-left hover:bg-blue-50 flex flex-col justify-between transition"
                            >
                                <div className="flex items-center justify-between mb-1 gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-mono font-black text-[#04326D] text-[13px]">{sug.code}</span>
                                        {sug.code === currentCode && <Check className="w-3 h-3 text-[#04326D]" />}
                                    </div>
                                    <span className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                                        conv.error ? 'bg-amber-100 text-amber-800' : isEnough ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-800'
                                    }`}>
                                        Solde: {sug.solde.toLocaleString()} {sug.devise}
                                    </span>
                                </div>
                                <span className="text-[11px] text-slate-700 font-medium break-words leading-tight">
                                    {sug.libelle}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {activeLine && (
                <div className="p-1.5 rounded bg-slate-50 border border-slate-200 text-[10.5px] space-y-0.5">
                    <p className="font-semibold text-slate-800 line-clamp-1" title={activeLine.libelle}>
                        {activeLine.libelle}
                    </p>
                    {isDiffCurrency && conversion.converted !== null && (
                        <p className="text-[10px] text-[#04326D] font-mono">
                            Équiv. ligne : <strong>{money(conversion.converted, lineDevise)}</strong>
                        </p>
                    )}
                    <div className="flex items-center justify-between text-slate-600 pt-0.5 border-t border-slate-200">
                        <span>Solde : <strong className="font-mono">{money(activeLine.solde, lineDevise)}</strong></span>
                        {conversion.error ? (
                            <span className="text-red-700 font-bold">⚠️ Taux manquant</span>
                        ) : (
                            <span className={isOverdraft ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                                {isOverdraft ? `⚠️ Déficit : ${money(Math.abs(soldeRestant!), lineDevise)}` : `✓ Reste : ${money(soldeRestant ?? 0, lineDevise)}`}
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ProjectManagerDashboard({
    requisitions = [],
    cashRegisters = [],
    budgetLines = [],
    submissionWindow,
    canProjectSubmitNow,
    specialSessions,
    pmStats = {
        budget_total_usd: 0,
        budget_solde_usd: 0,
        budget_consomme_usd: 0,
        budget_total_fc: 0,
        budget_solde_fc: 0,
        budget_consomme_fc: 0,
        req_en_attente: 0,
        req_validees: 0,
        req_a_corriger: 0,
    },
    projectUsers = [],
}: {
    requisitions?: RequisitionMP[];
    cashRegisters?: CashRegisterOption[];
    budgetLines?: BudgetLineOption[];
    pmStats?: PmStats;
    projectUsers?: { id: string; name: string; email: string }[];
    submissionWindow?: SubmissionWindowProp;
    canProjectSubmitNow?: boolean;
    specialSessions?: SpecialSessionItem[];
}) {
    const { __ } = useTranslation();
    const { auth, activeExchangeRate } = usePage<
        PageProps & { activeExchangeRate?: ExchangeRateInfo | null }
    >().props;
    const user = auth.user;

    const [demandes, setDemandes] = useState<RequisitionMP[]>(requisitions);
    // Onglet principal : 'pending' (En attente d'approbation / action PM) | 'validated' (Toutes les réquisitions validées)
    const [activeTab, setActiveTab] = useState<'pending' | 'validated'>('pending');

    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatut, setFilterStatut] = useState<string>('all');
    const [filterUserId, setFilterUserId] = useState<string>('all');
    const [filterSite, setFilterSite] = useState<string>('all');

    const [selectedReq, setSelectedReq] = useState<RequisitionMP | null>(null);
    const [directorPreviewReq, setDirectorPreviewReq] = useState<RequisitionMP | null>(null);
    const [caisseChoisie, setCaisseChoisie] = useState<string>('');
    const [modeRejet, setModeRejet] = useState<boolean>(false);
    const [motifRejet, setMotifRejet] = useState<string>('');
    const [observationPM, setObservationPM] = useState<string>('');

    const [editedArticles, setEditedArticles] = useState<LigneDemande[]>([]);

    const [splitModalIdx, setSplitModalIdx] = useState<number | null>(null);
    const [splitDraft, setSplitDraft] = useState<SplitItem[]>([]);
    const [splitModalError, setSplitModalError] = useState<string | null>(null);

    const [passwordModalOpen, setPasswordModalOpen] = useState<boolean>(false);
    const [passwordSaisi, setPasswordSaisi] = useState<string>('');
    const [signingLoading, setSigningLoading] = useState<boolean>(false);
    const [pinError, setPinError] = useState<string | null>(null);

    const [editingReq, setEditingReq] = useState<RequisitionCorrectionData | null>(null);

    const [toast, setToast] = useState<{
        type: 'success' | 'error';
        message: string;
    } | null>(null);

    useEffect(() => {
        setDemandes(requisitions);
    }, [requisitions]);

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 5000);
    };

    const siteStats = useMemo(() => {
        const map = new Map<string, { count: number; pending: number }>();
        demandes.forEach(d => {
            const site = d.initiateurSite || 'Général';
            if (!map.has(site)) map.set(site, { count: 0, pending: 0 });
            const st = map.get(site)!;
            st.count++;
            if (d.statut === 'en_attente_mp') st.pending++;
        });
        return Array.from(map.entries()).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.pending - a.pending);
    }, [demandes]);

    // Réquisitions nécessitant une action immédiate du Manager de Projet
    const pendingActionList = useMemo(() => {
        return demandes.filter((d) => {
            const isServicePrAction = d.nature?.toLowerCase() === 'service' && ['ready_for_payment_request', 'pr_draft'].includes(d.statusCode);
            return d.canDecide || d.canCorrect || d.statut === 'en_attente_mp' || isServicePrAction;
        });
    }, [demandes]);

    const validatedList = useMemo(() => {
        const pendingIds = new Set(pendingActionList.map((d) => d.id));
        return demandes.filter((d) => !pendingIds.has(d.id));
    }, [demandes, pendingActionList]);

    const demandesFiltrees = useMemo(() => {
        const base = activeTab === 'pending' ? pendingActionList : validatedList;
        const q = searchQuery.toLowerCase().trim();

        return base.filter((d) => {
            if (activeTab === 'validated' && filterStatut !== 'all') {
                if (filterStatut === 'valide_mp' && d.statut !== 'valide_mp') return false;
                if (filterStatut === 'archive' && d.statut !== 'archive') return false;
                if (filterStatut === 'completed' && !['completed', 'decaisse', 'cloture'].includes(d.statusCode)) return false;
            }
            if (filterUserId !== 'all' && d.user_id !== filterUserId) return false;
            if (filterSite !== 'all' && (d.initiateurSite || 'Général') !== filterSite) return false;

            if (q) {
                const matchNum = d.numero.toLowerCase().includes(q);
                const matchUser = d.initiateurNom.toLowerCase().includes(q);
                const matchObs = d.observation?.toLowerCase().includes(q) ?? false;
                if (!matchNum && !matchUser && !matchObs) return false;
            }

            return true;
        });
    }, [activeTab, pendingActionList, validatedList, filterStatut, filterUserId, filterSite, searchQuery]);

    const donutData = useMemo(() => {
        const total = pmStats.req_en_attente + pmStats.req_validees + pmStats.req_a_corriger || 1;
        const pctValidees = Math.round((pmStats.req_validees / total) * 100);
        return { total, pctValidees, isEmpty: total === 1 && pmStats.req_validees === 0 && pmStats.req_en_attente === 0 };
    }, [pmStats]);

    const gaugeData = useMemo(() => {
        const total = pmStats.budget_total_usd || 1;
        const pctConsomme = Math.min(100, Math.round((pmStats.budget_consomme_usd / total) * 100));
        const pctRestant = 100 - pctConsomme;
        return { pctConsomme, pctRestant, isEmpty: pmStats.budget_total_usd === 0 };
    }, [pmStats]);

    const handleOuvrirArbitrage = (req: RequisitionMP) => {
        setSelectedReq(req);
        setSplitModalIdx(null);
        const requestedRegister = req.caisseAttribuee || req.caisseSouhaitee;
        setCaisseChoisie(
            cashRegisters.some((register) => register.name === requestedRegister)
                ? requestedRegister
                : cashRegisters[0]?.name ?? ''
        );
        setModeRejet(false);
        setMotifRejet('');
        setObservationPM('');

        setEditedArticles(
            req.lignes.map((l) => ({
                ...l,
                splits: l.splits ? [...l.splits] : [],
            }))
        );
    };

    const updateArticleField = (index: number, field: keyof LigneDemande, value: any) => {
        setEditedArticles((prev) => {
            const next = [...prev];
            (next[index] as any)[field] = value;
            if (field === 'quantiteOuDuree' || field === 'frais') {
                next[index].total = roundNum(Number(next[index].quantiteOuDuree) * Number(next[index].frais));
            }
            return next;
        });
    };

    const openSplitModal = (artIndex: number) => {
        const art = editedArticles[artIndex];
        if (!art) return;
        const currentCode = art.codeAllBudget || '';
        if (art.splits && art.splits.length > 0) {
            setSplitDraft(art.splits.map((s) => ({ ...s })));
        } else {
            setSplitDraft([
                { code_allocation: currentCode, montant: art.total },
                { code_allocation: '', montant: 0 },
            ]);
        }
        setSplitModalError(null);
        setSplitModalIdx(artIndex);
    };

    const addDraftSplitRow = () => {
        if (splitModalIdx === null) return;
        const targetTotal = editedArticles[splitModalIdx]?.total ?? 0;
        const sumSoFar = splitDraft.reduce((acc, s) => acc + (Number(s.montant) || 0), 0);
        const remaining = Math.max(0, roundNum(targetTotal - sumSoFar));
        setSplitDraft((prev) => [...prev, { code_allocation: '', montant: remaining }]);
        setSplitModalError(null);
    };

    const removeDraftSplitRow = (spIdx: number) => {
        setSplitDraft((prev) => prev.filter((_, i) => i !== spIdx));
        setSplitModalError(null);
    };

    const updateDraftSplitRow = (spIdx: number, field: 'code_allocation' | 'montant', val: any) => {
        setSplitDraft((prev) => {
            const next = [...prev];
            next[spIdx] = {
                ...next[spIdx],
                [field]: field === 'montant' ? (parseFloat(val) || 0) : val,
            };
            return next;
        });
        setSplitModalError(null);
    };

    const fillRemainingOnRow = (spIdx: number) => {
        if (splitModalIdx === null) return;
        const targetTotal = editedArticles[splitModalIdx]?.total ?? 0;
        const othersSum = splitDraft.reduce((acc, s, idx) => idx === spIdx ? acc : acc + (Number(s.montant) || 0), 0);
        const remaining = Math.max(0, roundNum(targetTotal - othersSum));
        updateDraftSplitRow(spIdx, 'montant', remaining);
    };

    const applySplitModal = () => {
        if (splitModalIdx === null || !selectedReq) return;
        const art = editedArticles[splitModalIdx];
        const cleaned = splitDraft.filter((s) => s.code_allocation.trim() !== '' || s.montant > 0);

        if (cleaned.length === 0) {
            updateArticleField(splitModalIdx, 'splits', []);
            setSplitModalIdx(null);
            return;
        }
        if (cleaned.some((s) => !s.code_allocation.trim())) {
            setSplitModalError('Veuillez sélectionner un code budgétaire pour chaque ligne de ventilation.');
            return;
        }
        if (cleaned.some((s) => Number(s.montant) <= 0)) {
            setSplitModalError('Chaque montant ventilé doit être strictement supérieur à 0.');
            return;
        }

        const sum = roundNum(cleaned.reduce((acc, s) => acc + Number(s.montant), 0));
        if (Math.abs(sum - art.total) > 0.05) {
            setSplitModalError(
                `La somme ventilée (${money(sum, selectedReq.devise)}) doit être exactement égale au total de la ligne (${money(art.total, selectedReq.devise)}).`
            );
            return;
        }

        setEditedArticles((prev) => {
            const next = [...prev];
            next[splitModalIdx] = {
                ...next[splitModalIdx],
                splits: cleaned,
                codeAllBudget: cleaned[0].code_allocation,
            };
            return next;
        });
        setSplitModalIdx(null);
        setSplitModalError(null);
    };

    const clearSplitsOnLine = (artIndex: number) => {
        updateArticleField(artIndex, 'splits', []);
        if (splitModalIdx === artIndex) setSplitModalIdx(null);
    };

    const totalGeneralCalcule = useMemo(
        () => editedArticles.reduce((acc, a) => acc + a.total, 0),
        [editedArticles]
    );

    const budgetEval = useMemo(() => {
        if (!selectedReq) {
            return { hasOverdraft: false, rateError: null as string | null, byCode: {} as Record<string, any> };
        }
        return evaluateArticlesBudget(
            editedArticles.map((l) => ({
                total: l.total,
                code: l.codeAllBudget || '',
                splits: l.splits,
            })),
            selectedReq.devise,
            budgetLines,
            selectedReq.project_id,
            activeExchangeRate
        );
    }, [selectedReq, editedArticles, budgetLines, activeExchangeRate]);

    const hasDepassement = budgetEval.hasOverdraft;
    const hasRateError = Boolean(budgetEval.rateError);

    const handleDeclencherApprobation = () => {
        if (!selectedReq) return;

        for (const art of editedArticles) {
            if (art.splits && art.splits.length > 0) {
                const sum = roundNum(art.splits.reduce((acc, s) => acc + s.montant, 0));
                if (Math.abs(sum - art.total) > 0.05) {
                    showToast('error', `Erreur de ventilation sur « ${art.activite} » : La somme (${sum} ${selectedReq.devise}) doit égaler le total (${art.total} ${selectedReq.devise}).`);
                    return;
                }
                if (art.splits.some((s) => !s.code_allocation.trim())) {
                    showToast('error', `Veuillez spécifier le code budgétaire pour chaque part ventilée sur « ${art.activite} ».`);
                    return;
                }
            } else if (!art.codeAllBudget?.trim()) {
                showToast('error', `Veuillez attribuer un code budgétaire valide à la ligne « ${art.activite} ».`);
                return;
            }
        }

        if (budgetEval.rateError) {
            showToast('error', budgetEval.rateError);
            return;
        }

        if (hasDepassement) {
            showToast('error', 'Blocage strict : Une ou plusieurs lignes dépassent le solde budgétaire disponible après conversion.');
            return;
        }

        setPasswordSaisi('');
        setPinError(null);
        setPasswordModalOpen(true);
    };

    const handleConfirmerSignature = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedReq || !passwordSaisi.trim() || hasDepassement || hasRateError) return;

        setSigningLoading(true);
        setPinError(null);

        router.patch(
            route('requisitions.manager-decision', selectedReq.id),
            {
                decision: 'approve',
                pin: passwordSaisi.trim(),
                password: passwordSaisi.trim(),
                observation: observationPM.trim() || null,
                caisse_decaissement: caisseChoisie,
                articles: editedArticles.map((art) => ({
                    id: art.id,
                    activite: art.activite,
                    quantiteOuDuree: art.quantiteOuDuree,
                    prixUnitaire: art.frais,
                    code_allocation: art.codeAllBudget || '',
                    splits: art.splits && art.splits.length > 0
                        ? art.splits.map((split) => ({
                            code_allocation: split.code_allocation,
                            montant: split.montant,
                        }))
                        : null,
                })),
            },
            {
                preserveScroll: true,
                onFinish: () => setSigningLoading(false),
                onSuccess: () => {
                    const num = selectedReq.numero;
                    setPasswordModalOpen(false);
                    showToast('success', `Visa MP apposé avec succès sur ${num}. Transmis aux Finances.`);
                    setSelectedReq(null);
                    setPasswordSaisi('');
                    setObservationPM('');
                },
                onError: (errors) => {
                    const message = (errors as any).pin || (errors as any).password || (errors as any).general || Object.values(errors)[0] || 'Code PIN ou erreur budgétaire.';
                    setPinError(message);
                    showToast('error', message);
                },
            }
        );
    };

    const handleRejeter = () => {
        if (!selectedReq) return;
        if (!motifRejet.trim()) {
            showToast('error', 'Veuillez obligatoirement spécifier le motif du rejet.');
            return;
        }

        router.patch(
            route('requisitions.manager-decision', selectedReq.id),
            {
                decision: 'reject',
                password: 'skip',
                pin: 'skip',
                motif_rejet: motifRejet.trim(),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    const num = selectedReq.numero;
                    showToast('error', `Réquisition ${num} retournée à l'initiateur pour correction.`);
                    setSelectedReq(null);
                    setModeRejet(false);
                    setMotifRejet('');
                },
            }
        );
    };

    const openEditModal = (req: RequisitionMP) => {
        setEditingReq({
            id: req.id,
            numero: req.numero,
            project_id: req.project_id,
            nature: req.nature,
            devise: req.devise,
            caisse: req.caisseAttribuee || req.caisseSouhaitee,
            observation: req.observation ?? null,
            motifRejet: req.motifRejet,
            lignes: req.lignes.map((line) => ({
                id: line.id,
                activite: line.activite,
                codeBudget: line.code_allocation || line.codeAllBudget,
                nature: line.nature,
                quantiteOuDuree: line.quantiteOuDuree,
                unite: line.unite,
                prixUnitaire: line.frais,
            })),
        });
    };

    const activeSplitLine = splitModalIdx !== null ? editedArticles[splitModalIdx] : null;
    const splitDraftSum = useMemo(
        () => roundNum(splitDraft.reduce((acc, s) => acc + (Number(s.montant) || 0), 0)),
        [splitDraft]
    );
    const splitRemaining = activeSplitLine ? roundNum(activeSplitLine.total - splitDraftSum) : 0;

    return (
        <AppLayout>
            <Head title={__('Validation Manager de Projet')} />

            {toast && (
                <div className={`fixed bottom-4 right-4 left-4 sm:left-auto z-[90] p-3.5 rounded-lg shadow-lg border flex items-center gap-3 text-xs font-semibold ${toast.type === 'success' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-red-600 text-white border-red-700'}`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                    <p className="flex-1">{toast.message}</p>
                    <button onClick={() => setToast(null)} className="p-0.5 rounded hover:bg-white/20">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            <div className="space-y-5">
                <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-[#0B192C] flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-[#04326D]" />
                            <span>
                                Validation des Réquisitions — <span className="text-[#04326D]">{user.project?.name || 'Projet'}</span>
                            </span>
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                            <span>Manager : <strong className="text-[#0B192C]">{user.name}</strong></span>
                            {activeExchangeRate ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded text-[10.5px] font-mono text-emerald-800">
                                    <Coins className="w-3 h-3" />
                                    1 EUR = {activeExchangeRate.taux_eur_usd} USD · {activeExchangeRate.taux_eur_cdf.toLocaleString('fr-FR')} CDF
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded text-[10.5px] font-semibold text-amber-800">
                                    <AlertTriangle className="w-3 h-3" />
                                    Taux de change non configuré
                                </span>
                            )}
                        </div>
                    </div>

                    <Link
                        href={route('requisitions.create')}
                        className="inline-flex items-center justify-center gap-2 bg-[#04326D] hover:bg-[#06428f] text-white px-4 py-2 rounded-md text-xs font-bold shadow-sm transition"
                    >
                        <Plus className="w-4 h-4" strokeWidth={2.5} />
                        <span>{__('Initier Réquisition')}</span>
                    </Link>
                </header>

                <SpecialSessionPanel
                    mode="pm"
                    submissionWindow={submissionWindow}
                    sessions={specialSessions}
                    canProjectSubmitNow={canProjectSubmitNow}
                />

                {/* Statistiques */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex items-center gap-5">
                        <div className="flex-1">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5 border-b border-slate-100 pb-2 mb-2.5">
                                <PieChart className="w-4 h-4 text-[#04326D]" />
                                <span>Statut des Opérations</span>
                            </h3>
                            <div className="space-y-1.5 text-[11px]">
                                <div className="flex justify-between"><span className="text-slate-600">En attente :</span><strong className="font-mono text-amber-700">{pmStats.req_en_attente}</strong></div>
                                <div className="flex justify-between"><span className="text-slate-600">Validées :</span><strong className="font-mono text-emerald-700">{pmStats.req_validees}</strong></div>
                                <div className="flex justify-between"><span className="text-slate-600">À Arbitrer :</span><strong className="font-mono text-red-700">{pmStats.req_a_corriger}</strong></div>
                            </div>
                        </div>
                        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                <path className={donutData.isEmpty ? 'text-slate-200' : 'text-amber-500'} strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                {!donutData.isEmpty && (
                                    <path className="text-emerald-500" strokeDasharray={`${donutData.pctValidees}, 100`} strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                )}
                            </svg>
                            <div className="absolute text-center">
                                <span className="text-xs font-bold font-mono text-[#0B192C]">{donutData.isEmpty ? '-' : `${donutData.pctValidees}%`}</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <BarChart3 className="w-4 h-4 text-emerald-700" />
                                <span>Exécution Budgétaire (USD)</span>
                            </h3>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                {pmStats.budget_total_fc.toLocaleString()} FC
                            </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                            <span className="text-slate-600">Consommation :</span>
                            <strong className="font-mono text-sm text-[#04326D]">{gaugeData.pctConsomme}%</strong>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex">
                            <div className={gaugeData.isEmpty ? 'bg-slate-300' : 'bg-emerald-500'} style={{ width: `${gaugeData.pctConsomme}%` }} />
                            <div className={gaugeData.isEmpty ? 'bg-slate-200' : 'bg-[#04326D]'} style={{ width: `${gaugeData.pctRestant}%` }} />
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[10px] text-center">
                            <div className="p-1.5 bg-slate-50 rounded"><span className="block text-slate-500">Initial</span><strong className="font-mono">${pmStats.budget_total_usd.toLocaleString()}</strong></div>
                            <div className="p-1.5 bg-emerald-50 rounded"><span className="block text-emerald-700">Engagé</span><strong className="font-mono text-emerald-900">${pmStats.budget_consomme_usd.toLocaleString()}</strong></div>
                            <div className="p-1.5 bg-blue-50 rounded"><span className="block text-[#04326D]">Solde</span><strong className="font-mono text-[#04326D]">${pmStats.budget_solde_usd.toLocaleString()}</strong></div>
                        </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex flex-col">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5 border-b border-slate-100 pb-2 mb-2">
                            <MapPin className="w-4 h-4 text-amber-600" />
                            <span>Dynamique des Sites</span>
                        </h3>
                        <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[105px]">
                            {siteStats.length === 0 ? (
                                <p className="text-[11px] text-slate-400 italic text-center py-4">Aucune donnée par site.</p>
                            ) : (
                                siteStats.map((st, i) => (
                                    <div key={i} className="flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-100 bg-slate-50 text-[11px]">
                                        <span className="font-semibold text-[#04326D] truncate max-w-[120px]">{st.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-slate-500 font-mono">{st.count} req.</span>
                                            {st.pending > 0 && (
                                                <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold font-mono">{st.pending} à viser</span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* ONGLETS PRINCIPAUX + LISTE RESPONSIVE */}
                <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 border-b border-slate-200 bg-slate-50/70">
                        <div className="flex items-center gap-1 -mb-px overflow-x-auto">
                            <button
                                type="button"
                                onClick={() => setActiveTab('pending')}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                                    activeTab === 'pending'
                                        ? 'border-amber-500 text-[#0B192C] bg-white rounded-t-md'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>En attente d’approbation</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono">
                                    {pendingActionList.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('validated')}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                                    activeTab === 'validated'
                                        ? 'border-[#04326D] text-[#04326D] bg-white rounded-t-md'
                                        : 'border-transparent text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Toutes les réquisitions validées</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-mono">
                                    {validatedList.length}
                                </span>
                            </button>
                        </div>

                        <span className="text-[11px] font-mono font-semibold text-slate-500 pb-2">
                            {demandesFiltrees.length} dossier(s)
                        </span>
                    </div>

                    {/* Filtres */}
                    <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white text-xs">
                        <div className="relative flex-1 min-w-[180px] sm:max-w-xs">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Rechercher N°, initiateur, motif..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full h-8 pl-8 pr-6 border border-slate-300 rounded-md text-xs bg-white focus:outline-none focus:border-[#04326D]"
                            />
                            {searchQuery && (
                                <button type="button" onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>

                        {activeTab === 'validated' && (
                            <select
                                value={filterStatut}
                                onChange={(e) => setFilterStatut(e.target.value)}
                                className="h-8 border border-slate-300 rounded-md px-2.5 text-xs bg-white text-slate-700 font-medium"
                            >
                                <option value="all">Tous statuts validés</option>
                                <option value="valide_mp">En cours (Finances / PAM / DG)</option>
                                <option value="completed">PR Validés / Terminés</option>
                                <option value="archive">Archivées (Mois expiré)</option>
                            </select>
                        )}

                        <select
                            value={filterSite}
                            onChange={(e) => setFilterSite(e.target.value)}
                            className="h-8 border border-slate-300 rounded-md px-2.5 text-xs bg-white text-slate-700 font-medium"
                        >
                            <option value="all">Tous les sites</option>
                            {siteStats.map((st, i) => (
                                <option key={i} value={st.name}>{st.name}</option>
                            ))}
                        </select>

                        {projectUsers.length > 0 && (
                            <div className="flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                                <select
                                    value={filterUserId}
                                    onChange={(e) => setFilterUserId(e.target.value)}
                                    className="h-8 border border-slate-300 rounded-md px-2.5 text-xs bg-white text-slate-700 font-medium"
                                >
                                    <option value="all">Tous les collaborateurs</option>
                                    {projectUsers.map((u) => (
                                        <option key={u.id} value={u.id}>{u.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* VUE MOBILE (CARTES) */}
                    <div className="md:hidden divide-y divide-slate-200">
                        {demandesFiltrees.length === 0 ? (
                            <div className="py-10 px-4 text-center text-xs text-slate-400 italic">
                                {activeTab === 'pending'
                                    ? 'Aucune réquisition en attente de votre action.'
                                    : 'Aucune réquisition trouvée pour ces filtres.'}
                            </div>
                        ) : (
                            demandesFiltrees.map((req) => {
                                const isDecidable = req.canDecide || req.statut === 'en_attente_mp';
                                const isService = req.nature?.toLowerCase() === 'service';

                                return (
                                    <div key={req.id} className={`p-4 space-y-2.5 ${req.is_delayed ? 'bg-red-50/70' : 'bg-white'}`}>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    {req.is_delayed && <AlertTriangle className="w-3.5 h-3.5 text-red-600" />}
                                                    <span className="font-mono font-bold text-xs text-[#04326D]">{req.numero}</span>
                                                    {req.is_urgent && <span className="bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold text-[9px] uppercase">URGENT</span>}
                                                </div>
                                                <p className="text-[11px] font-semibold text-slate-900 mt-0.5">{req.initiateurNom} · {req.initiateurSite || 'Général'}</p>
                                                <p className="text-[10.5px] text-slate-500">{req.nature} · {req.dateSoumission}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-mono font-bold text-xs text-slate-900">{money(req.montantTotal, req.devise)}</p>
                                                <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[9.5px] font-bold ${
                                                    req.canCorrect
                                                        ? 'bg-red-100 text-red-800'
                                                        : ['completed', 'decaisse', 'cloture'].includes(req.statusCode)
                                                          ? 'bg-emerald-100 text-emerald-800'
                                                          : 'bg-amber-100 text-amber-800'
                                                }`}>
                                                    {req.statusLabel}
                                                </span>
                                            </div>
                                        </div>

                                        {req.observation && (
                                            <p className="text-[11px] text-slate-600 line-clamp-2 bg-slate-50 p-2 rounded border border-slate-100">
                                                {req.observation}
                                            </p>
                                        )}

                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            {isService && req.statusCode === 'ready_for_payment_request' && (
                                                <Link href={route('payment-requests.create-from-requisition', req.id)} className="flex-1 h-8 px-2.5 bg-amber-600 text-white rounded text-[11px] font-bold inline-flex items-center justify-center">
                                                    Créer PR
                                                </Link>
                                            )}
                                            {isService && req.statusCode === 'pr_draft' && (
                                                <Link href={route('payment-requests.create-from-requisition', req.id)} className="flex-1 h-8 px-2.5 bg-amber-600 text-white rounded text-[11px] font-bold inline-flex items-center justify-center">
                                                    Brouillon PR
                                                </Link>
                                            )}
                                            {req.canCorrect && (
                                                <button type="button" onClick={() => openEditModal(req)} className="flex-1 h-8 px-2.5 border border-red-600 bg-red-50 text-red-700 rounded text-[11px] font-bold">
                                                    Corriger
                                                </button>
                                            )}
                                            <button type="button" onClick={() => setDirectorPreviewReq(req)} className="h-8 px-3 border border-slate-300 bg-white text-slate-700 rounded text-[11px] font-semibold">
                                                Détails
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOuvrirArbitrage(req)}
                                                className={`flex-1 h-8 px-3 rounded text-[11px] font-bold text-white ${isDecidable ? 'bg-[#04326D]' : 'bg-slate-700'}`}
                                            >
                                                {isDecidable ? 'Arbitrer & Viser' : 'Lignes'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* VUE DESKTOP (TABLEAU COMPACT) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="py-2.5 px-3.5">Numéro</th>
                                    <th className="py-2.5 px-3.5">Date</th>
                                    <th className="py-2.5 px-3.5">Initiateur &amp; Site</th>
                                    <th className="py-2.5 px-3.5">Nature</th>
                                    <th className="py-2.5 px-3.5">Observation</th>
                                    <th className="py-2.5 px-3.5 text-right">Montant</th>
                                    <th className="py-2.5 px-3.5 text-center">Urgence</th>
                                    <th className="py-2.5 px-3.5 text-center">Statut</th>
                                    <th className="py-2.5 px-3.5 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 text-slate-700">
                                {demandesFiltrees.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-10 text-center text-slate-400 italic">
                                            {activeTab === 'pending'
                                                ? 'Aucune réquisition en attente de votre approbation.'
                                                : 'Aucune réquisition trouvée pour ces filtres.'}
                                        </td>
                                    </tr>
                                ) : (
                                    demandesFiltrees.map((req) => {
                                        const isDecidable = req.canDecide || req.statut === 'en_attente_mp';
                                        const isService = req.nature?.toLowerCase() === 'service';

                                        return (
                                            <tr key={req.id} className={`transition ${req.is_delayed ? 'bg-red-50/70 hover:bg-red-100/70' : 'hover:bg-slate-50/80'}`}>
                                                <td className="py-2.5 px-3.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        {req.is_delayed && <AlertTriangle className="w-3.5 h-3.5 text-red-600 animate-pulse" />}
                                                        <span className={`font-mono font-bold ${req.is_delayed ? 'text-red-700' : 'text-[#04326D]'}`}>
                                                            {req.numero}
                                                        </span>
                                                    </div>
                                                    {req.payment_request_voucher && (
                                                        <span className="text-[10px] font-mono text-emerald-700 font-bold block mt-0.5">
                                                            PR: {req.payment_request_voucher}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-600">{req.dateSoumission}</td>
                                                <td className="py-2.5 px-3.5 whitespace-nowrap">
                                                    <p className="font-semibold text-[#0B192C]">{req.initiateurNom}</p>
                                                    <div className="flex items-center gap-1 text-[10px] text-slate-500">
                                                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                                                        <span className="truncate max-w-[120px]">{req.initiateurSite || 'Général'}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3.5 whitespace-nowrap font-semibold">{req.nature}</td>
                                                <td className="py-2.5 px-3.5 max-w-[200px]" title={req.observation}>
                                                    <p className="line-clamp-2 text-[11px] leading-snug text-slate-600">
                                                        {req.observation || '—'}
                                                    </p>
                                                </td>
                                                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                    {money(req.montantTotal, req.devise)}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                                    {req.is_urgent ? (
                                                        <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold text-[9.5px] uppercase">URGENT</span>
                                                    ) : (
                                                        <span className="text-slate-400 text-[10px]">Normal</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        req.canCorrect
                                                            ? 'bg-red-100 text-red-800'
                                                            : req.statut === 'archive'
                                                              ? 'bg-slate-200 text-slate-700'
                                                              : ['completed', 'decaisse', 'cloture'].includes(req.statusCode)
                                                                ? 'bg-emerald-100 text-emerald-800'
                                                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                    }`}>
                                                        {req.statusLabel}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {isService && req.statusCode === 'ready_for_payment_request' && (
                                                            <Link href={route('payment-requests.create-from-requisition', req.id)} className="px-2.5 py-1 bg-[#F58F20] hover:bg-[#d97c18] text-white rounded font-bold text-[11px]">
                                                                Créer PR
                                                            </Link>
                                                        )}
                                                        {isService && req.statusCode === 'pr_draft' && (
                                                            <Link href={route('payment-requests.create-from-requisition', req.id)} className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-[11px]">
                                                                Brouillon PR
                                                            </Link>
                                                        )}
                                                        {isService && req.statusCode === 'completed' && req.payment_request_id && (
                                                            <>
                                                                <Link href={route('payment-requests.show', req.payment_request_id)} className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold text-[11px]">
                                                                    Voir PR
                                                                </Link>
                                                                <a href={route('payment-requests.pdf', req.payment_request_id)} className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#04326D] text-white rounded font-bold text-[11px]">
                                                                    <Download className="w-3 h-3" /> PDF
                                                                </a>
                                                            </>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => setDirectorPreviewReq(req)}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold"
                                                            title="Détails & Visas"
                                                        >
                                                            <LayoutTemplate className="w-3.5 h-3.5 text-[#04326D]" />
                                                            <span className="hidden xl:inline">Détails</span>
                                                        </button>

                                                        {req.canCorrect && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(req)}
                                                                className="px-2.5 py-1 border border-red-600 bg-red-50 text-red-700 rounded font-bold text-[11px] hover:bg-red-100"
                                                            >
                                                                Corriger
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => handleOuvrirArbitrage(req)}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold text-[11px] text-white ${
                                                                isDecidable ? 'bg-[#04326D] hover:bg-[#06428f]' : 'bg-slate-700 hover:bg-slate-800'
                                                            }`}
                                                        >
                                                            {isDecidable ? <ShieldCheck className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                                            <span>{isDecidable ? 'Arbitrer & Viser' : 'Lignes'}</span>
                                                        </button>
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
            </div>

            {/* APERÇU VISAS & JUSTIFICATIFS */}
            {directorPreviewReq && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 sm:p-4">
                    <div className="bg-white rounded-lg border border-slate-200 shadow-2xl max-w-4xl w-full p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] bg-blue-100 text-[#04326D] font-bold uppercase px-2 py-0.5 rounded">
                                    Aperçu des Visas &amp; Historique
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1">
                                    Réquisition {directorPreviewReq.numero} ({directorPreviewReq.nature})
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Projet : <strong>{directorPreviewReq.projet}</strong> · Caisse : <strong>{directorPreviewReq.caisseAttribuee || directorPreviewReq.caisseSouhaitee}</strong>
                                </p>
                            </div>
                            <button onClick={() => setDirectorPreviewReq(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        <div className="space-y-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Chaîne des Visas</h3>
                            {directorPreviewReq.signatures.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">Aucune signature enregistrée.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {directorPreviewReq.signatures.map((sig, idx) => (
                                        <div key={idx} className="p-2.5 rounded border border-slate-200 bg-slate-50 text-[11px] space-y-1">
                                            <div className="flex justify-between"><span className="font-bold uppercase text-[#04326D]">{sig.role}</span><span className="text-[9px] text-slate-400 font-mono">{sig.date}</span></div>
                                            <p className="font-semibold text-slate-800">{sig.nom}</p>
                                            <p className="text-[10px] text-slate-500 font-mono truncate">{sig.code}</p>
                                            {sig.commentaire && <p className="text-[10px] italic text-slate-600 bg-white p-1 rounded border">« {sig.commentaire} »</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border border-slate-200">
                                <thead className="bg-[#0B192C] text-white">
                                    <tr>
                                        <th className="p-2">Désignation</th>
                                        <th className="p-2">Imputation</th>
                                        <th className="p-2 text-right">Total</th>
                                        <th className="p-2">Justificatifs</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-slate-700">
                                    {directorPreviewReq.lignes.map((l) => (
                                        <tr key={l.id}>
                                            <td className="p-2 font-medium max-w-[240px]"><p className="line-clamp-2">{l.activite}</p></td>
                                            <td className="p-2 font-mono text-[#04326D]">{l.code_allocation || l.codeAllBudget || '—'}</td>
                                            <td className="p-2 text-right font-mono font-bold whitespace-nowrap">{money(l.total, directorPreviewReq.devise)}</td>
                                            <td className="p-2">
                                                {l.justif?.length > 0 ? l.justif.map((f) => (
                                                    <div key={f.id} className="flex items-center justify-between gap-2 text-[10px] bg-blue-50 border border-blue-200 text-[#04326D] px-2 py-0.5 rounded mb-1">
                                                        <span className="truncate max-w-[120px]">{f.scan || f.description}</span>
                                                        {f.fileUrl && <a href={f.fileUrl} target="_blank" rel="noreferrer" className="underline font-bold">Ouvrir</a>}
                                                    </div>
                                                )) : <span className="text-slate-400 italic text-[10px]">Aucun</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex justify-end pt-3 border-t">
                            <button type="button" onClick={() => setDirectorPreviewReq(null)} className="px-4 py-2 bg-slate-800 text-white rounded text-xs font-semibold">
                                Fermer
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODALE ARBITRAGE & IMPUTATION */}
            {selectedReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 animate-fade-in">
                    <div
                        className="bg-white rounded-lg border border-slate-200 shadow-2xl max-w-[96vw] lg:max-w-7xl w-full p-4 sm:p-6 space-y-4 max-h-[95vh] flex flex-col overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="flex items-start justify-between border-b pb-3 shrink-0 gap-3">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] text-amber-700 font-bold uppercase tracking-wider">
                                        Étape 2 : Contrôle Opérationnel &amp; Attribution Budgétaire (Visa MP)
                                    </span>
                                    {activeExchangeRate && (
                                        <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                            1 EUR = {activeExchangeRate.taux_eur_usd} USD · {activeExchangeRate.taux_eur_cdf.toLocaleString('fr-FR')} CDF
                                        </span>
                                    )}
                                </div>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1">
                                    Réquisition N° {selectedReq.numero} ({selectedReq.nature})
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Initiateur : <strong>{selectedReq.initiateurNom}</strong> ({selectedReq.initiateurSite || 'Général'}) · Devise : <strong>{selectedReq.devise}</strong>
                                </p>
                            </div>
                            <button onClick={() => setSelectedReq(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        {budgetEval.rateError && (
                            <div className="p-3 bg-red-100 border border-red-400 rounded text-xs text-red-900 font-bold flex items-center gap-2 shrink-0">
                                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                                <span>{budgetEval.rateError}</span>
                            </div>
                        )}

                        {hasDepassement && (
                            <div className="p-3 bg-red-100 border-2 border-red-500 rounded text-xs text-red-900 font-bold flex items-center gap-2 shrink-0">
                                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
                                <span>
                                    BLOCAGE AUTOMATIQUE : Le crédit budgétaire disponible (après conversion en devise de la ligne) est dépassé.
                                </span>
                            </div>
                        )}

                        {selectedReq.motifRejet && (
                            <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900 shrink-0">
                                <strong>Motif du retour :</strong> {selectedReq.motifRejet}
                            </div>
                        )}

                        <div className="border border-slate-300 rounded overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead className="bg-[#0B192C] text-white font-bold">
                                    <tr>
                                        <th className="p-2.5 min-w-[160px]">Désignation</th>
                                        <th className="p-2.5 w-20 text-center">Qté/Durée</th>
                                        <th className="p-2.5 w-24 text-right">P.U ({selectedReq.devise})</th>
                                        <th className="p-2.5 w-28 text-right">Total ({selectedReq.devise})</th>
                                        <th className="p-2.5 min-w-[260px] max-w-[310px]">Imputation &amp; Ventilation</th>
                                        <th className="p-2.5 text-center whitespace-nowrap">Faisabilité</th>
                                        <th className="p-2.5 min-w-[140px]">Justificatifs</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-slate-700">
                                    {editedArticles.map((art, artIdx) => {
                                        const isDecidable = selectedReq.canDecide || selectedReq.statut === 'en_attente_mp';
                                        const hasSplits = Boolean(art.splits && art.splits.length > 0);
                                        const currentCode = art.codeAllBudget || '';
                                        const codeNorm = currentCode.trim().toLowerCase();
                                        const codeEval = codeNorm ? budgetEval.byCode[codeNorm] : undefined;

                                        const sumSplits = hasSplits ? roundNum(art.splits!.reduce((acc, s) => acc + s.montant, 0)) : 0;
                                        const splitDifference = hasSplits ? roundNum(art.total - sumSplits) : 0;
                                        const isSplitExact = hasSplits && Math.abs(splitDifference) <= 0.05;
                                        const splitOverdraft = hasSplits && art.splits!.some((s) => {
                                            const cn = s.code_allocation.trim().toLowerCase();
                                            return Boolean(cn && budgetEval.byCode[cn]?.isOverdraft);
                                        });
                                        const isRowOverdraft = (!hasSplits && Boolean(codeEval?.isOverdraft)) || splitOverdraft;

                                        return (
                                            <tr key={art.id} className={isRowOverdraft ? 'bg-red-50/70' : ''}>
                                                <td className="p-2.5 align-top">
                                                    {isDecidable ? (
                                                        <textarea
                                                            rows={2}
                                                            value={art.activite}
                                                            onChange={(e) => updateArticleField(artIdx, 'activite', e.target.value)}
                                                            className="w-full border border-slate-300 rounded p-1.5 text-xs font-medium resize-none"
                                                        />
                                                    ) : (
                                                        <span className="font-medium line-clamp-2" title={art.activite}>{art.activite}</span>
                                                    )}
                                                </td>
                                                <td className="p-2.5 align-top">
                                                    {isDecidable ? (
                                                        <input
                                                            type="number"
                                                            min="0.1"
                                                            step="any"
                                                            value={art.quantiteOuDuree}
                                                            onChange={(e) => updateArticleField(artIdx, 'quantiteOuDuree', parseFloat(e.target.value) || 0)}
                                                            className="w-full border border-slate-300 rounded p-1.5 text-xs text-center font-mono"
                                                            required
                                                        />
                                                    ) : (
                                                        <span className="font-mono">{art.quantiteOuDuree}</span>
                                                    )}
                                                </td>
                                                <td className="p-2.5 align-top">
                                                    {isDecidable ? (
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="any"
                                                            value={art.frais}
                                                            onChange={(e) => updateArticleField(artIdx, 'frais', parseFloat(e.target.value) || 0)}
                                                            className="w-full border border-slate-300 rounded p-1.5 text-xs text-right font-mono"
                                                            required
                                                        />
                                                    ) : (
                                                        <span className="font-mono text-right block">{money(art.frais, selectedReq.devise)}</span>
                                                    )}
                                                </td>
                                                <td className="p-2.5 align-top text-right font-mono font-bold text-[#0B192C] whitespace-nowrap">
                                                    {money(art.total, selectedReq.devise)}
                                                </td>
                                                <td className="p-2.5 align-top w-[280px]">
                                                    {!hasSplits ? (
                                                        <div className="space-y-1.5">
                                                            {isDecidable ? (
                                                                <>
                                                                    <PmBudgetLinePicker
                                                                        currentCode={currentCode}
                                                                        projectId={selectedReq.project_id}
                                                                        budgetLines={budgetLines}
                                                                        lineTotal={art.total}
                                                                        devise={selectedReq.devise}
                                                                        activeRate={activeExchangeRate}
                                                                        onSelectCode={(code) => updateArticleField(artIdx, 'codeAllBudget', code)}
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openSplitModal(artIdx)}
                                                                        className="w-full px-2.5 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded text-[11px] font-bold flex items-center justify-center gap-1.5"
                                                                    >
                                                                        <Layers className="w-3.5 h-3.5" />
                                                                        <span>Ventiler sur plusieurs codes</span>
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <div>
                                                                    <span className="font-mono font-bold text-[#04326D] block">{art.code_allocation || art.codeAllBudget}</span>
                                                                    <span className="text-[10px] text-slate-500 block truncate">{art.libelleAllocation}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="p-2 bg-purple-50/70 border border-purple-200 rounded space-y-1.5">
                                                            <div className="flex items-center justify-between text-[10.5px] font-bold">
                                                                <span className="text-purple-900">{art.splits!.length} codes</span>
                                                                <span className={isSplitExact ? 'text-emerald-700' : 'text-red-700'}>
                                                                    {isSplitExact ? '✓ Exact' : `⚠️ Écart ${money(splitDifference, selectedReq.devise)}`}
                                                                </span>
                                                            </div>
                                                            {art.splits!.map((s, spIdx) => (
                                                                <div key={spIdx} className="flex justify-between bg-white px-2 py-0.5 rounded border border-purple-100 text-[10.5px]">
                                                                    <span className="font-mono font-bold text-purple-800">{s.code_allocation}</span>
                                                                    <span className="font-mono font-semibold">{money(s.montant, selectedReq.devise)}</span>
                                                                </div>
                                                            ))}
                                                            {isDecidable && (
                                                                <div className="flex justify-between pt-1 border-t border-purple-200 text-[10.5px]">
                                                                    <button type="button" onClick={() => openSplitModal(artIdx)} className="font-bold text-purple-800 hover:underline inline-flex items-center gap-1">
                                                                        <Pencil className="w-3 h-3" /> Modifier
                                                                    </button>
                                                                    <button type="button" onClick={() => clearSplitsOnLine(artIdx)} className="text-red-600 font-semibold hover:underline">
                                                                        Supprimer
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-2.5 align-top text-center whitespace-nowrap">
                                                    {hasSplits ? (
                                                        splitOverdraft ? (
                                                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">Dépassement</span>
                                                        ) : isSplitExact ? (
                                                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Ventilé OK</span>
                                                        ) : (
                                                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Écart</span>
                                                        )
                                                    ) : !codeEval ? (
                                                        <span className="text-[10px] text-slate-400">À vérifier</span>
                                                    ) : codeEval.rateError ? (
                                                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">Taux absent</span>
                                                    ) : codeEval.isOverdraft ? (
                                                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">Dépassement</span>
                                                    ) : (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Solde suffisant</span>
                                                    )}
                                                </td>
                                                <td className="p-2.5 align-top">
                                                    {art.justif?.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {art.justif.map((f) => (
                                                                <div key={f.id} className="flex items-center justify-between gap-1 text-[10px] bg-blue-50 border border-blue-200 text-[#04326D] px-2 py-0.5 rounded">
                                                                    <span className="truncate max-w-[95px]">{f.scan || f.description}</span>
                                                                    {f.fileUrl && <a href={f.fileUrl} target="_blank" rel="noreferrer" className="underline font-bold shrink-0">Voir</a>}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : <span className="text-slate-400 italic text-[10px]">Aucun</span>}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot className="bg-slate-50 font-bold border-t">
                                    <tr>
                                        <td colSpan={3} className="p-2.5 text-right uppercase">Total Calculé :</td>
                                        <td className="p-2.5 text-right font-mono text-base text-[#04326D]">
                                            {money(totalGeneralCalcule, selectedReq.devise)}
                                        </td>
                                        <td colSpan={3} />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {(selectedReq.canDecide || selectedReq.statut === 'en_attente_mp') && (
                            <div className="border-t pt-4 space-y-3 shrink-0">
                                {!modeRejet ? (
                                    <>
                                        <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs space-y-1">
                                            <label className="block font-bold text-[#04326D] uppercase text-[11px]">
                                                Caisse / Source de Paiement Ciblée *
                                            </label>
                                            <select
                                                value={caisseChoisie}
                                                onChange={(e) => setCaisseChoisie(e.target.value)}
                                                className="w-full border border-slate-300 rounded p-2 text-xs font-semibold bg-white"
                                                required
                                            >
                                                {cashRegisters.map((c) => (
                                                    <option key={c.id} value={c.name}>{c.name} ({c.devise})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                Observation / Commentaire du PM (Optionnel) :
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={observationPM}
                                                onChange={(e) => setObservationPM(e.target.value)}
                                                placeholder="Ajouter une observation pour les Finances, le PAM et la Direction..."
                                                className="w-full border border-slate-300 rounded p-2 text-xs"
                                            />
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                            <button type="button" onClick={() => setModeRejet(true)} className="px-3 py-2 border border-red-300 text-red-600 rounded text-xs font-bold hover:bg-red-50">
                                                Renvoyer à l’initiateur (Rejet)
                                            </button>

                                            <div className="flex gap-2">
                                                <button type="button" onClick={() => setSelectedReq(null)} className="px-3 py-2 border rounded text-xs font-semibold text-slate-600">
                                                    Fermer
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleDeclencherApprobation}
                                                    disabled={!caisseChoisie || hasDepassement || hasRateError}
                                                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-white rounded text-xs font-bold shadow ${
                                                        !caisseChoisie || hasDepassement || hasRateError
                                                            ? 'bg-slate-400 cursor-not-allowed opacity-60'
                                                            : 'bg-[#04326D] hover:bg-[#06428f]'
                                                    }`}
                                                >
                                                    <ShieldCheck className="w-4 h-4" />
                                                    <span>
                                                        {hasRateError
                                                            ? 'Taux de change requis'
                                                            : hasDepassement
                                                              ? 'Validation Bloquée (Dépassement)'
                                                              : 'Enregistrer, Ventiler & Viser aux Finances'}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="p-4 bg-red-50 border border-red-200 rounded space-y-3 text-xs">
                                        <h4 className="font-bold text-red-800 uppercase">Motif du Rejet (Obligatoire pour l'initiateur) *</h4>
                                        <textarea rows={3} value={motifRejet} onChange={(e) => setMotifRejet(e.target.value)} className="w-full border border-red-300 rounded p-2 text-xs bg-white" required />
                                        <div className="flex justify-end gap-2">
                                            <button type="button" onClick={() => setModeRejet(false)} className="px-3 py-1.5 border rounded bg-white">Annuler</button>
                                            <button type="button" onClick={handleRejeter} disabled={!motifRejet.trim()} className="px-4 py-1.5 bg-red-600 text-white rounded font-bold disabled:opacity-50">
                                                Confirmer le Renvoi à l’Initiateur
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODALE DÉDIÉE À LA VENTILATION */}
            {selectedReq && activeSplitLine && splitModalIdx !== null && (
                <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-3 sm:p-4">
                    <div className="bg-white rounded-lg border-2 border-purple-700 shadow-2xl max-w-2xl w-full p-4 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
                        <div className="flex items-start justify-between border-b pb-3 shrink-0">
                            <div>
                                <span className="text-[10px] font-bold uppercase text-purple-700">Ventilation Multi-Codes Budgétaires</span>
                                <h3 className="text-sm font-bold text-[#0B192C] mt-1">{activeSplitLine.activite}</h3>
                            </div>
                            <button type="button" onClick={() => setSplitModalIdx(null)}><X className="w-5 h-5 text-slate-400" /></button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 border rounded p-3 text-xs shrink-0">
                            <div><span className="text-[10px] uppercase font-bold text-slate-500 block">Total</span><strong className="font-mono">{money(activeSplitLine.total, selectedReq.devise)}</strong></div>
                            <div><span className="text-[10px] uppercase font-bold text-slate-500 block">Ventilé</span><strong className="font-mono text-purple-800">{money(splitDraftSum, selectedReq.devise)}</strong></div>
                            <div><span className="text-[10px] uppercase font-bold text-slate-500 block">Reste</span><strong className={`font-mono ${Math.abs(splitRemaining) <= 0.05 ? 'text-emerald-700' : 'text-amber-700'}`}>{money(splitRemaining, selectedReq.devise)}</strong></div>
                        </div>

                        {splitModalError && <div className="p-2.5 bg-red-50 border border-red-300 text-red-800 rounded text-xs font-semibold">{splitModalError}</div>}

                        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                            {splitDraft.map((split, spIdx) => (
                                <div key={spIdx} className="p-3 bg-purple-50/40 border border-purple-200 rounded-md flex flex-col sm:flex-row gap-3">
                                    <div className="flex-1">
                                        <PmBudgetLinePicker
                                            currentCode={split.code_allocation}
                                            projectId={selectedReq.project_id}
                                            budgetLines={budgetLines}
                                            lineTotal={split.montant}
                                            devise={selectedReq.devise}
                                            activeRate={activeExchangeRate}
                                            onSelectCode={(code) => updateDraftSplitRow(spIdx, 'code_allocation', code)}
                                        />
                                    </div>
                                    <div className="sm:w-44 flex items-center gap-1">
                                        <input
                                            type="number"
                                            step="any"
                                            value={split.montant}
                                            onChange={(e) => updateDraftSplitRow(spIdx, 'montant', e.target.value)}
                                            className="w-full border border-purple-300 rounded px-2 py-1.5 text-xs font-mono font-bold text-right bg-white"
                                        />
                                        <button type="button" onClick={() => fillRemainingOnRow(spIdx)} className="px-2 py-1.5 bg-purple-100 text-purple-900 rounded text-[10px] font-bold">Reste</button>
                                        {splitDraft.length > 1 && (
                                            <button type="button" onClick={() => removeDraftSplitRow(spIdx)} className="p-1.5 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                                        )}
                                    </div>
                                </div>
                            ))}
                            <button type="button" onClick={addDraftSplitRow} className="w-full py-2 border border-dashed border-purple-300 text-purple-700 rounded text-xs font-bold hover:bg-purple-50">
                                + Ajouter un code
                            </button>
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 pt-3 border-t shrink-0">
                            <button type="button" onClick={() => clearSplitsOnLine(splitModalIdx)} className="px-3 py-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded">Annuler ventilation</button>
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setSplitModalIdx(null)} className="px-3 py-1.5 border rounded text-xs">Fermer</button>
                                <button type="button" onClick={applySplitModal} className="px-4 py-1.5 bg-purple-700 text-white rounded text-xs font-bold">Valider</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {passwordModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">
                    <div className="bg-white rounded-lg border-2 border-[#04326D] shadow-2xl max-w-sm w-full p-6 space-y-4">
                        <div className="text-center border-b pb-3">
                            <ShieldCheck className="w-8 h-8 text-[#04326D] mx-auto mb-1" />
                            <h3 className="text-sm font-bold uppercase text-[#0B192C]">Signature Certifiée du Visa MP</h3>
                            <p className="text-[11px] text-slate-500">Signataire : <strong>{user.name}</strong></p>
                        </div>
                        {pinError && <div className="p-2 bg-red-50 border border-red-300 text-red-800 rounded text-xs font-bold text-center">{pinError}</div>}
                        <form onSubmit={handleConfirmerSignature} className="space-y-3 text-xs">
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Code PIN personnel (ou mot de passe) *</label>
                                <input
                                    type="password"
                                    placeholder="••••"
                                    value={passwordSaisi}
                                    onChange={(e) => setPasswordSaisi(e.target.value)}
                                    className="w-full border border-slate-300 rounded p-2 text-xl font-mono text-center tracking-widest"
                                    autoFocus
                                    required
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button type="button" onClick={() => setPasswordModalOpen(false)} className="px-3 py-1.5 border rounded text-xs">Annuler</button>
                                <button type="submit" disabled={signingLoading || hasDepassement || hasRateError} className="px-4 py-1.5 bg-[#04326D] text-white rounded text-xs font-bold disabled:opacity-50">
                                    {signingLoading ? 'Signature...' : 'Signer & Transmettre aux Finances'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editingReq && (
                <RequisitionCorrectionForm
                    key={editingReq.id}
                    requisition={editingReq}
                    budgetLines={budgetLines}
                    onClose={() => setEditingReq(null)}
                    onSuccess={() => {
                        showToast('success', 'Réquisition corrigée et resoumise aux Finances.');
                        setEditingReq(null);
                        router.reload();
                    }}
                />
            )}
        </AppLayout>
    );
}