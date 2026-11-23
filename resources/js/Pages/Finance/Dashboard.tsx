import { useState, useMemo, useRef, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import RequisitionCorrectionForm, { type RequisitionCorrectionData } from '@/Components/RequisitionCorrectionForm';
import SpecialSessionPanel, { type SpecialSessionItem, type SubmissionWindowProp } from '@/Components/SpecialSessionPanel';
import {
    Wallet,
    ShieldCheck,
    AlertCircle,
    CheckCircle2,
    X,
    Ban,
    Lock,
    KeyRound,
    PieChart,
    AlertTriangle,
    Search,
    Check,
    Coins,
    BarChart3,
    Activity,
    LayoutTemplate,
    Layers,
    Plus,
    Trash2,
    FileText,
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

interface FinanceJustificatif {
    id: string;
    nom: string;
    description: string;
    montant: number;
    fileUrl: string | null;
}

interface SplitItem {
    id?: string;
    code_allocation: string;
    montant: number;
}

interface FinanceLine {
    id: string;
    activite: string;
    codeBudget: string;
    codeAllocation: string | null;
    libelleAllocation?: string | null;
    nature: 'Achat' | 'Service';
    quantiteOuDuree: number;
    unite: string;
    prixUnitaire: number;
    total: number;
    splits?: SplitItem[];
    budget_solde_actuel?: number | null;
    budget_initial?: number | null;
    justificatifs: FinanceJustificatif[];
}

interface FinanceRequisition {
    id: string;
    numero: string;
    projet: string;
    project_id?: string;
    user_id?: string;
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
    financeRejected?: boolean;
    motifRejet?: string | null;
    dateSoumission: string;
    signatures: Signature[];
    lignes: FinanceLine[];
}

interface ProjectItem {
    id: string;
    name: string;
}

interface UserItem {
    id: string;
    name: string;
    email: string;
}

interface CashRegisterOption {
    id: string;
    name: string;
    devise: string;
}

interface BudgetLineClientItem {
    id: string;
    project_id: string;
    code: string;
    libelle: string;
    normalizedCode: string;
    solde: number;
    devise: string;
    budget_initial: number;
}

interface Props extends PageProps {
    scopeLabel?: string;
    requisitions?: FinanceRequisition[];
    projects?: ProjectItem[];
    usersList?: UserItem[];
    cashRegisters?: CashRegisterOption[];
    allBudgetLines?: BudgetLineClientItem[];
    submissionWindow?: SubmissionWindowProp;
    specialSessions?: SpecialSessionItem[];
}

const money = (amount: number, currency: string) =>
    `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${currency}`;

function BudgetLineSearchPicker({
    currentCode,
    projectId,
    allBudgetLines,
    lineTotal,
    devise,
    onSelectCode,
}: {
    currentCode: string;
    projectId?: string;
    allBudgetLines: BudgetLineClientItem[];
    lineTotal: number;
    devise: string;
    onSelectCode: (code: string) => void;
}) {
    const { __ } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState(currentCode);
    const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number; width: number } | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setSearchTerm(currentCode);
    }, [currentCode]);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const width = Math.max(rect.width, 340);
        const left = Math.min(rect.left, Math.max(8, window.innerWidth - width - 16));
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < 240 && rect.top > 260 ? Math.max(8, rect.top - 260) : rect.bottom + 4;
        setDropdownCoords({ top, left, width });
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
        const query = searchTerm.trim().toLowerCase();
        return allBudgetLines.filter((line) => {
            if (projectId && line.project_id !== projectId) return false;
            if (!query) return true;
            return (
                line.code.toLowerCase().includes(query) ||
                line.libelle.toLowerCase().includes(query)
            );
        });
    }, [allBudgetLines, projectId, searchTerm]);

    const activeLine = useMemo(() => {
        const norm = currentCode.trim().toLowerCase();
        return allBudgetLines.find(
            (l) => l.normalizedCode === norm && (!projectId || l.project_id === projectId)
        ) || null;
    }, [allBudgetLines, currentCode, projectId]);

    const solde = activeLine ? activeLine.solde : null;
    const soldeRestant = solde !== null ? solde - lineTotal : null;
    const isOverdraft = soldeRestant !== null && soldeRestant < 0;

    return (
        <div ref={containerRef} className="relative w-full space-y-1">
            <div className="relative">
                <input
                    type="text"
                    placeholder={__('Tapez un code (ex: 2.2)...')}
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
                    className="w-full pl-8 pr-6 py-1.5 border border-[#04326D] rounded text-xs font-mono font-bold text-[#04326D] bg-white focus:outline-none focus:ring-1 focus:ring-[#04326D]"
                    required
                />
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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

            {isOpen && dropdownCoords && (
                <div
                    ref={dropdownRef}
                    style={{
                        position: 'fixed',
                        top: dropdownCoords.top,
                        left: dropdownCoords.left,
                        width: dropdownCoords.width,
                    }}
                    className="bg-white border-2 border-[#04326D] rounded-lg shadow-2xl z-[9999] max-h-60 overflow-y-auto divide-y divide-gray-100 text-xs"
                >
                    <div className="p-2 bg-gray-50 text-[10px] text-gray-500 font-bold uppercase tracking-wider flex justify-between sticky top-0 z-10 shadow-sm">
                        <span>{__('Lignes trouvées')} ({matchingLines.length})</span>
                        <span>{__('Solde dispo.')}</span>
                    </div>
                    {matchingLines.length === 0 ? (
                        <div className="p-3 text-center text-gray-400 italic">
                            {__('Aucune ligne ne correspond à')} « {searchTerm} »
                        </div>
                    ) : (
                        matchingLines.map((line) => {
                            const isEnough = line.solde >= lineTotal;
                            const isSelected = line.code === currentCode;
                            return (
                                <button
                                    key={line.id}
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm(line.code);
                                        onSelectCode(line.code);
                                        setIsOpen(false);
                                    }}
                                    className={`w-full p-2.5 text-left transition flex flex-col gap-1 ${
                                        isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-mono font-black text-[#04326D] text-[13px]">
                                                {line.code}
                                            </span>
                                            {isSelected && <Check className="w-3.5 h-3.5 text-[#04326D]" />}
                                        </div>
                                        <span
                                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                                                isEnough ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                            }`}
                                        >
                                            {money(line.solde, line.devise || devise)}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-gray-700 whitespace-normal leading-tight">
                                        {line.libelle}
                                    </p>
                                </button>
                            );
                        })
                    )}
                </div>
            )}

            {activeLine ? (
                <div className="p-1.5 rounded bg-gray-50 border border-gray-200 text-[10.5px] space-y-0.5 mt-1">
                    <p className="font-semibold text-gray-800 line-clamp-1" title={activeLine.libelle}>
                        {activeLine.libelle}
                    </p>
                    <div className="flex items-center justify-between text-gray-600 pt-0.5 border-t border-gray-200">
                        <span>{__('Solde :')} <strong className="font-mono text-[#0B192C]">{money(activeLine.solde, activeLine.devise || devise)}</strong></span>
                        <span className={isOverdraft ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {isOverdraft
                                ? `⚠️ Déficit : ${money(Math.abs(soldeRestant!), activeLine.devise || devise)}`
                                : `✓ Reste : ${money(soldeRestant!, activeLine.devise || devise)}`}
                        </span>
                    </div>
                </div>
            ) : (
                <span className="text-[10px] text-gray-400 italic block mt-1">
                    {__('Aucun code sélectionné')}
                </span>
            )}
        </div>
    );
}

