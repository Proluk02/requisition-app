import { useMemo, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    PieChart,
    FileSpreadsheet,
    Plus,
    Search,
    Users,
    CheckCircle2,
    AlertCircle,
    AlertTriangle,
    X,
    Upload,
    Layers,
    Pencil,
    Trash2,
    CheckSquare,
    Square,
    MinusSquare,
    Loader2,
    RotateCcw,
    Calculator,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface ProjectOption {
    id: string;
    name: string;
    full_name: string;
}

interface DonorOption {
    id: string;
    name: string;
    code: string;
    description?: string | null;
}

interface DonorSummary {
    id: string;
    name: string;
    code: string;
    description?: string | null;
    lines_count: number;
    total_budget_usd: number;
    montant_engage_usd: number;
    montant_decaisse_usd: number;
    solde_usd: number;
    taux_consommation: number;
}

interface BudgetLineItem {
    id: string;
    code: string;
    category_code?: string | null;
    subcategory_code?: string | null;
    descript_code?: string | null;
    split_code?: string | null;
    libelle: string;
    devise: string;
    project_id: string;
    project_name: string;
    donor_id: string | null;
    donor_name: string;
    budget_initial: number;
    montant_engage: number;
    montant_decaisse: number;
    solde: number;
    taux_consommation: number;
}

interface StatsBudgets {
    totalInitialUSD: number;
    totalEngageUSD: number;
    totalDecaisseUSD: number;
    totalSoldeUSD: number;
    totalLinesCount: number;
}

interface Props extends PageProps {
    projects: ProjectOption[];
    donors: DonorOption[];
    donorsSummary: DonorSummary[];
    budgetLines: BudgetLineItem[];
    stats: StatsBudgets;
}

type DeleteTarget =
    | { type: 'single_line'; line: BudgetLineItem }
    | { type: 'bulk_lines'; lines: BudgetLineItem[] }
    | { type: 'donor'; donor: DonorSummary };

const money = (n: number, currency = '$') =>
    `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${currency}`;

export default function BudgetIndex({
    projects = [],
    donors = [],
    donorsSummary = [],
    budgetLines = [],
}: Props) {
    const { __ } = useTranslation();
    const { flash } = usePage<PageProps>().props;

    const [activeTab, setActiveTab] = useState<'lignes' | 'donateurs'>('lignes');

    const [projectFilter, setProjectFilter] = useState('all');
    const [donorFilter, setDonorFilter] = useState('all');
    const [search, setSearch] = useState('');

    const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);

    const [importModalOpen, setImportModalOpen] = useState(false);
    const [donorModalOpen, setDonorModalOpen] = useState(false);
    const [lineModalOpen, setLineModalOpen] = useState(false);

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [editingLine, setEditingLine] = useState<BudgetLineItem | null>(null);
    const [editingDonor, setEditingDonor] = useState<DonorSummary | DonorOption | null>(null);

    const importForm = useForm<{ project_id: string; file: File | null }>({
        project_id: projects.length > 0 ? projects[0].id : '',
        file: null,
    });

    const donorForm = useForm({
        name: '',
        code: '',
        description: '',
    });

    const lineForm = useForm({
        project_id: projects.length > 0 ? projects[0].id : '',
        donor_id: '',
        category_code: '',
        subcategory_code: '',
        descript_code: '',
        split_code: '',
        code: '',
        libelle: '',
        devise: 'USD',
        budget_initial: '',
    });

    const handleFullCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        const parts = val.split('.');
        lineForm.setData((data) => ({
            ...data,
            code: val,
            category_code: parts[0] || '',
            subcategory_code: parts[1] || '',
            descript_code: parts[2] || '',
            split_code: parts.slice(3).join('.') || '',
        }));
    };

    const handleSegmentChange = (
        field: 'category_code' | 'subcategory_code' | 'descript_code' | 'split_code',
        value: string
    ) => {
        lineForm.setData((data) => {
            const updated = { ...data, [field]: value };
            const parts = [
                updated.category_code,
                updated.subcategory_code,
                updated.descript_code,
                updated.split_code,
            ].filter((p) => p && p.trim() !== '');

            return { ...updated, code: parts.join('.') };
        });
    };

    const filteredBudgetLines = useMemo(() => {
        const q = search.trim().toLowerCase();

        return budgetLines.filter((line) => {
            if (projectFilter !== 'all' && line.project_id !== projectFilter) return false;
            if (donorFilter !== 'all' && line.donor_id !== donorFilter) return false;
            if (q) {
                const matchCode = line.code.toLowerCase().includes(q);
                const matchLibelle = line.libelle.toLowerCase().includes(q);
                const matchProject = line.project_name?.toLowerCase().includes(q) ?? false;
                const matchDonor = line.donor_name?.toLowerCase().includes(q) ?? false;
                if (!matchCode && !matchLibelle && !matchProject && !matchDonor) return false;
            }
            return true;
        });
    }, [budgetLines, projectFilter, donorFilter, search]);

    const dynamicStats = useMemo(() => {
        const linesUSD = filteredBudgetLines.filter((l) => l.devise === 'USD');
        return {
            totalInitialUSD: linesUSD.reduce((acc, l) => acc + l.budget_initial, 0),
            totalEngageUSD: linesUSD.reduce((acc, l) => acc + l.montant_engage, 0),
            totalDecaisseUSD: linesUSD.reduce((acc, l) => acc + l.montant_decaisse, 0),
            totalSoldeUSD: linesUSD.reduce((acc, l) => acc + l.solde, 0),
            totalLinesCount: filteredBudgetLines.length,
        };
    }, [filteredBudgetLines]);

    const filteredDonorsSummary = useMemo(() => {
        const q = search.trim().toLowerCase();
        return donorsSummary.filter((d) => {
            if (donorFilter !== 'all' && d.id !== donorFilter) return false;
            if (q) return d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
            return true;
        });
    }, [donorsSummary, donorFilter, search]);

    const hasActiveFilters = projectFilter !== 'all' || donorFilter !== 'all' || search !== '';

    const handleResetFilters = () => {
        setProjectFilter('all');
        setDonorFilter('all');
        setSearch('');
    };

    const isAllSelected = filteredBudgetLines.length > 0 && filteredBudgetLines.every((l) => selectedLineIds.includes(l.id));
    const isSomeSelected = selectedLineIds.length > 0 && !isAllSelected;

    const handleToggleSelectAll = () => {
        if (isAllSelected) setSelectedLineIds([]);
        else setSelectedLineIds(filteredBudgetLines.map((l) => l.id));
    };

    const handleToggleSelectLine = (id: string) => {
        setSelectedLineIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
    };

    const selectedLinesObjects = useMemo(() => {
        return filteredBudgetLines.filter((l) => selectedLineIds.includes(l.id));
    }, [filteredBudgetLines, selectedLineIds]);

    const triggerDeleteSingleLine = (line: BudgetLineItem) => {
        setDeleteTarget({ type: 'single_line', line });
        setDeleteModalOpen(true);
    };

    const triggerDeleteBulkLines = () => {
        if (selectedLinesObjects.length === 0) return;
        setDeleteTarget({ type: 'bulk_lines', lines: selectedLinesObjects });
        setDeleteModalOpen(true);
    };

    const triggerDeleteDonor = (donor: DonorSummary) => {
        setDeleteTarget({ type: 'donor', donor });
        setDeleteModalOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) return;
        setIsDeleting(true);

        if (deleteTarget.type === 'single_line') {
            router.delete(route('finance.budgets.lines.destroy', { budgetLine: deleteTarget.line.id }), {
                preserveScroll: true,
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleteModalOpen(false);
                    setDeleteTarget(null);
                    setSelectedLineIds((prev) => prev.filter((id) => id !== deleteTarget.line.id));
                },
            });
        } else if (deleteTarget.type === 'bulk_lines') {
            const deletableLines = deleteTarget.lines.filter((l) => l.montant_engage === 0 && l.montant_decaisse === 0);
            if (deletableLines.length === 0) {
                setIsDeleting(false);
                setDeleteModalOpen(false);
                return;
            }
            let completed = 0;
            deletableLines.forEach((l) => {
                router.delete(route('finance.budgets.lines.destroy', { budgetLine: l.id }), {
                    preserveScroll: true,
                    onFinish: () => {
                        completed++;
                        if (completed === deletableLines.length) {
                            setIsDeleting(false);
                            setDeleteModalOpen(false);
                            setDeleteTarget(null);
                            setSelectedLineIds([]);
                        }
                    },
                });
            });
        } else if (deleteTarget.type === 'donor') {
            router.delete(route('finance.donors.destroy', { donor: deleteTarget.donor.id }), {
                preserveScroll: true,
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleteModalOpen(false);
                    setDeleteTarget(null);
                },
            });
        }
    };

    const handleImportSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        importForm.post(route('finance.budgets.import'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setImportModalOpen(false);
                importForm.reset('file');
            },
        });
    };

    const openCreateDonorModal = () => {
        setEditingDonor(null);
        donorForm.reset();
        donorForm.clearErrors();
        setDonorModalOpen(true);
    };

    const openEditDonorModal = (donor: DonorSummary | DonorOption) => {
        setEditingDonor(donor);
        donorForm.clearErrors();
        donorForm.setData({
            name: donor.name,
            code: donor.code,
            description: donor.description ?? '',
        });
        setDonorModalOpen(true);
    };

    const handleDonorSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingDonor) {
            donorForm.put(route('finance.donors.update', { donor: editingDonor.id }), {
                preserveScroll: true,
                onSuccess: () => {
                    setDonorModalOpen(false);
                    donorForm.reset();
                    setEditingDonor(null);
                },
            });
        } else {
            donorForm.post(route('finance.donors.store'), {
                preserveScroll: true,
                onSuccess: () => {
                    setDonorModalOpen(false);
                    donorForm.reset();
                },
            });
        }
    };

    const openCreateLineModal = () => {
        setEditingLine(null);
        lineForm.reset();
        lineForm.clearErrors();
        lineForm.setData({
            project_id: projects.length > 0 ? projects[0].id : '',
            donor_id: '',
            category_code: '',
            subcategory_code: '',
            descript_code: '',
            split_code: '',
            code: '',
            libelle: '',
            devise: 'USD',
            budget_initial: '',
        });
        setLineModalOpen(true);
    };

    const openEditLineModal = (line: BudgetLineItem) => {
        setEditingLine(line);
        lineForm.clearErrors();
        lineForm.setData({
            project_id: line.project_id,
            donor_id: line.donor_id ?? '',
            category_code: line.category_code ?? '',
            subcategory_code: line.subcategory_code ?? '',
            descript_code: line.descript_code ?? '',
            split_code: line.split_code ?? '',
            code: line.code,
            libelle: line.libelle,
            devise: line.devise,
            budget_initial: line.budget_initial.toString(),
        });
        setLineModalOpen(true);
    };

    const handleLineSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingLine) {
            lineForm.put(route('finance.budgets.lines.update', { budgetLine: editingLine.id }), {
                preserveScroll: true,
                onSuccess: () => {
                    setLineModalOpen(false);
                    lineForm.reset();
                    setEditingLine(null);
                },
            });
        } else {
            lineForm.post(route('finance.budgets.lines.store'), {
                preserveScroll: true,
                onSuccess: () => {
                    setLineModalOpen(false);
                    lineForm.reset();
                },
            });
        }
    };

    return (
        <AppLayout>
            <Head title={__('Centre Budgétaire & Suivi Donateurs')} />

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <PieChart className="w-3.5 h-3.5 text-primary" />
                            <span>{__('Direction Financière')}</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">{__('Centre Budgétaire')}</span>
                        </nav>
                        <h1>{__('Gestion des Budgets & Donateurs')}</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {__('Maquette budgétaire de référence, codification analytique et suivi instantané des consommations.')}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={openCreateDonorModal}
                            className="erp-btn-secondary"
                        >
                            <Users className="w-4 h-4 text-primary" />
                            <span>{__('Nouveau Donateur')}</span>
                        </button>

                        <button
                            type="button"
                            onClick={openCreateLineModal}
                            className="erp-btn-secondary"
                        >
                            <Plus className="w-4 h-4 text-primary" />
                            <span>{__('Nouvelle Ligne')}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setImportModalOpen(true)}
                            className="erp-btn-primary"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                            <span>{__('Importer Budget Excel')}</span>
                        </button>
                    </div>
                </header>

                {flash?.success && (
                    <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* Cartes KPI */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="erp-card p-4 flex flex-col justify-between">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">{__('Budget Alloué')}</span>
                        <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">{money(dynamicStats.totalInitialUSD, 'USD')}</p>
                        <span className="text-[10.5px] text-slate-400 mt-1">{__('Sur')} {dynamicStats.totalLinesCount} {__('ligne(s) affichée(s)')}</span>
                    </div>
                    <div className="erp-card p-4 flex flex-col justify-between border-l-4 border-l-amber-500">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">{__('Montant Engagé (Visas)')}</span>
                        <p className="text-2xl font-bold text-amber-700 mt-2 font-mono tabular-nums">{money(dynamicStats.totalEngageUSD, 'USD')}</p>
                        <span className="text-[10.5px] text-slate-400 mt-1">{__('Circuit de validation')}</span>
                    </div>
                    <div className="erp-card p-4 flex flex-col justify-between border-l-4 border-l-emerald-600">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">{__('Montant Décaissé (Caisse)')}</span>
                        <p className="text-2xl font-bold text-emerald-700 mt-2 font-mono tabular-nums">{money(dynamicStats.totalDecaisseUSD, 'USD')}</p>
                        <span className="text-[10.5px] text-slate-400 mt-1">{__('Sorties effectives')}</span>
                    </div>
                    <div className="bg-sidebar p-4 rounded-md text-white shadow-card flex flex-col justify-between">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">{__('Solde Budgétaire Disponible')}</span>
                        <p className="text-2xl font-bold text-white mt-2 font-mono tabular-nums">{money(dynamicStats.totalSoldeUSD, 'USD')}</p>
                        <span className="text-[10.5px] text-slate-400 mt-1">{__('Reliquat net disponible')}</span>
                    </div>
                </div>

                {selectedLineIds.length > 0 && activeTab === 'lignes' && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-md flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-2">
                            <CheckSquare className="w-4 h-4 text-primary" />
                            <span className="text-xs font-semibold text-slate-900">
                                {selectedLineIds.length} {__('ligne')}{selectedLineIds.length > 1 ? __('s') : ''} {__('sélectionnée')}{selectedLineIds.length > 1 ? __('s') : ''}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedLineIds([])}
                                className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 font-medium"
                            >
                                {__('Tout désélectionner')}
                            </button>
                            <button
                                type="button"
                                onClick={triggerDeleteBulkLines}
                                className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold transition-colors shadow-sm"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{__('Supprimer la sélection')}</span>
                            </button>
                        </div>
                    </div>
                )}

                <div className="erp-card overflow-hidden">
                    <div className="border-b border-slate-200 px-4 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab('lignes')}
                                className={`inline-flex items-center gap-2 pb-3 px-3 border-b-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                                    activeTab === 'lignes'
                                        ? 'border-primary text-primary'
                                        : 'border-transparent text-slate-500 hover:text-slate-900'
                                }`}
                            >
                                <Layers className="w-3.5 h-3.5" />
                                <span>{__('Lignes Budgétaires')}</span>
                                <span className="ml-1 text-[10.5px] px-1.5 py-0.5 rounded-full bg-blue-50 text-primary font-bold tabular-nums">
                                    {filteredBudgetLines.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('donateurs')}
                                className={`inline-flex items-center gap-2 pb-3 px-3 border-b-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                                    activeTab === 'donateurs'
                                        ? 'border-primary text-primary'
                                        : 'border-transparent text-slate-500 hover:text-slate-900'
                                }`}
                            >
                                <Users className="w-3.5 h-3.5" />
                                <span>{__('Suivi par Donateur')}</span>
                                <span className="ml-1 text-[10.5px] px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold tabular-nums">
                                    {filteredDonorsSummary.length}
                                </span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pb-2 sm:pb-0">
                            <select
                                value={projectFilter}
                                onChange={(e) => setProjectFilter(e.target.value)}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">{__('Tous les projets')}</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>

                            <select
                                value={donorFilter}
                                onChange={(e) => setDonorFilter(e.target.value)}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">{__('Tous les donateurs')}</option>
                                {donors.map((d) => (
                                    <option key={d.id} value={d.id}>{d.name}</option>
                                ))}
                            </select>

                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder={__('Code ou libellé...')}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="erp-input pl-8 pr-7 w-52"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-slate-100 transition-colors"
                                    title={__('Réinitialiser les filtres')}
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {activeTab === 'lignes' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr>
                                        <th className="erp-table-th py-3 px-3 text-center w-10">
                                            <button
                                                type="button"
                                                onClick={handleToggleSelectAll}
                                                className="text-white hover:text-slate-200 transition-colors"
                                                title={isAllSelected ? __('Tout désélectionner') : __('Tout sélectionner')}
                                            >
                                                {isAllSelected ? (
                                                    <CheckSquare className="w-4 h-4" />
                                                ) : isSomeSelected ? (
                                                    <MinusSquare className="w-4 h-4 text-blue-300" />
                                                ) : (
                                                    <Square className="w-4 h-4 opacity-60" />
                                                )}
                                            </button>
                                        </th>
                                        <th className="erp-table-th">{__('Code Ligne')}</th>
                                        <th className="erp-table-th">{__('Libellé / Activité')}</th>
                                        <th className="erp-table-th">{__('Projet & Donateur')}</th>
                                        <th className="erp-table-th text-right">{__('Budget Initial')}</th>
                                        <th className="erp-table-th text-right">{__('Engagé')}</th>
                                        <th className="erp-table-th text-right">{__('Décaissé')}</th>
                                        <th className="erp-table-th text-right">{__('Solde Dispo')}</th>
                                        <th className="erp-table-th text-center">{__('Taux Consommation')}</th>
                                        <th className="erp-table-th text-center w-20">{__('Actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 text-slate-700">
                                    {filteredBudgetLines.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="py-12 text-center text-slate-400 italic">
                                                {hasActiveFilters
                                                    ? __('Aucune ligne budgétaire ne correspond aux filtres appliqués.')
                                                    : __('Aucune ligne budgétaire trouvée. Cliquez sur « Importer Budget Excel » pour charger la maquette.')}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredBudgetLines.map((line) => {
                                            const isSelected = selectedLineIds.includes(line.id);
                                            return (
                                                <tr
                                                    key={line.id}
                                                    className={`transition-colors ${
                                                        isSelected
                                                            ? 'bg-blue-50/70 hover:bg-blue-50'
                                                            : 'hover:bg-slate-50/70'
                                                    }`}
                                                >
                                                    <td className="py-3 px-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleSelectLine(line.id)}
                                                            className="text-slate-500 hover:text-primary transition-colors"
                                                        >
                                                            {isSelected ? (
                                                                <CheckSquare className="w-4 h-4 text-primary" />
                                                            ) : (
                                                                <Square className="w-4 h-4 text-slate-300" />
                                                            )}
                                                        </button>
                                                    </td>
                                                    <td className="py-3 px-4 font-mono font-semibold text-primary whitespace-nowrap">
                                                        {line.code}
                                                    </td>
                                                    <td className="py-3 px-4 font-medium text-slate-800 max-w-xs truncate" title={line.libelle}>
                                                        {line.libelle}
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <p className="font-semibold text-slate-900 truncate max-w-[200px]" title={line.project_name}>
                                                            {line.project_name}
                                                        </p>
                                                        <p className="text-[10.5px] text-slate-500 font-medium">
                                                            {line.donor_name}
                                                        </p>
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                                        {money(line.budget_initial, line.devise)}
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 font-semibold whitespace-nowrap">
                                                        {money(line.montant_engage, line.devise)}
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                                                        {money(line.montant_decaisse, line.devise)}
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                                                        <span className={line.solde < 0 ? 'text-red-700 font-bold' : 'text-slate-900'}>
                                                            {money(line.solde, line.devise)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-center whitespace-nowrap">
                                                        <div className="flex items-center justify-center gap-2">
                                                            <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                                <div
                                                                    className={`h-full ${
                                                                        line.taux_consommation > 90
                                                                            ? 'bg-red-600'
                                                                            : line.taux_consommation > 60
                                                                            ? 'bg-amber-500'
                                                                            : 'bg-emerald-600'
                                                                    }`}
                                                                    style={{ width: `${Math.min(line.taux_consommation, 100)}%` }}
                                                                />
                                                            </div>
                                                            <span className="font-mono text-[11px] font-semibold tabular-nums">
                                                                {line.taux_consommation}%
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-4 text-center whitespace-nowrap">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditLineModal(line)}
                                                                className="p-1 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                                title={__('Modifier')}
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => triggerDeleteSingleLine(line)}
                                                                className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                title={__('Supprimer')}
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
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
                    )}

                    {activeTab === 'donateurs' && (
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredDonorsSummary.length === 0 ? (
                                <p className="col-span-full py-12 text-center text-slate-400 italic">
                                    {__('Aucun bailleur de fonds ne correspond aux critères.')}
                                </p>
                            ) : (
                                filteredDonorsSummary.map((donor) => (
                                    <div
                                        key={donor.id}
                                        className="p-4 rounded-md border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-3"
                                    >
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <span className="text-[10px] font-mono font-semibold uppercase text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                                                    {donor.code}
                                                </span>
                                                <h3 className="text-sm font-semibold text-slate-900 mt-1">
                                                    {donor.name}
                                                </h3>
                                                {donor.description && (
                                                    <p className="text-[11px] text-slate-500 italic mt-0.5 line-clamp-1">
                                                        {donor.description}
                                                    </p>
                                                )}
                                                <p className="text-[11px] text-slate-500 mt-1">
                                                    {donor.lines_count} {__('ligne(s) financée(s)')}
                                                </p>
                                            </div>

                                            <div className="flex flex-col items-end gap-1.5">
                                                <span className="text-xs font-mono font-semibold text-slate-700">
                                                    {donor.taux_consommation}%
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditDonorModal(donor)}
                                                        className="p-1 text-slate-600 hover:text-primary hover:bg-slate-200 rounded transition-colors"
                                                        title={__('Modifier')}
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => triggerDeleteDonor(donor)}
                                                        className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title={__('Supprimer')}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-xs">
                                            <div className="flex justify-between text-slate-600">
                                                <span>{__('Budget Alloué :')}</span>
                                                <strong className="font-mono">{money(donor.total_budget_usd, '$')}</strong>
                                            </div>
                                            <div className="flex justify-between text-emerald-800">
                                                <span>{__('Décaissé :')}</span>
                                                <strong className="font-mono">{money(donor.montant_decaisse_usd, '$')}</strong>
                                            </div>
                                            <div className="flex justify-between text-amber-700">
                                                <span>{__('Engagé :')}</span>
                                                <strong className="font-mono">{money(donor.montant_engage_usd, '$')}</strong>
                                            </div>
                                            <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900">
                                                <span>{__('Solde :')}</span>
                                                <strong className="font-mono">{money(donor.solde_usd, '$')}</strong>
                                            </div>
                                        </div>

                                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-emerald-600"
                                                style={{ width: `${Math.min(donor.taux_consommation, 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Modale de Suppression discriminée TypeScript */}
            {deleteModalOpen && deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-md w-full p-6 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900">
                                    {deleteTarget.type === 'bulk_lines'
                                        ? __('Supprimer les lignes sélectionnées')
                                        : deleteTarget.type === 'donor'
                                        ? __('Supprimer le donateur')
                                        : __('Supprimer la ligne budgétaire')}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">{__('Cette opération est irréversible.')}</p>
                            </div>
                        </div>

                        {deleteTarget.type === 'single_line' && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Code :')}</span>
                                    <strong className="font-mono text-primary">{deleteTarget.line.code}</strong>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Désignation :')}</span>
                                    <span className="text-slate-800 truncate max-w-[220px]">{deleteTarget.line.libelle}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Budget Initial :')}</span>
                                    <strong className="font-mono">{money(deleteTarget.line.budget_initial, deleteTarget.line.devise)}</strong>
                                </div>
                            </div>
                        )}

                        {deleteTarget.type === 'bulk_lines' && (
                            <div className="space-y-2 text-xs">
                                <p className="text-slate-700">
                                    {__('Vous vous apprêtez à supprimer')} <strong>{deleteTarget.lines.length}</strong> {__('ligne(s) budgétaire(s).')}
                                </p>
                                <div className="max-h-32 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-md space-y-1 font-mono text-[11px]">
                                    {deleteTarget.lines.map((l) => {
                                        const isLocked = l.montant_engage > 0 || l.montant_decaisse > 0;
                                        return (
                                            <div key={l.id} className="flex items-center justify-between">
                                                <span className={isLocked ? 'text-red-600 line-through' : 'text-primary font-bold'}>{l.code}</span>
                                                {isLocked && (
                                                    <span className="text-[10px] text-red-600 font-sans italic">
                                                        {__('(Engagé/décaissé - ignoré)')}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {deleteTarget.type === 'donor' && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Bailleur :')}</span>
                                    <strong className="text-slate-900">{deleteTarget.donor.name}</strong>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Code :')}</span>
                                    <strong className="font-mono text-emerald-700">{deleteTarget.donor.code}</strong>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 font-medium">{__('Lignes associées :')}</span>
                                    <span>{deleteTarget.donor.lines_count}</span>
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => {
                                    setDeleteModalOpen(false);
                                    setDeleteTarget(null);
                                }}
                                className="erp-btn-secondary"
                            >
                                {__('Annuler')}
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded text-xs font-semibold shadow-sm transition-colors"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>{__('Suppression...')}</span>
                                    </>
                                ) : (
                                    <>
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>{__('Confirmer la suppression')}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modale d'Import Excel */}
            {importModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 animate-fade-in">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-md w-full p-6 space-y-4">
                        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                                    {__('Importer le Budget de Référence')}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setImportModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>
                        <form onSubmit={handleImportSubmit} className="space-y-4 text-xs">
                            <div>
                                <label className="erp-label">{__('Projet de Rattachement *')}</label>
                                <select
                                    value={importForm.data.project_id}
                                    onChange={(e) => importForm.setData('project_id', e.target.value)}
                                    className="erp-input font-medium"
                                >
                                    {projects.length === 0 && <option value="">{__('Aucun projet disponible')}</option>}
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                </select>
                                {importForm.errors.project_id && (
                                    <p className="text-[11px] text-red-600 mt-1">{importForm.errors.project_id}</p>
                                )}
                            </div>
                            <div>
                                <label className="erp-label">{__('Fichier Excel (.xlsx, .xls) ou CSV (.csv) *')}</label>
                                <div className="border border-dashed border-slate-300 rounded p-3 bg-slate-50">
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => importForm.setData('file', e.target.files ? e.target.files[0] : null)}
                                        className="w-full text-xs text-slate-600 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary-light cursor-pointer focus:outline-none"
                                        required
                                    />
                                </div>
                                {importForm.errors.file && (
                                    <p className="text-[11px] text-red-600 mt-1">{importForm.errors.file}</p>
                                )}
                            </div>
                            <div className="p-3 bg-blue-50 border border-blue-200 rounded text-[11px] text-slate-700 leading-relaxed space-y-1">
                                <strong className="text-primary block">{__('Format attendu :')}</strong>
                                <span>{__('Colonnes obligatoires : CATEGORY, SUBCATEGORY, DESCRIPT, SPLIT, CODE, LIBELLE, DEVISE, BUDGET_INITIAL, DONATEUR.')}</span>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setImportModalOpen(false)}
                                    className="erp-btn-secondary"
                                >
                                    {__('Annuler')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={importForm.processing || !importForm.data.project_id}
                                    className="erp-btn-primary"
                                >
                                    <Upload className="w-4 h-4" />
                                    <span>{importForm.processing ? __('Importation...') : __('Lancer l’importation')}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modale Donateur */}
            {donorModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 animate-fade-in">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-sm w-full p-6 space-y-4">
                        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <Users className="w-5 h-5 text-primary" />
                                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                                    {editingDonor ? __('Modifier le Donateur') : __('Nouveau Donateur')}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setDonorModalOpen(false);
                                    setEditingDonor(null);
                                }}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        <form onSubmit={handleDonorSubmit} className="space-y-3 text-xs">
                            <div>
                                <label className="erp-label">{__('Nom du Donateur *')}</label>
                                <input
                                    type="text"
                                    placeholder="ex: Union Européenne"
                                    value={donorForm.data.name}
                                    onChange={(e) => donorForm.setData('name', e.target.value)}
                                    className="erp-input font-medium"
                                    required
                                />
                                {donorForm.errors.name && (
                                    <p className="text-[11px] text-red-600 mt-1">{donorForm.errors.name}</p>
                                )}
                            </div>
                            <div>
                                <label className="erp-label">{__('Code Donateur *')}</label>
                                <input
                                    type="text"
                                    placeholder="ex: EU, MISEAN, BM"
                                    value={donorForm.data.code}
                                    onChange={(e) => donorForm.setData('code', e.target.value.toUpperCase())}
                                    className="erp-input font-mono uppercase"
                                    required
                                />
                                {donorForm.errors.code && (
                                    <p className="text-[11px] text-red-600 mt-1">{donorForm.errors.code}</p>
                                )}
                            </div>
                            <div>
                                <label className="erp-label">{__('Description')}</label>
                                <textarea
                                    rows={2}
                                    placeholder="Convention de financement..."
                                    value={donorForm.data.description}
                                    onChange={(e) => donorForm.setData('description', e.target.value)}
                                    className="erp-input"
                                />
                                {donorForm.errors.description && (
                                    <p className="text-[11px] text-red-600 mt-1">{donorForm.errors.description}</p>
                                )}
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDonorModalOpen(false);
                                        setEditingDonor(null);
                                    }}
                                    className="erp-btn-secondary"
                                >
                                    {__('Annuler')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={donorForm.processing}
                                    className="erp-btn-primary"
                                >
                                    {editingDonor ? __('Mettre à jour') : __('Enregistrer')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modale Ligne Budgétaire */}
            {lineModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 animate-fade-in">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-2xl w-full flex flex-col max-h-[90vh]">
                        <header className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-blue-50 text-primary flex items-center justify-center">
                                    <Calculator className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                                        {editingLine ? __('Modifier la Ligne Budgétaire') : __('Nouvelle Ligne Budgétaire')}
                                    </h3>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {__('Configuration de la maquette budgétaire de référence.')}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setLineModalOpen(false);
                                    setEditingLine(null);
                                }}
                                className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        <div className="p-6 overflow-y-auto space-y-5 flex-1">
                            <form id="line-form" onSubmit={handleLineSubmit} className="space-y-5 text-xs">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="erp-label">{__('Projet de rattachement *')}</label>
                                        <select
                                            value={lineForm.data.project_id}
                                            onChange={(e) => lineForm.setData('project_id', e.target.value)}
                                            className="erp-input font-medium"
                                        >
                                            {projects.length === 0 && <option value="">{__('Aucun projet disponible')}</option>}
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>{p.name}</option>
                                            ))}
                                        </select>
                                        {lineForm.errors.project_id && (
                                            <p className="text-[11px] text-red-600 mt-1">{lineForm.errors.project_id}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="erp-label">{__('Bailleur de fonds (Donateur)')}</label>
                                        <select
                                            value={lineForm.data.donor_id}
                                            onChange={(e) => lineForm.setData('donor_id', e.target.value)}
                                            className="erp-input font-medium"
                                        >
                                            <option value="">{__('Fonds Propres / Aucun')}</option>
                                            {donors.map((d) => (
                                                <option key={d.id} value={d.id}>{d.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                                    <div>
                                        <label className="erp-label text-primary uppercase tracking-wider text-[10.5px]">
                                            {__('Code Budgétaire Complet *')}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Saisissez ou collez le code complet (ex: 1.2.3.a)"
                                            value={lineForm.data.code}
                                            onChange={handleFullCodeChange}
                                            className="erp-input font-mono font-bold text-sm bg-white"
                                            required
                                        />
                                        {lineForm.errors.code && (
                                            <p className="text-[11px] text-red-600 mt-1">{lineForm.errors.code}</p>
                                        )}
                                    </div>

                                    <div className="border-t border-slate-200 pt-3">
                                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
                                            {__('Ou utiliser l\'assistant de codification par segments')}
                                        </span>
                                        <div className="grid grid-cols-4 gap-2.5">
                                            <div>
                                                <label className="erp-label text-[10px]">{__('Catégorie')}</label>
                                                <input
                                                    type="text"
                                                    value={lineForm.data.category_code}
                                                    onChange={(e) => handleSegmentChange('category_code', e.target.value)}
                                                    className="erp-input text-center font-mono"
                                                />
                                            </div>
                                            <div>
                                                <label className="erp-label text-[10px]">{__('Sous-catégorie')}</label>
                                                <input
                                                    type="text"
                                                    value={lineForm.data.subcategory_code}
                                                    onChange={(e) => handleSegmentChange('subcategory_code', e.target.value)}
                                                    className="erp-input text-center font-mono"
                                                />
                                            </div>
                                            <div>
                                                <label className="erp-label text-[10px]">{__('Descriptif')}</label>
                                                <input
                                                    type="text"
                                                    value={lineForm.data.descript_code}
                                                    onChange={(e) => handleSegmentChange('descript_code', e.target.value)}
                                                    className="erp-input text-center font-mono"
                                                />
                                            </div>
                                            <div>
                                                <label className="erp-label text-[10px]">{__('Split')}</label>
                                                <input
                                                    type="text"
                                                    value={lineForm.data.split_code}
                                                    onChange={(e) => handleSegmentChange('split_code', e.target.value)}
                                                    className="erp-input text-center font-mono"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="erp-label">{__('Libellé / Désignation de la ligne *')}</label>
                                    <input
                                        type="text"
                                        placeholder="ex: Achat de matériels agricoles pour la saison A"
                                        value={lineForm.data.libelle}
                                        onChange={(e) => lineForm.setData('libelle', e.target.value)}
                                        className="erp-input"
                                        required
                                    />
                                    {lineForm.errors.libelle && (
                                        <p className="text-[11px] text-red-600 mt-1">{lineForm.errors.libelle}</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="erp-label">{__('Devise *')}</label>
                                        <select
                                            value={lineForm.data.devise}
                                            onChange={(e) => lineForm.setData('devise', e.target.value)}
                                            className="erp-input font-semibold"
                                        >
                                            <option value="USD">{__('USD ($)')}</option>
                                            <option value="FC">{__('Francs Congolais (FC)')}</option>
                                            <option value="EUR">{__('Euro (€)')}</option>
                                        </select>
                                        {lineForm.errors.devise && (
                                            <p className="text-[11px] text-red-600 mt-1">{lineForm.errors.devise}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="erp-label">{__('Budget Initial Alloué *')}</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            placeholder="0.00"
                                            value={lineForm.data.budget_initial}
                                            onChange={(e) => lineForm.setData('budget_initial', e.target.value)}
                                            className="erp-input font-mono font-semibold tabular-nums"
                                            required
                                        />
                                        {lineForm.errors.budget_initial && (
                                            <p className="text-[11px] text-red-600 mt-1">{lineForm.errors.budget_initial}</p>
                                        )}
                                    </div>
                                </div>
                            </form>
                        </div>

                        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2 shrink-0 rounded-b-md">
                            <button
                                type="button"
                                onClick={() => {
                                    setLineModalOpen(false);
                                    setEditingLine(null);
                                }}
                                className="erp-btn-secondary"
                            >
                                {__('Annuler')}
                            </button>
                            <button
                                type="submit"
                                form="line-form"
                                disabled={lineForm.processing || !lineForm.data.project_id}
                                className="erp-btn-primary"
                            >
                                {editingLine ? __('Enregistrer les modifications') : __('Créer la ligne budgétaire')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}