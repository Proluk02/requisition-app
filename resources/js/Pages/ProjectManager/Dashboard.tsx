import { useState, useMemo, useRef, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import RequisitionCorrectionForm, { type RequisitionCorrectionData } from '@/Components/RequisitionCorrectionForm';
import SpecialSessionPanel, { type SpecialSessionItem, type SubmissionWindowProp } from '@/Components/SpecialSessionPanel';
import { PageProps } from '@/types';
import {
    ShieldCheck,
    Plus,
    Eye,
    X,
    AlertCircle,
    CheckCircle2,
    Filter,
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

function PmBudgetLinePicker({
    currentCode,
    projectId,
    budgetLines,
    lineTotal,
    devise,
    onSelectCode,
}: {
    currentCode: string;
    projectId?: string;
    budgetLines: BudgetLineOption[];
    lineTotal: number;
    devise: string;
    onSelectCode: (code: string) => void;
}) {
    const { __ } = useTranslation();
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

    const soldeRestant = activeLine ? activeLine.solde - lineTotal : null;
    const isOverdraft = soldeRestant !== null && soldeRestant < 0;

    return (
        <div ref={containerRef} className="relative w-full space-y-1">
            <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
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
                    {matchingLines.map((sug) => (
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
                            <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-black text-[#04326D] text-[13px]">{sug.code}</span>
                                    {sug.code === currentCode && <Check className="w-3 h-3 text-[#04326D]" />}
                                </div>
                                <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                    {__('Solde:')} {sug.solde.toLocaleString()} {sug.devise}
                                </span>
                            </div>
                            <span className="text-[11px] text-gray-700 font-medium break-words leading-tight">
                                {sug.libelle}
                            </span>
                        </button>
                    ))}
                </div>
            )}

            {activeLine && (
                <div className="p-1.5 rounded bg-gray-50 border border-gray-200 text-[10.5px] space-y-0.5">
                    <p className="font-semibold text-gray-800 line-clamp-1" title={activeLine.libelle}>
                        {activeLine.libelle}
                    </p>
                    <div className="flex items-center justify-between text-gray-600 pt-0.5 border-t border-gray-200">
                        <span>Solde : <strong className="font-mono">{activeLine.solde.toLocaleString()} {activeLine.devise || devise}</strong></span>
                        <span className={isOverdraft ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {isOverdraft ? '⚠️ Dépassement' : '✓ Dispo'}
                        </span>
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
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [demandes, setDemandes] = useState<RequisitionMP[]>(requisitions);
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

    // Modale dédiée à la ventilation (splitting)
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

    const money = (amount: number, currency: string) =>
        `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${currency}`;

    useEffect(() => {
        setDemandes(requisitions);
    }, [requisitions]);

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 5000);
    };

    const getBudgetLineObject = (code: string, projectId?: string) => {
        if (!code.trim()) return null;
        const normalized = code.trim().toLowerCase();
        return budgetLines.find(
            (l) => l.normalizedCode === normalized && (!projectId || l.project_id === projectId)
        ) || null;
    };

    const siteStats = useMemo(() => {
        const map = new Map<string, { count: number; pending: number }>();
        demandes.forEach(d => {
            const site = d.initiateurSite || 'Général';
            if (!map.has(site)) {
                map.set(site, { count: 0, pending: 0 });
            }
            const st = map.get(site)!;
            st.count++;
            if (d.statut === 'en_attente_mp') st.pending++;
        });
        return Array.from(map.entries()).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.pending - a.pending);
    }, [demandes]);

    const demandesFiltrees = useMemo(() => {
        return demandes.filter((d) => {
            const matchStatut =
                filterStatut === 'all'
                    ? true
                    : filterStatut === 'a_corriger'
                      ? d.statut === 'a_corriger'
                      : d.statut === filterStatut;
            const matchUser = filterUserId === 'all' ? true : d.user_id === filterUserId;
            const matchSite = filterSite === 'all' ? true : (d.initiateurSite || 'Général') === filterSite;
            return matchStatut && matchUser && matchSite;
        });
    }, [demandes, filterStatut, filterUserId, filterSite]);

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

    const round = (num: number, decimals: number) => {
        return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
    };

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
                next[index].total = round(Number(next[index].quantiteOuDuree) * Number(next[index].frais), 2);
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
        const remaining = Math.max(0, round(targetTotal - sumSoFar, 2));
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
        const remaining = Math.max(0, round(targetTotal - othersSum, 2));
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

        const sum = round(cleaned.reduce((acc, s) => acc + Number(s.montant), 0), 2);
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
        if (splitModalIdx === artIndex) {
            setSplitModalIdx(null);
        }
    };

    const totalGeneralCalcule = useMemo(() => {
        return editedArticles.reduce((acc, a) => acc + a.total, 0);
    }, [editedArticles]);

    const hasDepassement = useMemo(() => {
        if (!selectedReq) return false;
        return editedArticles.some((ligne) => {
            if (ligne.splits && ligne.splits.length > 0) {
                return ligne.splits.some((s) => {
                    const bLine = getBudgetLineObject(s.code_allocation, selectedReq.project_id);
                    return bLine ? s.montant > bLine.solde : false;
                });
            }
            const code = ligne.codeAllBudget || '';
            const bLine = getBudgetLineObject(code, selectedReq.project_id);
            const solde = bLine ? bLine.solde : ligne.budget_solde_actuel;
            return solde !== null && solde !== undefined && ligne.total > solde;
        });
    }, [selectedReq, editedArticles, budgetLines]);

    const handleDeclencherApprobation = () => {
        if (!selectedReq) return;

        for (let i = 0; i < editedArticles.length; i++) {
            const art = editedArticles[i];
            if (art.splits && art.splits.length > 0) {
                const sum = round(art.splits.reduce((acc, s) => acc + s.montant, 0), 2);
                if (Math.abs(sum - art.total) > 0.05) {
                    showToast('error', `Erreur de ventilation sur « ${art.activite} » : La somme des sous-montants (${sum} ${selectedReq.devise}) doit égaler le total de la ligne (${art.total} ${selectedReq.devise}).`);
                    return;
                }
                const splitSansCode = art.splits.find((s) => !s.code_allocation.trim());
                if (splitSansCode) {
                    showToast('error', `Veuillez spécifier le code budgétaire pour chaque part ventilée sur « ${art.activite} ».`);
                    return;
                }
            } else if (!art.codeAllBudget?.trim()) {
                showToast('error', `Veuillez attribuer un code budgétaire valide à la ligne « ${art.activite} ».`);
                return;
            }
        }

        if (hasDepassement) {
            showToast('error', 'Blocage strict : Une ou plusieurs lignes dépassent le solde budgétaire disponible. Vous devez ajuster les montants ou rejeter la demande.');
            return;
        }

        setPasswordSaisi('');
        setPinError(null);
        setPasswordModalOpen(true);
    };

    const handleConfirmerSignature = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedReq || !passwordSaisi.trim()) return;

        if (hasDepassement) {
            setPinError('Approbation bloquée : dépassement du budget disponible constaté.');
            return;
        }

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
                    setPasswordModalOpen(false);
                    showToast('success', `Visa MP apposé avec succès sur ${selectedReq.numero}. Transmis aux Finances.`);
                    setSelectedReq(null);
                    setPasswordSaisi('');
                    setObservationPM('');
                    router.reload();
                },
                onError: (errors) => {
                    const message = (errors as any).pin || (errors as any).password || (errors as any).general || Object.values(errors)[0] || 'Code PIN ou mot de passe incorrect.';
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
                    showToast('error', `Réquisition ${selectedReq.numero} retournée à l'initiateur pour correction.`);
                    setSelectedReq(null);
                    setModeRejet(false);
                    setMotifRejet('');
                    router.reload();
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
        () => round(splitDraft.reduce((acc, s) => acc + (Number(s.montant) || 0), 0), 2),
        [splitDraft]
    );
    const splitRemaining = activeSplitLine ? round(activeSplitLine.total - splitDraftSum, 2) : 0;

    return (
        <AppLayout>
            <Head title={__('Validation Manager de Projet')} />

            {toast && (
                <div className={`fixed bottom-6 right-6 z-[90] p-4 rounded-lg shadow-modal border flex items-center gap-3 text-xs font-semibold ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <p>{toast.message}</p>
                    <button onClick={() => setToast(null)} className="ml-2 p-0.5 rounded hover:bg-white/20 transition">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5 mb-6">
                <div>
                    <h1 className="text-xl font-bold text-[#0B192C] flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-[#04326D]" />
                        {__('Validation des Réquisitions —')}{' '}
                        <span className="text-[#04326D]">{user.project?.name || 'Projet'}</span>
                    </h1>
                    <p className="text-xs text-gray-500 mt-1">
                        {__('Manager de Projet :')}{' '}<strong className="text-[#0B192C]">{user.name}</strong>{' '}
                        {__('• Contrôle analytique, correction, imputation budgétaire et Payment Requests (Services).')}
                    </p>
                </div>

                <Link
                    href={route('requisitions.create')}
                    className="inline-flex items-center gap-2 bg-[#04326D] hover:bg-[#06428f] text-white px-4 py-2.5 rounded text-xs font-bold shadow-sm transition"
                >
                    <Plus className="w-4 h-4" strokeWidth={2.5} />
                    <span>{__('Initier Réquisition')}</span>
                </Link>
            </div>

            <div className="mb-6">
                <SpecialSessionPanel
                    mode="pm"
                    submissionWindow={submissionWindow}
                    sessions={specialSessions}
                    canProjectSubmitNow={canProjectSubmitNow}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                <div className="bg-white border border-[#B2BED6] rounded p-5 shadow-sm space-y-3 flex items-center gap-6">
                    <div className="flex-1">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5 border-b pb-2 mb-3">
                            <PieChart className="w-4 h-4 text-[#04326D]" />
                            <span>{__('Statut des Opérations')}</span>
                        </h3>
                        <div className="space-y-2 text-[11px]">
                            <div className="flex justify-between items-center">
                                <span className="flex items-center gap-1.5 text-gray-600"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />{__('En attente (Arbitrage) :')}</span>
                                <strong className="font-mono text-amber-800">{pmStats.req_en_attente}</strong>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="flex items-center gap-1.5 text-gray-600"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />{__('Validées :')}</span>
                                <strong className="font-mono text-emerald-800">{pmStats.req_validees}</strong>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="flex items-center gap-1.5 text-gray-600"><span className="w-2.5 h-2.5 rounded-full bg-red-500" />{__('À Arbitrer / Corriger :')}</span>
                                <strong className="font-mono text-red-800">{pmStats.req_a_corriger}</strong>
                            </div>
                        </div>
                    </div>

                    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                            <path className={donutData.isEmpty ? 'text-gray-200' : 'text-amber-500'} strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            {!donutData.isEmpty && (
                                <path className="text-emerald-500 transition-all duration-700 ease-out" strokeDasharray={`${donutData.pctValidees}, 100`} strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            )}
                        </svg>
                        <div className="absolute text-center">
                            <span className="text-xs font-black font-mono text-[#0B192C] block">{donutData.isEmpty ? '-' : `${donutData.pctValidees}%`}</span>
                            <span className="text-[7px] font-bold uppercase text-gray-400 block -mt-0.5">{__('Validées')}</span>
                        </div>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b pb-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                            <BarChart3 className="w-4 h-4 text-emerald-700" />
                            <span>{__('Exécution Budgétaire (USD)')}</span>
                        </h3>
                        <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                            {pmStats.budget_total_fc.toLocaleString()} FC
                        </span>
                    </div>
                    <div className="space-y-3 pt-1 text-xs">
                        <div className="flex justify-between items-center text-[11px]">
                            <span className="text-gray-600">{__('Taux de consommation :')}</span>
                            <strong className="font-mono text-sm text-[#04326D]">{gaugeData.pctConsomme}%</strong>
                        </div>

                        <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden flex relative">
                            <div className={`${gaugeData.isEmpty ? 'bg-gray-300' : 'bg-emerald-500'} transition-all duration-700`} style={{ width: `${gaugeData.pctConsomme}%` }} title={`Consommé: ${gaugeData.pctConsomme}%`} />
                            <div className={`${gaugeData.isEmpty ? 'bg-gray-200' : 'bg-[#04326D]'} transition-all duration-700`} style={{ width: `${gaugeData.pctRestant}%` }} title={`Reste: ${gaugeData.pctRestant}%`} />
                        </div>

                        <div className="flex items-center gap-3 text-[10px]">
                            <div className="flex-1 p-2 bg-gray-50 border border-gray-100 rounded text-center">
                                <span className="block text-gray-500 mb-0.5">{__('Budget Initial')}</span>
                                <strong className="font-mono text-[#04326D]">${pmStats.budget_total_usd.toLocaleString()}</strong>
                            </div>
                            <div className="flex-1 p-2 bg-emerald-50 border border-emerald-100 rounded text-center">
                                <span className="block text-emerald-700 mb-0.5">{__('Engagé / Consommé')}</span>
                                <strong className="font-mono text-emerald-900">${pmStats.budget_consomme_usd.toLocaleString()}</strong>
                            </div>
                            <div className="flex-1 p-2 bg-blue-50 border border-blue-100 rounded text-center">
                                <span className="block text-[#04326D] mb-0.5">{__('Solde Dispo.')}</span>
                                <strong className="font-mono text-[#04326D]">${pmStats.budget_solde_usd.toLocaleString()}</strong>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white border border-[#B2BED6] rounded p-5 shadow-sm space-y-3 flex flex-col">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5 border-b pb-2 mb-1 shrink-0">
                        <MapPin className="w-4 h-4 text-[#F58F20]" />
                        <span>{__('Dynamique des Sites')}</span>
                    </h3>
                    <div className="flex-1 overflow-y-auto pr-1 space-y-2 max-h-[110px]">
                        {siteStats.length === 0 ? (
                            <p className="text-[11px] text-gray-400 italic text-center py-4">{__('Aucune donnée par site.')}</p>
                        ) : (
                            siteStats.map((st, i) => (
                                <div key={i} className="flex items-center justify-between p-2 rounded border border-gray-100 bg-gray-50 text-[11px]">
                                    <span className="font-bold text-[#04326D] truncate max-w-[120px]" title={st.name}>
                                        {st.name}
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <span className="text-gray-500 font-mono">{st.count} {__('req.')}</span>
                                        {st.pending > 0 && (
                                            <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold font-mono">
                                                {st.pending} {__('à viser')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                <div className="p-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50">
                    <h2 className="text-xs font-bold text-[#0B192C] uppercase tracking-wider">
                        {__('Liste des Réquisitions')}
                    </h2>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <div className="flex items-center gap-1.5">
                            <Filter className="w-3.5 h-3.5 text-gray-400" />
                            <select
                                value={filterStatut}
                                onChange={(e) => setFilterStatut(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold focus:outline-none"
                            >
                                <option value="all">{__('Toutes')}</option>
                                <option value="en_attente_mp">{__('À arbitrer (Visa MP)')}</option>
                                <option value="valide_mp">{__('Validées (Transmises)')}</option>
                                <option value="a_corriger">{__('À arbitrer / corriger')}</option>
                                <option value="archive">{__('Archivées (Mois expiré)')}</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                            <select
                                value={filterSite}
                                onChange={(e) => setFilterSite(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold focus:outline-none"
                            >
                                <option value="all">{__('Tous les sites')}</option>
                                {siteStats.map((st, i) => (
                                    <option key={i} value={st.name}>
                                        {st.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {projectUsers && projectUsers.length > 0 && (
                            <div className="flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5 text-gray-400" />
                                <select
                                    value={filterUserId}
                                    onChange={(e) => setFilterUserId(e.target.value)}
                                    className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold focus:outline-none"
                                >
                                    <option value="all">{__('Tous les collaborateurs')}</option>
                                    {projectUsers.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                <th className="py-3 px-4">{__('Numéro')}</th>
                                <th className="py-3 px-4">{__('Date')}</th>
                                <th className="py-3 px-4">{__('Initiateur & Site')}</th>
                                <th className="py-3 px-4">{__('Nature')}</th>
                                <th className="py-3 px-4">{__('Observation')}</th>
                                <th className="py-3 px-4 text-right">{__('Montant Total')}</th>
                                <th className="py-3 px-4 text-center">{__('Urgence')}</th>
                                <th className="py-3 px-4 text-center">{__('Statut')}</th>
                                <th className="py-3 px-4 text-right">{__('Action')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                            {demandesFiltrees.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-12 text-center text-gray-400 italic">
                                        {__('Aucune réquisition trouvée pour ces filtres.')}
                                    </td>
                                </tr>
                            ) : (
                                demandesFiltrees.map((req) => {
                                    const isDecidable = req.canDecide || req.statut === 'en_attente_mp';
                                    const isService = req.nature?.toLowerCase() === 'service';

                                    return (
                                        <tr key={req.id} className={`transition ${req.is_delayed ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-[#F9F9FF]'}`}>
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    {req.is_delayed && (
                                                        <AlertTriangle className="w-4 h-4 text-red-600 animate-pulse" aria-label="Délai de traitement dépassé (> 48h)" />
                                                    )}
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
                                            <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                                                {req.dateSoumission}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <p className="font-bold text-[#0B192C]">{req.initiateurNom}</p>
                                                <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-0.5">
                                                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                                                    <span className="truncate">{req.initiateurSite || __('Général')}</span>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap font-semibold">
                                                {req.nature}
                                            </td>
                                            <td className="py-3.5 px-4 max-w-xs truncate" title={req.observation}>
                                                {req.observation || '—'}
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-mono font-bold text-sm text-[#0B192C] whitespace-nowrap">
                                                {req.montantTotal.toLocaleString('fr-FR')} {req.devise}
                                            </td>
                                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                {req.is_urgent ? (
                                                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-black text-[9px] uppercase">
                                                        {__('URGENT')}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 text-[10px]">{__('Normal')}</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                    req.canCorrect
                                                        ? 'bg-red-100 text-red-800'
                                                        : req.statut === 'en_attente_mp'
                                                          ? 'bg-amber-100 text-amber-800'
                                                          : req.statut === 'archive'
                                                            ? 'bg-gray-200 text-gray-700'
                                                            : ['completed', 'decaisse', 'cloture'].includes(req.statusCode)
                                                              ? 'bg-emerald-100 text-emerald-800'
                                                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                }`}>
                                                    {req.statusLabel}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {isService && req.statusCode === 'ready_for_payment_request' && (
                                                        <Link
                                                            href={route('payment-requests.create-from-requisition', req.id)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F58F20] hover:bg-[#d97c18] text-white rounded font-bold text-xs transition"
                                                        >
                                                            {__('Créer PR')}
                                                        </Link>
                                                    )}
                                                    {isService && req.statusCode === 'pr_draft' && (
                                                        <Link
                                                            href={route('payment-requests.create-from-requisition', req.id)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-xs transition"
                                                        >
                                                            {__('Brouillon PR')}
                                                        </Link>
                                                    )}
                                                    {isService && req.statusCode === 'completed' && req.payment_request_id && (
                                                        <>
                                                            <Link
                                                                href={route('payment-requests.show', req.payment_request_id)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold text-xs transition"
                                                            >
                                                                {__('Voir PR')}
                                                            </Link>
                                                            <a
                                                                href={route('payment-requests.pdf', req.payment_request_id)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded font-bold text-xs transition"
                                                            >
                                                                <Download className="w-3.5 h-3.5" />
                                                                {__('Télécharger dossier complet')}
                                                            </a>
                                                        </>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => setDirectorPreviewReq(req)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition"
                                                        title={__('Aperçu des signatures et justificatifs')}
                                                    >
                                                        <LayoutTemplate className="w-3.5 h-3.5 text-[#04326D]" />
                                                        <span className="hidden xl:inline">{__('Détails')}</span>
                                                    </button>

                                                    {req.canCorrect && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(req)}
                                                            className="px-2.5 py-1.5 border border-red-600 bg-red-50 text-red-700 rounded font-bold text-xs hover:bg-red-100 transition"
                                                        >
                                                            {__('Corriger')}
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => handleOuvrirArbitrage(req)}
                                                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded font-bold text-xs text-white transition ${
                                                            isDecidable ? 'bg-[#04326D] hover:bg-[#06428f]' : 'bg-gray-700 hover:bg-gray-800'
                                                        }`}
                                                    >
                                                        {isDecidable ? (
                                                            <>
                                                                <ShieldCheck className="w-3.5 h-3.5" />
                                                                <span>{__('Arbitrer & Viser')}</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Eye className="w-3.5 h-3.5" />
                                                                <span>{__('Lignes')}</span>
                                                            </>
                                                        )}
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

            {directorPreviewReq && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
                    <div className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-5xl w-full p-6 space-y-4 max-h-[95vh] overflow-y-auto">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] bg-blue-100 text-[#04326D] font-bold uppercase px-2 py-0.5 rounded">
                                    {__('Aperçu des Visas & Historique')}
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1 flex items-center gap-2">
                                    {__('Réquisition')} {directorPreviewReq.numero} ({directorPreviewReq.nature})
                                    {directorPreviewReq.is_urgent && (
                                        <span className="bg-red-100 text-red-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">
                                            {__('URGENT')}
                                        </span>
                                    )}
                                </h2>
                                <p className="text-xs text-gray-500">
                                    {__('Projet :')} <strong>{directorPreviewReq.projet}</strong> • {__('Site :')} <strong>{directorPreviewReq.initiateurSite || 'Général'}</strong> • {__('Caisse :')} <strong>{directorPreviewReq.caisseAttribuee || directorPreviewReq.caisseSouhaitee}</strong>
                                </p>
                            </div>
                            <button onClick={() => setDirectorPreviewReq(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        <div className="space-y-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                {__('Chaîne des Visas & Signatures Numériques')}
                            </h3>
                            {directorPreviewReq.signatures && directorPreviewReq.signatures.length === 0 ? (
                                <p className="text-xs text-gray-400 italic">{__('Aucune signature enregistrée pour le moment.')}</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {directorPreviewReq.signatures?.map((sig, idx) => (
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

                        <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2 mt-4">
                                {__('Lignes de Dépenses')} ({directorPreviewReq.lignes.length})
                            </h3>
                            <table className="w-full text-left text-xs border border-gray-200">
                                <thead className="bg-[#0B192C] text-white">
                                    <tr>
                                        <th className="p-2">{__('Désignation')}</th>
                                        <th className="p-2">{__('Code Imputation')}</th>
                                        <th className="p-2 text-right">{__('P.U.')}</th>
                                        <th className="p-2 text-right">{__('Total')}</th>
                                        <th className="p-2">{__('Justificatifs')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-gray-700">
                                    {directorPreviewReq.lignes.map((l) => (
                                        <tr key={l.id}>
                                            <td className="p-2 font-medium">{l.activite}</td>
                                            <td className="p-2 font-mono text-[#04326D]">{l.code_allocation || l.codeAllBudget || '—'}</td>
                                            <td className="p-2 text-right font-mono">{l.frais.toLocaleString('fr-FR')} {directorPreviewReq.devise}</td>
                                            <td className="p-2 text-right font-mono font-bold text-[#0B192C]">{l.total.toLocaleString('fr-FR')} {directorPreviewReq.devise}</td>
                                            <td className="p-2">
                                                {l.justif && l.justif.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {l.justif.map((f) => (
                                                            <div key={f.id} className="flex items-center justify-between gap-2 text-[10px] bg-blue-50 border border-blue-200 text-[#04326D] px-2 py-0.5 rounded">
                                                                <span className="truncate max-w-[140px] font-semibold" title={f.description || f.scan}>{f.scan || f.description}</span>
                                                                {f.fileUrl && (
                                                                    <a href={f.fileUrl} target="_blank" rel="noreferrer" className="underline font-bold shrink-0">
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
                                <tfoot className="bg-gray-50 font-bold border-t">
                                    <tr>
                                        <td colSpan={3} className="p-2 text-right">{__('Total Général :')}</td>
                                        <td className="p-2 text-right text-sm font-mono text-[#04326D]">
                                            {directorPreviewReq.montantTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {directorPreviewReq.devise}
                                        </td>
                                        <td />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div className="flex justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setDirectorPreviewReq(null)}
                                className="px-4 py-2 bg-gray-800 hover:bg-black text-white rounded text-xs font-semibold transition"
                            >
                                {__('Fermer')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
                    <div
                        className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-[95vw] lg:max-w-7xl w-full p-6 space-y-4 max-h-[95vh] flex flex-col overflow-y-auto animate-slide-down"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="flex items-start justify-between border-b pb-3 shrink-0">
                            <div>
                                <span className="text-[10px] text-amber-700 font-bold uppercase tracking-wider">
                                    {__('Étape 2 : Contrôle Opérationnel & Attribution Budgétaire (Visa MP)')}
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C]">
                                    {__('Réquisition N°')} {selectedReq.numero} ({selectedReq.nature})
                                </h2>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {__('Initiateur :')} <strong>{selectedReq.initiateurNom}</strong> ({selectedReq.initiateurSite || __('Général')}) • {__('Date :')} {selectedReq.dateSoumission}
                                    {' '}• {__('Statut :')} <strong>{selectedReq.statusLabel}</strong>
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedReq(null)}
                                className="text-gray-400 hover:text-gray-600 font-bold"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        {hasDepassement && (
                            <div className="p-3 bg-red-100 border-2 border-red-500 rounded text-xs text-red-900 font-bold flex items-center gap-2 shadow-sm animate-pulse shrink-0">
                                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
                                <span>
                                    {__('BLOCAGE AUTOMATIQUE : Le crédit budgétaire disponible sur au moins une des lignes est dépassé. La signature du visa est strictement interdite. Veuillez rejeter le dossier ou ajuster les imputations.')}
                                </span>
                            </div>
                        )}

                        {selectedReq.motifRejet && (
                            <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900 shrink-0">
                                <strong>{__('Motif du rejet / retour hiérarchique :')}</strong>
                                <p className="mt-1 whitespace-pre-wrap">{selectedReq.motifRejet}</p>
                            </div>
                        )}

                        <div className="flex-1 min-h-0 flex flex-col">
                            <div className="flex items-center justify-between mb-2 shrink-0">
                                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                                    {__('Correction Complète, Pièces Jointes & Découpage Budgétaire (Splitting)')}
                                </h3>
                            </div>
                            <div className="border border-[#B2BED6] rounded overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-[#0B192C] text-white font-bold">
                                        <tr>
                                            <th className="p-2.5 min-w-[160px]">{__('Désignation')}</th>
                                            <th className="p-2.5 w-24 text-center">{__('Qté/Durée')}</th>
                                            <th className="p-2.5 w-28 text-right">{__('P.U')} ({selectedReq.devise})</th>
                                            <th className="p-2.5 w-32 text-right">{__('Total')} ({selectedReq.devise})</th>
                                            <th className="p-2.5 min-w-[260px] max-w-[310px]">{__('Imputation & Ventilation')}</th>
                                            <th className="p-2.5 w-24 text-center">{__('Faisabilité')}</th>
                                            <th className="p-2.5 min-w-[150px]">{__('Justificatifs')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y text-gray-700">
                                        {editedArticles.map((art, artIdx) => {
                                            const currentCode = art.codeAllBudget || '';
                                            const matchedLine = getBudgetLineObject(currentCode, selectedReq.project_id);
                                            const soldeDispo = matchedLine ? matchedLine.solde : art.budget_solde_actuel;
                                            const depassement = soldeDispo !== null && soldeDispo !== undefined && art.total > soldeDispo;

                                            const isDecidable = selectedReq.canDecide || selectedReq.statut === 'en_attente_mp';

                                            const hasSplits = Boolean(art.splits && art.splits.length > 0);
                                            const sumSplits = hasSplits ? round(art.splits!.reduce((acc, s) => acc + s.montant, 0), 2) : 0;
                                            const splitDifference = hasSplits ? round(art.total - sumSplits, 2) : 0;
                                            const isSplitExact = hasSplits && Math.abs(splitDifference) <= 0.05;
                                            const splitOverdraft = hasSplits && art.splits!.some((s) => {
                                                const bl = getBudgetLineObject(s.code_allocation, selectedReq.project_id);
                                                return bl ? s.montant > bl.solde : false;
                                            });

                                            return (
                                                <tr key={art.id} className={(depassement && !hasSplits) || splitOverdraft ? 'bg-red-50/80 font-semibold' : ''}>
                                                    <td className="p-2.5 align-top">
                                                        {isDecidable ? (
                                                            <textarea
                                                                rows={2}
                                                                value={art.activite}
                                                                onChange={(e) => updateArticleField(artIdx, 'activite', e.target.value)}
                                                                className="w-full border border-gray-300 rounded p-1.5 text-xs font-semibold focus:border-[#04326D] resize-none focus:ring-1 focus:ring-[#04326D]"
                                                            />
                                                        ) : (
                                                            <span className="font-medium max-w-[200px] truncate block" title={art.activite}>{art.activite}</span>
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
                                                                className="w-full border border-gray-300 rounded p-1.5 text-xs text-center font-mono focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D]"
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
                                                                className="w-full border border-gray-300 rounded p-1.5 text-xs text-right font-mono focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D]"
                                                                required
                                                            />
                                                        ) : (
                                                            <span className="font-mono text-right block">{money(art.frais, selectedReq.devise)}</span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 align-top text-right font-mono font-black text-[#0B192C] whitespace-nowrap">
                                                        {art.total.toLocaleString('fr-FR')} {selectedReq.devise}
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
                                                                            onSelectCode={(code) => updateArticleField(artIdx, 'codeAllBudget', code)}
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openSplitModal(artIdx)}
                                                                            className="w-full px-2.5 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                                                                        >
                                                                            <Layers className="w-3.5 h-3.5" />
                                                                            <span>{__('Ventiler sur plusieurs codes')}</span>
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <div>
                                                                        <span className="font-mono font-bold text-[#04326D] block">
                                                                            {art.code_allocation || art.codeAllBudget}
                                                                        </span>
                                                                        <span className="text-[10px] text-gray-500 block truncate" title={art.libelleAllocation}>
                                                                            {art.libelleAllocation}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <div className="p-2 bg-purple-50/70 border border-purple-200 rounded space-y-1.5">
                                                                <div className="flex items-center justify-between text-[10.5px] font-bold">
                                                                    <span className="text-purple-900 flex items-center gap-1">
                                                                        <Layers className="w-3 h-3" />
                                                                        {art.splits!.length} {__('codes')}
                                                                    </span>
                                                                    <span className={isSplitExact ? 'text-emerald-700' : 'text-red-700'}>
                                                                        {isSplitExact ? '✓ Exact' : `⚠️ Écart ${money(splitDifference, selectedReq.devise)}`}
                                                                    </span>
                                                                </div>

                                                                <div className="space-y-1">
                                                                    {art.splits!.map((s, spIdx) => (
                                                                        <div key={spIdx} className="flex items-center justify-between bg-white px-2 py-0.5 rounded border border-purple-100 text-[10.5px]">
                                                                            <span className="font-mono font-bold text-purple-800 truncate">{s.code_allocation}</span>
                                                                            <span className="font-mono font-semibold text-gray-700 ml-2 shrink-0">{money(s.montant, selectedReq.devise)}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>

                                                                {isDecidable && (
                                                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-purple-200">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openSplitModal(artIdx)}
                                                                            className="inline-flex items-center gap-1 text-[10.5px] font-bold text-purple-800 hover:underline"
                                                                        >
                                                                            <Pencil className="w-3 h-3" />
                                                                            <span>Modifier</span>
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => clearSplitsOnLine(artIdx)}
                                                                            className="text-[10.5px] font-semibold text-red-600 hover:underline"
                                                                        >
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
                                                                <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">
                                                                    {__('Dépassement')}
                                                                </span>
                                                            ) : isSplitExact ? (
                                                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                                                    {__('Ventilé OK')}
                                                                </span>
                                                            ) : (
                                                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                                    {__('Écart')}
                                                                </span>
                                                            )
                                                        ) : soldeDispo === null || soldeDispo === undefined ? (
                                                            <span className="text-[10px] text-gray-400">{__('À vérifier')}</span>
                                                        ) : depassement ? (
                                                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">
                                                                {__('Dépassement')}
                                                            </span>
                                                        ) : (
                                                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                                                {__('Solde suffisant')}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 align-top">
                                                        {art.justif && art.justif.length > 0 ? (
                                                            <div className="space-y-1">
                                                                {art.justif.map((f) => (
                                                                    <div
                                                                        key={f.id}
                                                                        className="flex items-center justify-between gap-1.5 text-[10px] bg-blue-50 border border-blue-200 text-[#04326D] px-2 py-1 rounded"
                                                                    >
                                                                        <span className="truncate max-w-[110px] font-semibold" title={f.description || f.scan}>
                                                                            {f.scan || f.description}
                                                                        </span>
                                                                        {f.fileUrl && (
                                                                            <a
                                                                                href={f.fileUrl}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="underline font-bold shrink-0 hover:text-[#0B192C]"
                                                                            >
                                                                                {__('Voir')}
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
                                            );
                                        })}
                                    </tbody>
                                    <tfoot className="bg-gray-50 font-bold border-t border-[#E2E8F0]">
                                        <tr>
                                            <td colSpan={3} className="p-2.5 text-right uppercase">{__('Nouveau Total Calculé :')}</td>
                                            <td className="p-2.5 text-right font-mono text-base text-[#04326D]">
                                                {money(totalGeneralCalcule, selectedReq.devise)}
                                            </td>
                                            <td colSpan={3} />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>

                        {(selectedReq.canDecide || selectedReq.statut === 'en_attente_mp') && (
                            <div className="border-t border-[#E2E8F0] pt-4 space-y-4 shrink-0">
                                {!modeRejet ? (
                                    <>
                                        <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs space-y-1">
                                            <label className="block font-bold text-[#04326D] uppercase text-[11px]">
                                                {__('Caisse / Source de Paiement Ciblée *')}
                                            </label>
                                            <select
                                                value={caisseChoisie}
                                                onChange={(e) => setCaisseChoisie(e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-2 text-xs font-semibold bg-white"
                                                required
                                            >
                                                {cashRegisters.map((c) => (
                                                    <option key={c.id} value={c.name}>
                                                        {c.name} ({c.devise})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                                {__('Observation / Commentaire du PM (Optionnel lors de la validation) :')}
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={observationPM}
                                                onChange={(e) => setObservationPM(e.target.value)}
                                                placeholder="Ajouter une observation pour les Finances, le PAM et la Direction..."
                                                className="w-full border border-gray-300 rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between pt-2">
                                            <button
                                                type="button"
                                                onClick={() => setModeRejet(true)}
                                                className="px-3 py-2 border border-red-300 text-red-600 rounded text-xs font-bold hover:bg-red-50 transition"
                                            >
                                                {__('Renvoyer à l’initiateur (Rejet)')}
                                            </button>

                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedReq(null)}
                                                    className="px-3 py-2 border rounded text-xs font-semibold text-gray-600 hover:bg-gray-50"
                                                >
                                                    {__('Fermer')}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={handleDeclencherApprobation}
                                                    disabled={!caisseChoisie || hasDepassement}
                                                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-white rounded text-xs font-bold shadow transition ${
                                                        hasDepassement
                                                            ? 'bg-gray-400 cursor-not-allowed opacity-60'
                                                            : 'bg-[#04326D] hover:bg-[#06428f]'
                                                    }`}
                                                    title={hasDepassement ? __('Validation bloquée : dépassement budgétaire sur une ou plusieurs lignes') : __('Valider et transmettre aux Finances')}
                                                >
                                                    <ShieldCheck className="w-4 h-4" />
                                                    <span>{hasDepassement ? __('Validation Bloquée (Dépassement)') : __('Enregistrer, Ventiler & Viser aux Finances')}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="p-4 bg-red-50 border border-red-200 rounded space-y-3 text-xs">
                                        <h4 className="font-bold text-red-800 uppercase">
                                            {__('Motif du Rejet (Obligatoire pour l\'initiateur) *')}
                                        </h4>
                                        <textarea
                                            rows={3}
                                            value={motifRejet}
                                            onChange={(e) => setMotifRejet(e.target.value)}
                                            placeholder="Précisez obligatoirement les motifs ou corrections demandées à l'initiateur..."
                                            className="w-full border border-red-300 rounded p-2 text-xs bg-white focus:outline-none"
                                            required
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setModeRejet(false)}
                                                className="px-3 py-1.5 border rounded bg-white text-gray-700"
                                            >
                                                {__('Annuler')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleRejeter}
                                                disabled={!motifRejet.trim()}
                                                className="px-4 py-1.5 bg-red-600 text-white rounded font-bold shadow hover:bg-red-700 disabled:opacity-50"
                                            >
                                                {__('Confirmer le Renvoi à l’Initiateur')}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODALE DÉDIÉE À LA VENTILATION BUDGÉTAIRE (SPLITTING) */}
            {selectedReq && activeSplitLine && splitModalIdx !== null && (
                <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-4 animate-fade-in">
                    <div
                        className="bg-white rounded-lg border-2 border-purple-700 shadow-2xl max-w-2xl w-full p-6 space-y-4 animate-slide-down max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between border-b pb-3 shrink-0">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1">
                                    <Layers className="w-3.5 h-3.5" />
                                    Ventilation Multi-Codes Budgétaires
                                </span>
                                <h3 className="text-sm font-bold text-[#0B192C] mt-1">
                                    {activeSplitLine.activite}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSplitModalIdx(null)}
                                className="text-gray-400 hover:text-gray-700"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded p-3 text-xs shrink-0">
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Total Ligne</span>
                                <strong className="font-mono text-sm text-[#0B192C]">{money(activeSplitLine.total, selectedReq.devise)}</strong>
                            </div>
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Montant Ventilé</span>
                                <strong className="font-mono text-sm text-purple-800">{money(splitDraftSum, selectedReq.devise)}</strong>
                            </div>
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Reste à répartir</span>
                                <strong className={`font-mono text-sm ${Math.abs(splitRemaining) <= 0.05 ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {Math.abs(splitRemaining) <= 0.05 ? '✓ 0,00 (Exact)' : money(splitRemaining, selectedReq.devise)}
                                </strong>
                            </div>
                        </div>

                        {splitModalError && (
                            <div className="p-2.5 bg-red-50 border border-red-300 text-red-800 rounded text-xs font-semibold shrink-0">
                                {splitModalError}
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                            {splitDraft.map((split, spIdx) => (
                                <div key={spIdx} className="p-3 bg-purple-50/40 border border-purple-200 rounded-md flex flex-col sm:flex-row sm:items-start gap-3">
                                    <div className="flex-1 min-w-0">
                                        <label className="block text-[10px] font-bold uppercase text-purple-900 mb-1">
                                            Code budgétaire #{spIdx + 1}
                                        </label>
                                        <PmBudgetLinePicker
                                            currentCode={split.code_allocation}
                                            projectId={selectedReq.project_id}
                                            budgetLines={budgetLines}
                                            lineTotal={split.montant}
                                            devise={selectedReq.devise}
                                            onSelectCode={(code) => updateDraftSplitRow(spIdx, 'code_allocation', code)}
                                        />
                                    </div>

                                    <div className="sm:w-44 shrink-0">
                                        <label className="block text-[10px] font-bold uppercase text-purple-900 mb-1">
                                            Montant ({selectedReq.devise})
                                        </label>
                                        <div className="flex items-center gap-1">
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                value={split.montant}
                                                onChange={(e) => updateDraftSplitRow(spIdx, 'montant', e.target.value)}
                                                className="w-full border border-purple-300 rounded px-2 py-1.5 text-xs font-mono font-bold text-right bg-white focus:outline-none focus:border-purple-600"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => fillRemainingOnRow(spIdx)}
                                                className="px-2 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-900 rounded text-[10px] font-bold shrink-0"
                                                title="Affecter exactement le solde restant à cette ligne"
                                            >
                                                Reste
                                            </button>
                                            {splitDraft.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeDraftSplitRow(spIdx)}
                                                    className="p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700 rounded transition shrink-0"
                                                    title={__('Supprimer cette part')}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={addDraftSplitRow}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:bg-purple-50 border border-dashed border-purple-300 px-3 py-2 rounded w-full justify-center transition"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{__('Ajouter un autre code budgétaire')}</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t shrink-0">
                            <button
                                type="button"
                                onClick={() => clearSplitsOnLine(splitModalIdx)}
                                className="px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded border border-red-200"
                            >
                                {__('Annuler la ventilation')}
                            </button>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSplitModalIdx(null)}
                                    className="px-3.5 py-1.5 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                >
                                    {__('Fermer')}
                                </button>
                                <button
                                    type="button"
                                    onClick={applySplitModal}
                                    className="px-4 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded text-xs font-bold shadow transition"
                                >
                                    {__('Valider la ventilation')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {passwordModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 animate-fade-in">
                    <div className="bg-white rounded border-2 border-[#04326D] shadow-2xl max-w-sm w-full p-6 space-y-4 animate-slide-down">
                        <div className="text-center border-b pb-3">
                            <ShieldCheck className="w-8 h-8 text-[#04326D] mx-auto mb-1" />
                            <h3 className="text-sm font-bold uppercase text-[#0B192C]">
                                {__('Signature Certifiée du Visa MP')}
                            </h3>
                            <p className="text-[11px] text-gray-500">
                                {__('Signataire :')} <strong>{user.name}</strong>
                            </p>
                        </div>

                        {pinError && (
                            <div className="p-2 bg-red-50 border border-red-300 text-red-800 rounded text-xs font-bold text-center">
                                {pinError}
                            </div>
                        )}

                        <form onSubmit={handleConfirmerSignature} className="space-y-3 text-xs">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">
                                    {__('Code PIN personnel (ou mot de passe) *')}
                                </label>
                                <input
                                    type="password"
                                    placeholder="••••"
                                    value={passwordSaisi}
                                    onChange={(e) => setPasswordSaisi(e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 text-xl font-mono text-center tracking-widest focus:outline-none focus:border-[#04326D]"
                                    autoFocus
                                    required
                                />
                            </div>

                            <p className="text-[10px] text-gray-400 leading-tight">
                                {__('Le visa transmettra immédiatement la réquisition aux Finances pour contrôle budgétaire.')}
                            </p>

                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setPasswordModalOpen(false)}
                                    className="px-3 py-1.5 border rounded text-xs text-gray-600 hover:bg-gray-50"
                                >
                                    {__('Annuler')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={signingLoading || hasDepassement}
                                    className="px-4 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow disabled:opacity-50"
                                >
                                    {signingLoading ? __('Signature en cours…') : __('Signer & Transmettre aux Finances')}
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