export default function FinanceDashboard({
    requisitions: initialRequisitions = [],
    projects = [],
    cashRegisters = [],
    allBudgetLines = [],
    submissionWindow,
    specialSessions,
}: Props) {
    const { __ } = useTranslation();
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [requisitions, setRequisitions] = useState<FinanceRequisition[]>(initialRequisitions);

    useEffect(() => {
        setRequisitions(initialRequisitions);
    }, [initialRequisitions]);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedProject, setSelectedProject] = useState<string>('all');
    const [selectedCaisse, setSelectedCaisse] = useState<string>('all');
    const [selectedNature, setSelectedNature] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const [selected, setSelected] = useState<FinanceRequisition | null>(null);
    const [directorPreviewReq, setDirectorPreviewReq] = useState<FinanceRequisition | null>(null);
    const [correcting, setCorrecting] = useState<RequisitionCorrectionData | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [observationFinance, setObservationFinance] = useState('');

    const [financeCaisse, setFinanceCaisse] = useState<string>('');
    const [editedArticles, setEditedArticles] = useState<FinanceLine[]>([]);

    // Modale dédiée à la ventilation (splitting) pour éviter tout débordement dans le tableau
    const [splitModalIdx, setSplitModalIdx] = useState<number | null>(null);
    const [splitDraft, setSplitDraft] = useState<SplitItem[]>([]);
    const [splitModalError, setSplitModalError] = useState<string | null>(null);

    const [pinModalOpen, setPinModalOpen] = useState(false);
    const [pinSaisi, setPinSaisi] = useState('');
    const [pinError, setPinError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);

    const [toast, setToast] = useState<{
        type: 'success' | 'error';
        message: string;
    } | null>(null);

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 5000);
    };

    const round = (num: number, decimals: number) => {
        return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
    };

    const getBudgetLineObject = (code: string, projectId?: string) => {
        if (!code.trim()) return null;
        const normalized = code.trim().toLowerCase();
        return allBudgetLines.find(
            (l) => l.normalizedCode === normalized && (!projectId || l.project_id === projectId)
        ) || null;
    };

    const pendingCount = useMemo(
        () => requisitions.filter((item) => item.canDecide).length,
        [requisitions]
    );
    const prReadyCount = useMemo(
        () => requisitions.filter((item) => ['ready_for_payment_request', 'pr_draft', 'decaissement_caisse'].includes(item.statusCode)).length,
        [requisitions]
    );
    const prValidatedCount = useMemo(
        () => requisitions.filter((item) => ['completed', 'decaisse', 'cloture'].includes(item.statusCode)).length,
        [requisitions]
    );

    const chartData = useMemo(() => {
        const total = requisitions.length || 1;
        const pending = requisitions.filter((item) => item.canDecide).length;
        const processed = requisitions.length - pending;

        const pctProcessed = requisitions.length > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
        const pctPending = requisitions.length > 0 ? Math.max(0, 100 - pctProcessed) : 0;
        const isEmpty = requisitions.length === 0;

        return { total, pending, processed, pctProcessed, pctPending, isEmpty };
    }, [requisitions]);

    const gaugeData = useMemo(() => {
        const total = requisitions.length || 1;
        const paid = requisitions.filter(r => ['completed', 'decaisse', 'cloture'].includes(r.statusCode)).length;
        const ready = requisitions.filter(r => ['ready_for_payment_request', 'pr_draft', 'decaissement_caisse'].includes(r.statusCode)).length;

        const pctPaid = requisitions.length > 0 ? Math.round((paid / total) * 100) : 0;
        const pctReady = requisitions.length > 0 ? Math.round((ready / total) * 100) : 0;

        return { paid, ready, pctPaid, pctReady, isEmpty: requisitions.length === 0 };
    }, [requisitions]);

    const recentReqs = useMemo(() => {
        return [...requisitions].slice(0, 10).reverse();
    }, [requisitions]);

    const maxReqAmount = useMemo(() => {
        if (!recentReqs.length) return 1;
        return Math.max(...recentReqs.map(r => r.montantTotal));
    }, [recentReqs]);

    const filteredRequisitions = useMemo(() => {
        return requisitions.filter((item) => {
            if (statusFilter === 'pending' && !item.canDecide) return false;
            if (statusFilter === 'controle_finance' && !['controle_finance', 'visa_pam', 'visa_admin'].includes(item.statusCode)) return false;
            if (statusFilter === 'ready_for_payment_request' && !['ready_for_payment_request', 'pr_draft', 'decaissement_caisse'].includes(item.statusCode)) return false;
            if (statusFilter === 'completed' && !['completed', 'decaisse', 'cloture'].includes(item.statusCode)) return false;
            if (statusFilter === 'returned' && item.statusCode !== 'returned_to_project_manager') return false;

            if (selectedProject !== 'all' && item.project_id !== selectedProject && item.projet !== selectedProject) {
                return false;
            }

            if (selectedCaisse !== 'all' && item.caisseAttribuee !== selectedCaisse) {
                return false;
            }

            if (selectedNature !== 'all' && item.nature !== selectedNature) {
                return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchNum = item.numero.toLowerCase().includes(q);
                const matchUser = item.initiateurNom.toLowerCase().includes(q);
                const matchProj = item.projet.toLowerCase().includes(q);
                const matchObs = item.observation?.toLowerCase().includes(q) ?? false;
                const matchLigne = item.lignes.some((l) =>
                    (l.codeAllocation || l.codeBudget || '').toLowerCase().includes(q) ||
                    l.activite.toLowerCase().includes(q)
                );
                if (!matchNum && !matchUser && !matchProj && !matchObs && !matchLigne) {
                    return false;
                }
            }

            return true;
        });
    }, [requisitions, statusFilter, selectedProject, selectedCaisse, selectedNature, searchQuery]);

    const handleOpenExamen = (item: FinanceRequisition) => {
        setSelected(item);
        setRejecting(false);
        setRejectionReason('');
        setObservationFinance('');
        setSplitModalIdx(null);

        const matchedCaisses = cashRegisters.filter(c => c.devise === item.devise);
        const initialCaisse = matchedCaisses.some(c => c.name === item.caisseAttribuee)
            ? item.caisseAttribuee
            : matchedCaisses[0]?.name || '';
        setFinanceCaisse(initialCaisse || '');

        setEditedArticles(item.lignes.map(l => ({
            ...l,
            splits: l.splits ? l.splits.map(s => ({ ...s })) : [],
        })));
    };

    const updateArticleField = (index: number, field: keyof FinanceLine, value: any) => {
        if (field === 'quantiteOuDuree' || field === 'prixUnitaire' || field === 'total') return;

        setEditedArticles((prev) => {
            const next = [...prev];
            (next[index] as any)[field] = value;
            return next;
        });
    };

    const openSplitModal = (artIndex: number) => {
        const line = editedArticles[artIndex];
        if (!line) return;
        const currentCode = line.codeAllocation || line.codeBudget || '';

        if (line.splits && line.splits.length > 0) {
            setSplitDraft(line.splits.map((s) => ({ ...s })));
        } else {
            setSplitDraft([
                { code_allocation: currentCode, montant: line.total },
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

    const removeDraftSplitRow = (splitIdx: number) => {
        setSplitDraft((prev) => prev.filter((_, i) => i !== splitIdx));
        setSplitModalError(null);
    };

    const updateDraftSplitRow = (splitIdx: number, field: 'code_allocation' | 'montant', val: any) => {
        setSplitDraft((prev) => {
            const next = [...prev];
            next[splitIdx] = {
                ...next[splitIdx],
                [field]: field === 'montant' ? (parseFloat(val) || 0) : val,
            };
            return next;
        });
        setSplitModalError(null);
    };

    const fillRemainingOnRow = (splitIdx: number) => {
        if (splitModalIdx === null) return;
        const targetTotal = editedArticles[splitModalIdx]?.total ?? 0;
        const othersSum = splitDraft.reduce((acc, s, idx) => idx === splitIdx ? acc : acc + (Number(s.montant) || 0), 0);
        const remaining = Math.max(0, round(targetTotal - othersSum, 2));
        updateDraftSplitRow(splitIdx, 'montant', remaining);
    };

    const applySplitModal = () => {
        if (splitModalIdx === null || !selected) return;
        const line = editedArticles[splitModalIdx];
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
        if (Math.abs(sum - line.total) > 0.05) {
            setSplitModalError(
                `La somme ventilée (${money(sum, selected.devise)}) doit être exactement égale au total de la ligne (${money(line.total, selected.devise)}).`
            );
            return;
        }

        setEditedArticles((prev) => {
            const next = [...prev];
            next[splitModalIdx] = {
                ...next[splitModalIdx],
                splits: cleaned,
                codeAllocation: cleaned[0].code_allocation,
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

    const hasDepassement = useMemo(() => {
        if (!selected) return false;
        return editedArticles.some((ligne) => {
            if (ligne.splits && ligne.splits.length > 0) {
                return ligne.splits.some(split => {
                    const bLine = getBudgetLineObject(split.code_allocation, selected.project_id);
                    if (!bLine) return false;
                    return split.montant > bLine.solde;
                });
            }
            const code = ligne.codeAllocation || ligne.codeBudget || '';
            const bLine = getBudgetLineObject(code, selected.project_id);
            const solde = bLine ? bLine.solde : ligne.budget_solde_actuel;
            return solde !== null && solde !== undefined && ligne.total > solde;
        });
    }, [selected, editedArticles, allBudgetLines]);

    const handleTriggerApprove = () => {
        if (!selected) return;

        if (!financeCaisse) {
            showToast('error', `Veuillez sélectionner une caisse / source de paiement valide en ${selected.devise}.`);
            return;
        }

        for (let i = 0; i < editedArticles.length; i++) {
            const art = editedArticles[i];
            if (art.splits && art.splits.length > 0) {
                const sum = round(art.splits.reduce((acc, s) => acc + s.montant, 0), 2);
                if (Math.abs(sum - art.total) > 0.05) {
                    showToast('error', `Erreur de ventilation sur « ${art.activite} » : La somme répartie (${sum}) doit correspondre au total de la ligne (${art.total}).`);
                    return;
                }
                if (art.splits.some(s => !s.code_allocation.trim())) {
                    showToast('error', `Veuillez spécifier un code budgétaire pour chaque part sur « ${art.activite} ».`);
                    return;
                }
            } else if (!(art.codeAllocation?.trim() || art.codeBudget?.trim())) {
                showToast('error', `Veuillez attribuer un code budgétaire valide à la ligne « ${art.activite} ».`);
                return;
            }
        }

        if (hasDepassement) {
            showToast('error', 'Blocage strict : Une ou plusieurs lignes dépassent le solde budgétaire disponible. Veuillez ajuster les imputations ou rejeter le dossier.');
            return;
        }

        setPinSaisi('');
        setPinError(null);
        setPinModalOpen(true);
    };

    const handleConfirmSignature = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selected || !pinSaisi) return;
        if (hasDepassement) return;

        setProcessing(true);
        setPinError(null);

        const articlesPayload = editedArticles.map((art) => ({
            id: art.id,
            activite: art.activite,
            quantiteOuDuree: art.quantiteOuDuree,
            prixUnitaire: art.prixUnitaire,
            code_allocation: art.codeAllocation || art.codeBudget || '',
            splits: art.splits && art.splits.length > 0
                ? art.splits.map((split) => ({
                    id: split.id,
                    code_allocation: split.code_allocation,
                    montant: split.montant,
                }))
                : null,
        }));

        const currentNumero = selected.numero;

        router.patch(
            route('requisitions.finance-decision', selected.id),
            {
                decision: 'approve',
                pin: pinSaisi.trim(),
                observation: observationFinance.trim() || null,
                caisse_decaissement: financeCaisse,
                articles: articlesPayload,
            },
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    setPinModalOpen(false);
                    setSelected(null);
                    setPinSaisi('');
                    setObservationFinance('');
                    router.reload();
                    showToast('success', `Visa Financier validé avec succès sur ${currentNumero}. Transmis au PAM.`);
                },
                onError: (errors) => {
                    setPinError((errors as any).pin || 'Code PIN financier incorrect ou non configuré.');
                },
            }
        );
    };

    const handleRejectFinance = () => {
        if (!selected || !rejectionReason.trim()) {
            showToast('error', 'Veuillez obligatoirement spécifier le motif du rejet financier.');
            return;
        }

        setProcessing(true);
        const currentNumero = selected.numero;

        router.patch(
            route('requisitions.finance-decision', selected.id),
            {
                decision: 'reject',
                pin: '0000',
                motif_rejet: rejectionReason.trim(),
            },
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    setSelected(null);
                    setRejecting(false);
                    setRejectionReason('');
                    router.reload({ preserveUrl: true });
                    showToast('error', `Réquisition ${currentNumero} retournée au Manager de Projet pour arbitrage.`);
                },
                onError: (errors) => {
                    showToast('error', (errors as any).motif_rejet || 'Erreur lors du renvoi.');
                },
            }
        );
    };

    const activeSplitLine = splitModalIdx !== null ? editedArticles[splitModalIdx] : null;
    const splitDraftSum = useMemo(
        () => round(splitDraft.reduce((acc, s) => acc + (Number(s.montant) || 0), 0), 2),
        [splitDraft]
    );
    const splitRemaining = activeSplitLine ? round(activeSplitLine.total - splitDraftSum, 2) : 0;

    return (
        <AppLayout>
            <Head title={__('Direction Financière — Centre Financier')} />

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>{__('Direction Financière')}</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">{__('Étape 3 : Contrôle Budgétaire & Visa Financier')}</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            {__('Contrôle Budgétaire, Sources de Paiement & Visas')}
                        </h1>
                        <p className="text-[12px] text-gray-500 mt-1">
                            {__('Financier :')} <strong className="text-[#0B192C]">{user.name}</strong> {__('• Examen des dossiers après le visa du PM.')}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href={route('finance.budgets.index')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded font-bold text-xs shadow-sm transition"
                        >
                            <PieChart className="w-4 h-4 text-emerald-400" />
                            <span>{__('Centre Budgétaire & Donateurs')}</span>
                        </Link>
                    </div>
                </header>

                {toast && (
                    <div
                        className={`p-3.5 rounded text-xs font-semibold flex justify-between items-center gap-3 border ${
                            toast.type === 'success'
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                : 'bg-red-50 text-red-900 border-red-300'
                        }`}
                    >
                        <div className="flex items-center gap-2">
                            {toast.type === 'success' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                            ) : (
                                <AlertCircle className="w-4 h-4 text-red-700" />
                            )}
                            <span>{toast.message}</span>
                        </div>
                        <button type="button" onClick={() => setToast(null)} className="underline text-[11px]">
                            {__('Fermer')}
                        </button>
                    </div>
                )}

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between border-l-4 border-l-[#F58F20]">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                            {__('En attente de Visa Finance (après PM)')}
                        </span>
                        <p className="text-2xl font-black text-[#F58F20] mt-2">
                            {pendingCount} <span className="text-xs font-normal text-gray-500">{__('dossier(s)')}</span>
                        </p>
                    </div>

                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between border-l-4 border-l-[#04326D]">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                            {__('Approuvées DG (PR en attente)')}
                        </span>
                        <p className="text-2xl font-black text-[#04326D] mt-2">
                            {prReadyCount} <span className="text-xs font-normal text-gray-500">{__('dossier(s)')}</span>
                        </p>
                    </div>

                    <div className="bg-white p-4 rounded border border-[#B2BED6] shadow-sm flex flex-col justify-between border-l-4 border-l-emerald-600">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                            {__('Payment Requests Validés')}
                        </span>
                        <p className="text-2xl font-black text-emerald-700 mt-2">
                            {prValidatedCount} <span className="text-xs font-normal text-gray-500">{__('dossier(s)')}</span>
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Donut Graphique */}
                    <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <PieChart className="w-4 h-4 text-[#04326D]" />
                                <span>{__('Statut Global des Dossiers')}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-500 font-bold">
                                {requisitions.length} {__('Total')}
                            </span>
                        </div>

                        <div className="flex items-center justify-center gap-6 pt-2">
                            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                    <path
                                        className={chartData.isEmpty ? 'text-gray-200' : 'text-[#F58F20]'}
                                        strokeWidth="4"
                                        stroke="currentColor"
                                        fill="none"
                                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                    />
                                    {!chartData.isEmpty && (
                                        <path
                                            className="text-emerald-500 transition-all duration-700 ease-out"
                                            strokeDasharray={`${chartData.pctProcessed}, 100`}
                                            strokeWidth="4"
                                            strokeLinecap="round"
                                            stroke="currentColor"
                                            fill="none"
                                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                        />
                                    )}
                                </svg>
                                <div className="absolute text-center">
                                    <span className="text-xs font-black font-mono text-[#0B192C] block">
                                        {chartData.isEmpty ? '-' : `${chartData.pctProcessed}%`}
                                    </span>
                                    <span className="text-[8px] font-bold uppercase text-gray-400 block -mt-0.5">
                                        {__('Traité')}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-1.5 text-[11px] flex-1">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-gray-600">
                                        <span className={`w-2.5 h-2.5 rounded-full ${chartData.isEmpty ? 'bg-gray-300' : 'bg-emerald-500'}`} />
                                        {__('Traités :')}
                                    </span>
                                    <strong className="font-mono text-emerald-800">
                                        {chartData.processed}
                                    </strong>
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                                    <span className="flex items-center gap-1.5 text-gray-600">
                                        <span className={`w-2.5 h-2.5 rounded-full ${chartData.isEmpty ? 'bg-gray-300' : 'bg-[#F58F20]'}`} />
                                        {__('En attente Finance :')}
                                    </span>
                                    <strong className="font-mono text-[#F58F20]">
                                        {chartData.pending}
                                    </strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Jauge Progression */}
                    <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <BarChart3 className="w-4 h-4 text-emerald-700" />
                                <span>{__('Progression Payment Requests')}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-500 font-bold">
                                {__('Global')}
                            </span>
                        </div>

                        <div className="space-y-2 pt-1 text-xs">
                            <div className="flex justify-between items-center text-[11px]">
                                <span className="text-gray-600">{__('Taux de PR validés :')}</span>
                                <strong className="font-mono text-sm text-[#04326D]">
                                    {gaugeData.pctPaid}%
                                </strong>
                            </div>

                            <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden flex relative">
                                <div
                                    className={`${gaugeData.isEmpty ? 'bg-gray-300' : 'bg-emerald-500'} transition-all duration-700`}
                                    style={{ width: `${gaugeData.pctPaid}%` }}
                                    title={`PR validés: ${gaugeData.pctPaid}%`}
                                />
                                <div
                                    className={`${gaugeData.isEmpty ? 'bg-gray-200' : 'bg-[#04326D]'} transition-all duration-700`}
                                    style={{ width: `${gaugeData.pctReady}%` }}
                                    title={`En attente PR: ${gaugeData.pctReady}%`}
                                />
                            </div>

                            <div className="p-2.5 bg-gray-50 rounded border border-gray-100 space-y-1 text-[11px]">
                                <div className="flex justify-between">
                                    <span className="text-gray-500">{__('Approuvés DG (PR en attente) :')}</span>
                                    <strong className="font-mono text-[#04326D]">{gaugeData.ready}</strong>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">{__('Payment Requests validés :')}</span>
                                    <strong className="font-mono text-emerald-700">{gaugeData.paid}</strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Diagramme à barres */}
                    <div className="bg-white border border-[#B2BED6] rounded-lg p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                                <Activity className="w-4 h-4 text-[#04326D]" />
                                <span>{__('Flux (10 Dernières)')}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-500 font-bold">
                                {__('Max:')} {money(maxReqAmount, 'USD/FC')}
                            </span>
                        </div>

                        <div className="pt-5 flex items-end justify-between h-40 gap-2 relative">
                            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 pb-5">
                                {[1, 2, 3, 4].map(i => <div key={i} className="border-b border-gray-400 w-full h-0" />)}
                            </div>

                            {recentReqs.length === 0 ? (
                                <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs italic pb-5">
                                    {__('Aucune donnée disponible.')}
                                </div>
                            ) : (
                                recentReqs.map((req) => {
                                    const heightPct = Math.max((req.montantTotal / maxReqAmount) * 100, 2);

                                    let barColor = 'bg-gray-400';
                                    if (['completed', 'decaisse', 'cloture'].includes(req.statusCode)) barColor = 'bg-emerald-500';
                                    else if (['ready_for_payment_request', 'pr_draft', 'decaissement_caisse'].includes(req.statusCode)) barColor = 'bg-[#04326D]';
                                    else if (req.canDecide) barColor = 'bg-[#F58F20]';
                                    else if (req.statusCode === 'returned_to_project_manager') barColor = 'bg-red-500';

                                    return (
                                        <div key={req.id} className="relative group flex-1 flex flex-col items-center justify-end h-full">
                                            <div className="absolute bottom-[calc(100%+0.5rem)] mb-0 hidden group-hover:block z-10 w-max max-w-[160px] bg-gray-900 text-white text-[10px] p-2.5 rounded shadow-lg text-center animate-fade-in">
                                                <span className="font-bold border-b border-gray-700 pb-1 mb-1 block">
                                                    {req.numero}
                                                </span>
                                                <span className="font-mono text-xs block text-blue-300">
                                                    {money(req.montantTotal, req.devise)}
                                                </span>
                                                <span className="text-gray-300 block mt-1">{req.statusLabel}</span>
                                            </div>

                                            <div
                                                className={`w-full max-w-[2rem] rounded-t-sm transition-all duration-700 ease-out hover:opacity-80 cursor-pointer ${barColor}`}
                                                style={{ height: `calc(${heightPct}% - 20px)` }}
                                            />
                                            <span className="text-[9px] font-mono mt-2 text-gray-500 truncate w-full text-center h-4">
                                                ...{req.numero.split('/').pop()}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                <SpecialSessionPanel
                    mode="finance"
                    submissionWindow={submissionWindow}
                    sessions={specialSessions}
                    projects={projects}
                />

                {/* Liste des réquisitions */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="border-b px-4 py-3 bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder={__('Recherche instantanée (N°, agent...)')}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 pr-6 py-1 border border-[#B2BED6] rounded text-xs bg-white text-[#0B192C] w-64 focus:outline-none focus:border-[#04326D]"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>

                            <select
                                value={selectedProject}
                                onChange={(e) => setSelectedProject(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold"
                            >
                                <option value="all">{__('Tous les projets')}</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>

                            <select
                                value={selectedCaisse}
                                onChange={(e) => setSelectedCaisse(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold"
                            >
                                <option value="all">{__('Toutes les caisses')}</option>
                                {cashRegisters.map((c) => (
                                    <option key={c.id} value={c.name}>{c.name}</option>
                                ))}
                            </select>

                            <select
                                value={selectedNature}
                                onChange={(e) => setSelectedNature(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold"
                            >
                                <option value="all">{__('Achat & Service')}</option>
                                <option value="Achat">{__('Achat')}</option>
                                <option value="Service">{__('Service')}</option>
                            </select>

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1 text-xs bg-white text-[#0B192C] font-semibold"
                            >
                                <option value="all">{__('Tous les statuts')}</option>
                                <option value="pending">{__('En attente Visa Finance')}</option>
                                <option value="controle_finance">{__('Validées Finance (Attente PAM)')}</option>
                                <option value="ready_for_payment_request">{__('Approuvées DG (Attente PR)')}</option>
                                <option value="completed">{__('Payment Request Validé')}</option>
                                <option value="returned">{__('Renvoyées au PM')}</option>
                            </select>
                        </div>

                        <span className="text-[11px] font-bold text-gray-500 font-mono">
                            {filteredRequisitions.length} {__('dossier(s) trouvé(s)')}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">{__('Numéro')}</th>
                                    <th className="px-4 py-3">{__('Demandeur')}</th>
                                    <th className="px-4 py-3">{__('Projet / Caisse')}</th>
                                    <th className="px-4 py-3">{__('Observation')}</th>
                                    <th className="px-4 py-3 text-right">{__('Montant')}</th>
                                    <th className="px-4 py-3 text-center">{__('Urgence')}</th>
                                    <th className="px-4 py-3 text-center">{__('Statut')}</th>
                                    <th className="px-4 py-3 text-right">{__('Action')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                                {filteredRequisitions.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="py-12 text-center text-gray-400 italic">
                                            {__('Aucune réquisition ne correspond à la recherche et aux filtres.')}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredRequisitions.map((item) => (
                                        <tr key={item.id} className={`transition ${item.is_delayed ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-[#F9F9FF]'}`}>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    {item.is_delayed && (
                                                        <span title="Délai de traitement dépassé (> 48h)">
                                                            <AlertTriangle className="w-4 h-4 text-red-600 animate-pulse" aria-hidden="true" />
                                                        </span>
                                                    )}
                                                    <span className={`font-mono font-bold ${item.is_delayed ? 'text-red-700' : 'text-[#04326D]'}`}>
                                                        {item.numero}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <p className="font-bold text-gray-800">{item.initiateurNom}</p>
                                                <p className="text-[10px] text-gray-400">{item.initiateurRole}</p>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-bold text-[#0B192C]">{item.projet}</p>
                                                <p className="text-[10px] text-gray-500">{item.caisseAttribuee}</p>
                                            </td>
                                            <td className="px-4 py-3.5 max-w-xs truncate" title={item.observation || ''}>
                                                {item.observation || '—'}
                                            </td>
                                            <td className="px-4 py-3.5 text-right font-mono font-bold text-[#0B192C] whitespace-nowrap">
                                                {money(item.montantTotal, item.devise)}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                {item.is_urgent ? (
                                                    <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 font-bold text-[9px] uppercase">
                                                        {__('Urgent')}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 text-[10px]">{__('Normal')}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                <span
                                                    className={`px-2.5 py-0.5 border rounded text-[10px] font-bold ${
                                                        item.statusCode.startsWith('returned_') || item.statusCode === 'rejetee'
                                                            ? 'bg-red-50 text-red-800 border-red-200'
                                                            : item.canDecide
                                                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                              : ['completed', 'decaisse', 'cloture'].includes(item.statusCode)
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                : 'bg-amber-50 text-[#F58F20] border-amber-200'
                                                    }`}
                                                >
                                                    {item.canDecide ? __('À Viser') : item.statusLabel}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDirectorPreviewReq(item)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-semibold transition"
                                                        title={__("Aperçu de l'historique des signatures")}
                                                    >
                                                        <LayoutTemplate className="w-3.5 h-3.5 text-[#04326D]" />
                                                        <span className="hidden xl:inline">{__('Historique Visas')}</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenExamen(item)}
                                                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded font-bold text-xs shadow-sm transition ${
                                                            item.canDecide ? 'bg-[#04326D] hover:bg-[#06428f] text-white' : 'bg-gray-700 hover:bg-gray-800 text-white'
                                                        }`}
                                                    >
                                                        <ShieldCheck className="w-3.5 h-3.5" />
                                                        <span>{item.canDecide ? __('Examiner & Viser') : __('Imputations')}</span>
                                                    </button>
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

            {/* APERÇU CONSOLIDÉ */}
            {directorPreviewReq && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 animate-fade-in">
                    <div className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-5xl w-full p-6 space-y-4 max-h-[95vh] overflow-y-auto">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] bg-blue-100 text-[#04326D] font-bold uppercase px-2 py-0.5 rounded">
                                    {__('Historique des Visas & Approbations')}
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
                                    {__('Projet :')} <strong>{directorPreviewReq.projet}</strong> • {__('Caisse :')} <strong>{directorPreviewReq.caisseAttribuee || 'Non assignée'}</strong>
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
                                {__('Détail des Lignes de Dépenses')} ({directorPreviewReq.lignes.length})
                            </h3>
                            <table className="w-full text-left text-xs border border-gray-200">
                                <thead className="bg-[#0B192C] text-white">
                                    <tr>
                                        <th className="p-2 w-1/3">{__('Désignation')}</th>
                                        <th className="p-2 w-1/3">{__('Code Imputation / Ventilation')}</th>
                                        <th className="p-2 text-right">{__('Total')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-gray-700">
                                    {directorPreviewReq.lignes.map((l) => (
                                        <tr key={l.id}>
                                            <td className="p-2 font-medium">{l.activite}</td>
                                            <td className="p-2 font-mono text-[#04326D]">
                                                {l.splits && l.splits.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {l.splits.map((s, i) => (
                                                            <div key={i} className="flex justify-between items-center bg-blue-50/50 p-1 rounded text-[10px]">
                                                                <span className="font-bold">{s.code_allocation}</span>
                                                                <span className="text-gray-600">{money(s.montant, directorPreviewReq.devise)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    l.codeAllocation || l.codeBudget || '—'
                                                )}
                                            </td>
                                            <td className="p-2 text-right font-mono font-bold text-[#0B192C]">
                                                {money(l.total, directorPreviewReq.devise)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-gray-50 font-bold border-t">
                                    <tr>
                                        <td colSpan={2} className="p-2 text-right">{__('Total Général :')}</td>
                                        <td className="p-2 text-right text-sm font-mono text-[#04326D]">
                                            {money(directorPreviewReq.montantTotal, directorPreviewReq.devise)}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div className="flex justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setDirectorPreviewReq(null)}
                                className="px-4 py-2 bg-gray-800 text-white rounded text-xs font-semibold hover:bg-black transition"
                            >
                                {__('Fermer')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODALE D'EXAMEN & D'IMPUTATION FINANCIÈRE */}
            {selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
                    <div
                        className="w-full max-w-[95vw] lg:max-w-7xl max-h-[95vh] overflow-y-auto bg-white border border-[#B2BED6] shadow-2xl rounded p-6 space-y-4 animate-slide-down flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="flex items-start justify-between border-b pb-3 shrink-0">
                            <div>
                                <span className="text-[10px] uppercase font-bold text-[#F58F20] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded tracking-wider">
                                    {__('Étape 3 : Contrôle Budgétaire & Visa Financier (Après PM)')}
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-1.5">
                                    {__('Réquisition N°')} {selected.numero} ({selected.nature})
                                </h2>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {__('Demandeur :')} <strong>{selected.initiateurNom}</strong> • {__('Projet :')} {selected.projet}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelected(null)}
                                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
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

                        {selected.canDecide && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shrink-0">
                                <div>
                                    <strong className="text-[#F58F20] block">{__('Caisse / Source de paiement ciblée')}</strong>
                                    <span className="text-amber-900 text-[11px]">
                                        {__('La caisse choisie détermine le compte utilisé sur le Payment Request')} ({selected.devise}).
                                    </span>
                                </div>
                                <select
                                    value={financeCaisse}
                                    onChange={(e) => setFinanceCaisse(e.target.value)}
                                    className="border border-amber-300 rounded px-3 py-1.5 text-xs font-bold text-[#0B192C] bg-white min-w-[200px] focus:outline-none focus:border-[#F58F20]"
                                >
                                    {cashRegisters.filter(c => c.devise === selected.devise).length === 0 && (
                                        <option value="">-- Aucune caisse en {selected.devise} --</option>
                                    )}
                                    {cashRegisters.filter(c => c.devise === selected.devise).map((c) => (
                                        <option key={c.id} value={c.name}>
                                            {c.name} ({c.devise})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {selected.observation && (
                            <div className="p-3 bg-amber-50 border-l-4 border-[#F58F20] text-xs text-gray-800 rounded-r shrink-0">
                                <strong>{__('Observation initiale :')}</strong> {selected.observation}
                            </div>
                        )}

                        {selected.derniere_observation && (
                            <div className="p-3 bg-blue-50 border-l-4 border-[#04326D] text-xs text-gray-800 rounded-r shrink-0">
                                <strong>{__('Dernière remarque enregistrée :')}</strong> {selected.derniere_observation}
                            </div>
                        )}

                        <div className="flex-1 min-h-0 flex flex-col">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 shrink-0">
                                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                                    {__('Contrôle et Ajustement des Imputations Budgétaires')}
                                </h3>
                                {selected.canDecide && (
                                    <span className="text-[10px] text-[#04326D] font-bold flex items-center gap-1 bg-blue-50 px-2 py-1 rounded">
                                        <Coins className="w-3.5 h-3.5 text-[#04326D]" />
                                        {__('Modifiez la désignation, l’imputation ou cliquez sur « Ventiler » pour ouvrir le panneau de découpage.')}
                                    </span>
                                )}
                            </div>

                            <div className="border border-[#B2BED6] rounded overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[#0B192C] text-white font-bold">
                                            <th className="p-2.5 min-w-[170px]">{__('Désignation')}</th>
                                            <th className="p-2.5 w-20 text-center">{__('Qté/Durée')}</th>
                                            <th className="p-2.5 w-24 text-right">{__('P.U.')}</th>
                                            <th className="p-2.5 min-w-[260px] max-w-[310px]">{__('Code Imputé / Ventilation')}</th>
                                            <th className="p-2.5 text-right whitespace-nowrap">{__('Solde Dispo')}</th>
                                            <th className="p-2.5 text-right whitespace-nowrap">{__('Total Ligne')}</th>
                                            <th className="p-2.5 text-center whitespace-nowrap">{__('Faisabilité')}</th>
                                            <th className="p-2.5 min-w-[140px]">{__('Justificatifs')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E2E8F0] text-gray-700">
                                        {editedArticles.map((line, artIdx) => {
                                            const hasSplits = Boolean(line.splits && line.splits.length > 0);
                                            const currentCode = line.codeAllocation ?? line.codeBudget ?? '';
                                            const matchedLine = getBudgetLineObject(currentCode, selected.project_id);
                                            const soldeDispo = matchedLine ? matchedLine.solde : line.budget_solde_actuel;
                                            const depassement = soldeDispo !== null && soldeDispo !== undefined && line.total > soldeDispo && !hasSplits;

                                            const sumSplits = hasSplits ? round(line.splits!.reduce((acc, s) => acc + s.montant, 0), 2) : 0;
                                            const splitDifference = hasSplits ? round(line.total - sumSplits, 2) : 0;
                                            const isSplitExact = hasSplits && Math.abs(splitDifference) <= 0.05;
                                            const splitOverdraft = hasSplits && line.splits!.some((s) => {
                                                const bl = getBudgetLineObject(s.code_allocation, selected.project_id);
                                                return bl ? s.montant > bl.solde : false;
                                            });

                                            return (
                                                <tr key={line.id} className={(depassement && !hasSplits) || splitOverdraft ? 'bg-red-50/60 font-semibold' : ''}>
                                                    <td className="p-2.5 align-top">
                                                        {selected.canDecide ? (
                                                            <textarea
                                                                rows={2}
                                                                value={line.activite}
                                                                onChange={(e) => updateArticleField(artIdx, 'activite', e.target.value)}
                                                                className="w-full border border-gray-300 rounded p-1.5 text-xs font-semibold focus:border-[#04326D] resize-none focus:ring-1 focus:ring-[#04326D]"
                                                            />
                                                        ) : (
                                                            <span className="font-medium max-w-[200px] truncate block" title={line.activite}>{line.activite}</span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 align-top text-center font-mono text-gray-600 bg-gray-50">
                                                        {line.quantiteOuDuree}
                                                    </td>
                                                    <td className="p-2.5 align-top text-right font-mono text-gray-600 bg-gray-50 whitespace-nowrap">
                                                        {money(line.prixUnitaire, selected.devise)}
                                                    </td>
                                                    <td className="p-2.5 align-top w-[280px]">
                                                        {!hasSplits ? (
                                                            <div className="space-y-1.5">
                                                                {selected.canDecide ? (
                                                                    <>
                                                                        <BudgetLineSearchPicker
                                                                            currentCode={currentCode}
                                                                            projectId={selected.project_id}
                                                                            allBudgetLines={allBudgetLines}
                                                                            lineTotal={line.total}
                                                                            devise={selected.devise}
                                                                            onSelectCode={(code) => {
                                                                                const newArticles = [...editedArticles];
                                                                                newArticles[artIdx].codeAllocation = code;
                                                                                setEditedArticles(newArticles);
                                                                            }}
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
                                                                            {line.codeAllocation || line.codeBudget || 'Non attribué'}
                                                                        </span>
                                                                        <span className="text-[10px] text-gray-500 block truncate" title={line.libelleAllocation || ''}>
                                                                            {line.libelleAllocation || __('Non assigné')}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <div className="p-2 bg-purple-50/70 border border-purple-200 rounded space-y-1.5">
                                                                <div className="flex items-center justify-between text-[10.5px] font-bold">
                                                                    <span className="text-purple-900 flex items-center gap-1">
                                                                        <Layers className="w-3 h-3" />
                                                                        {line.splits!.length} {__('codes')}
                                                                    </span>
                                                                    <span className={isSplitExact ? 'text-emerald-700' : 'text-red-700'}>
                                                                        {isSplitExact ? '✓ Exact' : `⚠️ Écart ${money(splitDifference, selected.devise)}`}
                                                                    </span>
                                                                </div>

                                                                <div className="space-y-1">
                                                                    {line.splits!.map((s, spIdx) => (
                                                                        <div key={spIdx} className="flex items-center justify-between bg-white px-2 py-0.5 rounded border border-purple-100 text-[10.5px]">
                                                                            <span className="font-mono font-bold text-purple-800 truncate">{s.code_allocation}</span>
                                                                            <span className="font-mono font-semibold text-gray-700 ml-2 shrink-0">{money(s.montant, selected.devise)}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>

                                                                {selected.canDecide && (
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
                                                    <td className="p-2.5 align-top text-right font-mono font-bold whitespace-nowrap">
                                                        {hasSplits ? (
                                                            <span className="text-[10px] text-purple-700 font-semibold">{__('Multi-lignes')}</span>
                                                        ) : soldeDispo !== null && soldeDispo !== undefined ? (
                                                            money(soldeDispo, selected.devise)
                                                        ) : (
                                                            <span className="text-gray-400 font-normal">{__('Non défini')}</span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 align-top text-right font-mono font-black whitespace-nowrap text-[#0B192C] bg-gray-50">
                                                        {money(line.total, selected.devise)}
                                                    </td>
                                                    <td className="p-2.5 align-top text-center whitespace-nowrap">
                                                        {hasSplits ? (
                                                            splitOverdraft ? (
                                                                <span className="px-2 py-0.5 rounded bg-red-100 border border-red-200 text-red-800 text-[10px] font-bold">
                                                                    {__('Dépassement')}
                                                                </span>
                                                            ) : isSplitExact ? (
                                                                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                                                    {__('Ventilé OK')}
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                                                    {__('Écart')}
                                                                </span>
                                                            )
                                                        ) : soldeDispo === null || soldeDispo === undefined ? (
                                                            <span className="text-[10px] text-gray-400">{__('À vérifier')}</span>
                                                        ) : depassement ? (
                                                            <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-800 text-[10px] font-bold">
                                                                {__('Dépassement crédit')}
                                                            </span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                                                {__('Crédit suffisant')}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-2.5 align-top">
                                                        {line.justificatifs.length > 0 ? (
                                                            <div className="space-y-1">
                                                                {line.justificatifs.map((f) => (
                                                                    <div key={f.id} className="flex items-center justify-between text-[10px] bg-gray-50 border border-gray-200 text-[#0B192C] px-2 py-0.5 rounded">
                                                                        <span className="truncate max-w-[100px]">{f.nom}</span>
                                                                        {f.fileUrl && (
                                                                            <a href={f.fileUrl} target="_blank" rel="noreferrer" className="text-[#04326D] underline font-bold ml-1 shrink-0">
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
                                            <td colSpan={5} className="p-2.5 text-right">{__('Total Dossier :')}</td>
                                            <td className="p-2.5 text-right font-mono text-sm text-[#0B192C]">
                                                {money(selected.montantTotal, selected.devise)}
                                            </td>
                                            <td colSpan={2} />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>

                        {selected.canDecide && (
                            <div className="border-t pt-4 space-y-3 shrink-0">
                                {!rejecting ? (
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-[11px] font-bold text-gray-700 mb-1">
                                                {__('Observation / Note financière (Optionnel lors de la validation) :')}
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={observationFinance}
                                                onChange={(e) => setObservationFinance(e.target.value)}
                                                placeholder="Ajouter une observation ou remarque pour le PAM et la Direction Générale..."
                                                className="w-full border border-gray-300 rounded p-2 text-xs focus:outline-none focus:border-[#04326D] focus:ring-1 focus:ring-[#04326D]"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between pt-2">
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(true)}
                                                className="px-3.5 py-2 border border-red-300 text-red-600 hover:bg-red-50 rounded text-xs font-bold transition"
                                            >
                                                <Ban className="w-3.5 h-3.5 inline mr-1" />
                                                {__('Rejeter (Renvoi au Manager Projet)')}
                                            </button>

                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelected(null)}
                                                    className="px-3.5 py-2 border rounded text-xs font-semibold text-gray-600 hover:bg-gray-50"
                                                >
                                                    {__('Fermer')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleTriggerApprove}
                                                    disabled={!financeCaisse || hasDepassement}
                                                    className={`px-4 py-2 text-white rounded text-xs font-bold shadow transition ${
                                                        !financeCaisse || hasDepassement
                                                            ? 'bg-gray-400 cursor-not-allowed opacity-60'
                                                            : 'bg-[#04326D] hover:bg-[#06428f]'
                                                    }`}
                                                    title={hasDepassement ? __('Validation bloquée : dépassement budgétaire') : !financeCaisse ? __('Veuillez sélectionner une caisse') : __('Valider')}
                                                >
                                                    {!financeCaisse ? __('Caisse manquante') : hasDepassement ? __('Validation Bloquée') : __('Enregistrer & Viser aux Finances (PIN)')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-red-50 p-4 rounded border border-red-200 space-y-3">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-xs font-bold text-red-800 uppercase">
                                                {__('Motif du Rejet (Retour au Manager de Projet) *')}
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(false)}
                                                className="text-xs text-gray-500 hover:underline"
                                            >
                                                {__('Annuler')}
                                            </button>
                                        </div>
                                        <textarea
                                            rows={3}
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                            placeholder="Précisez obligatoirement le motif financier (dépassement, code non valide, etc.). Le dossier sera renvoyé au Chef de Projet."
                                            className="w-full border border-red-300 rounded p-2 text-xs bg-white focus:outline-none"
                                            required
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setRejecting(false)}
                                                className="px-3 py-1.5 border rounded text-xs bg-white text-gray-700"
                                            >
                                                {__('Annuler')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleRejectFinance}
                                                disabled={processing || !rejectionReason.trim()}
                                                className="px-4 py-1.5 bg-[#DC2626] hover:bg-[#b91c1c] text-white rounded text-xs font-bold shadow disabled:opacity-50"
                                            >
                                                {__('Confirmer le Rejet au Chef de Projet')}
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
            {selected && activeSplitLine && splitModalIdx !== null && (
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

                        {/* Barre de suivi du reste à répartir */}
                        <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded p-3 text-xs shrink-0">
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Total Ligne</span>
                                <strong className="font-mono text-sm text-[#0B192C]">{money(activeSplitLine.total, selected.devise)}</strong>
                            </div>
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Montant Ventilé</span>
                                <strong className="font-mono text-sm text-purple-800">{money(splitDraftSum, selected.devise)}</strong>
                            </div>
                            <div>
                                <span className="text-[10px] uppercase font-bold text-gray-500 block">Reste à répartir</span>
                                <strong className={`font-mono text-sm ${Math.abs(splitRemaining) <= 0.05 ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {Math.abs(splitRemaining) <= 0.05 ? '✓ 0,00 (Exact)' : money(splitRemaining, selected.devise)}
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
                                        <BudgetLineSearchPicker
                                            currentCode={split.code_allocation}
                                            projectId={selected.project_id}
                                            allBudgetLines={allBudgetLines}
                                            lineTotal={split.montant}
                                            devise={selected.devise}
                                            onSelectCode={(code) => updateDraftSplitRow(spIdx, 'code_allocation', code)}
                                        />
                                    </div>

                                    <div className="sm:w-44 shrink-0">
                                        <label className="block text-[10px] font-bold uppercase text-purple-900 mb-1">
                                            Montant ({selected.devise})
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

            {/* MODALE DU PIN FINANCIER AVEC RÉCAPITULATIF DES IMPUTATIONS */}
            {pinModalOpen && selected && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 animate-fade-in">
                    <div className="bg-white rounded border-2 border-[#04326D] shadow-2xl max-w-md w-full p-6 space-y-4 animate-slide-down">
                        <div className="text-center border-b pb-3">
                            <div className="w-12 h-12 mx-auto rounded bg-blue-50 border border-blue-100 flex items-center justify-center mb-2">
                                <Lock className="w-5 h-5 text-[#04326D]" />
                            </div>
                            <h3 className="text-sm font-bold uppercase text-[#0B192C] tracking-wide">
                                {__('Signature Finale & Visa Financier')}
                            </h3>
                            <p className="text-[11px] text-gray-500 mt-1">
                                {__('Réquisition N°')} <strong className="font-mono text-[#04326D]">{selected.numero}</strong>
                            </p>
                        </div>

                        <div className="bg-gray-50 border border-gray-200 rounded p-3 text-xs max-h-52 overflow-y-auto">
                            <h4 className="font-bold text-gray-700 flex items-center gap-1.5 uppercase tracking-wider text-[10px] mb-2 border-b border-gray-200 pb-1">
                                <FileText className="w-3.5 h-3.5" />
                                {__('Récapitulatif des Imputations (Validation Finale)')}
                            </h4>
                            <ul className="space-y-3">
                                {editedArticles.map((art, idx) => (
                                    <li key={idx} className="flex flex-col">
                                        <span className="font-semibold text-gray-800 text-[11px] mb-0.5 leading-tight">{art.activite}</span>
                                        {art.splits && art.splits.length > 0 ? (
                                            <div className="pl-3 border-l-2 border-purple-300 space-y-1 mt-0.5">
                                                {art.splits.map((s, i) => (
                                                    <div key={i} className="flex justify-between items-center text-[10px]">
                                                        <span className="font-mono font-bold text-purple-700 bg-purple-50 px-1 rounded">{s.code_allocation || __('Code manquant')}</span>
                                                        <span className="text-gray-600">{money(s.montant, selected.devise)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="flex justify-between items-center text-[10px] pl-3 border-l-2 border-[#04326D] mt-0.5">
                                                <span className="font-mono font-bold text-[#04326D] bg-blue-50 px-1 rounded">
                                                    {art.codeAllocation || art.codeBudget || __('Non attribué')}
                                                </span>
                                                <span className="text-gray-600">{money(art.total, selected.devise)}</span>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-3 pt-2 border-t border-gray-200 flex flex-col gap-1.5">
                                <div className="flex justify-between items-center text-[11px] text-gray-600">
                                    <span>{__('Caisse / Source Sélectionnée :')}</span>
                                    <span className="font-bold text-[#0B192C]">{financeCaisse}</span>
                                </div>
                                <div className="flex justify-between items-center font-bold text-[#0B192C]">
                                    <span>{__('Total de la réquisition :')}</span>
                                    <span className="text-[#04326D] font-mono text-sm">{money(selected.montantTotal, selected.devise)}</span>
                                </div>
                            </div>
                        </div>

                        {pinError && (
                            <div className="p-2.5 bg-red-50 border border-red-300 text-red-800 rounded text-xs text-center font-semibold">
                                {pinError}
                            </div>
                        )}

                        <form onSubmit={handleConfirmSignature} className="space-y-3 text-xs pt-1">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">
                                    {__('Saisissez votre Code PIN personnel financier *')}
                                </label>
                                <div className="relative">
                                    <KeyRound className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="password"
                                        maxLength={6}
                                        placeholder="••••"
                                        value={pinSaisi}
                                        onChange={(e) => setPinSaisi(e.target.value)}
                                        className="w-full pl-8 pr-3 py-2 border border-[#B2BED6] rounded text-lg font-mono tracking-widest text-center text-[#0B192C] focus:outline-none focus:border-[#04326D]"
                                        autoFocus
                                        required
                                    />
                                </div>
                            </div>

                            <p className="text-[10px] text-gray-400 leading-tight text-center">
                                {__('En signant, vous validez définitivement ces imputations et transmettez le dossier au PAM.')}
                            </p>

                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setPinModalOpen(false)}
                                    className="px-3.5 py-1.5 border border-[#B2BED6] rounded text-xs text-gray-600 hover:bg-gray-50"
                                >
                                    {__('Annuler')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-4 py-1.5 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow transition disabled:opacity-50"
                                >
                                    {processing ? __('Signature...') : __('Signer & Valider')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {correcting && (
                <RequisitionCorrectionForm
                    key={correcting.id}
                    requisition={correcting}
                    budgetLines={allBudgetLines}
                    onClose={() => setCorrecting(null)}
                    onSuccess={() => {
                        setCorrecting(null);
                        router.reload({ preserveUrl: true });
                        showToast('success', `Réquisition ${correcting.numero} corrigée.`);
                    }}
                />
            )}
        </AppLayout>
    );
}