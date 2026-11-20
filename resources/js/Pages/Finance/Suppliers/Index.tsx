import { useState, useMemo, useEffect } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    Building2,
    Plus,
    Search,
    Pencil,
    Trash2,
    FileSpreadsheet,
    Download,
    Upload,
    FolderOpen,
    FileText,
    CheckCircle2,
    AlertCircle,
    X,
    Eye,
    ShieldCheck,
    Phone,
} from 'lucide-react';

interface SupplierDocItem {
    id: string;
    type_document: string;
    nom_fichier_original: string;
    extension_fichier: string;
    taille_ko: number;
    numero_document?: string | null;
    date_emission?: string | null;
    date_expiration?: string | null;
    statut_verification: string;
    file_url: string;
}

interface SupplierItem {
    id: string;
    code_fournisseur: string;
    raison_sociale: string;
    forme_juridique: string;
    rccm?: string | null;
    id_nat?: string | null;
    num_impot?: string | null;
    num_arsp?: string | null;
    assujetti_tva: boolean;
    adresse_physique: string;
    ville: string;
    province: string;
    telephone_principal: string;
    telephone_secondaire?: string | null;
    email?: string | null;
    nom_contact_principal?: string | null;
    nom_banque?: string | null;
    numero_compte_bancaire?: string | null;
    code_swift?: string | null;
    devise_principale: 'USD' | 'CDF' | 'EUR';
    compte_mobile_money?: string | null;
    statut: string;
    created_at?: string;
    documents: SupplierDocItem[];
}

interface Props extends PageProps {
    suppliers?: SupplierItem[];
    formesJuridiques?: string[];
    statuts?: string[];
    typesDocuments?: string[];
    statutsVerification?: string[];
}

export default function SuppliersIndex({
    suppliers = [],
    formesJuridiques = ['SARL', 'SA', 'SAS', 'SNC', 'SCS', 'Etablissement', 'ONG', 'Autre'],
    statuts = ['Actif', 'En attente de validation', 'Suspendu', 'Blacklisté'],
    typesDocuments = ['RCCM', 'Identification_Nationale', 'Notification_Num_Impot', 'Contrat_Partenariat', 'RIB_Bancaire', 'Autre'],
    statutsVerification = ['En attente', 'Valide', 'Rejeté', 'Expiré'],
}: Props) {
    const { flash } = usePage<PageProps & { flash?: { success?: string; error?: string } }>().props;

    const [search, setSearch] = useState('');
    const [filterStatut, setFilterStatut] = useState('all');
    const [filterForme, setFilterForme] = useState('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState<SupplierItem | null>(null);
    const [docsSupplier, setDocsSupplier] = useState<SupplierItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<SupplierItem | null>(null);

    const [importFile, setImportFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        if (docsSupplier) {
            const refreshed = suppliers.find((s) => s.id === docsSupplier.id);
            if (refreshed) {
                setDocsSupplier(refreshed);
            }
        }
    }, [suppliers]);

    const form = useForm({
        code_fournisseur: '',
        raison_sociale: '',
        forme_juridique: 'Etablissement',
        rccm: '',
        id_nat: '',
        num_impot: '',
        num_arsp: '',
        assujetti_tva: false,
        adresse_physique: '',
        ville: 'Kolwezi',
        province: 'Lualaba',
        telephone_principal: '',
        telephone_secondaire: '',
        email: '',
        nom_contact_principal: '',
        nom_banque: '',
        numero_compte_bancaire: '',
        code_swift: '',
        devise_principale: 'USD',
        compte_mobile_money: '',
        statut: 'Actif',
    });

    const docForm = useForm<{
        type_document: string;
        file: File | null;
        numero_document: string;
        date_emission: string;
        date_expiration: string;
        statut_verification: string;
    }>({
        type_document: typesDocuments[0] ?? 'Contrat_Partenariat',
        file: null,
        numero_document: '',
        date_emission: '',
        date_expiration: '',
        statut_verification: 'Valide',
    });

    const filteredSuppliers = useMemo(() => {
        const q = search.toLowerCase().trim();
        return suppliers.filter((s) => {
            if (filterStatut !== 'all' && s.statut !== filterStatut) return false;
            if (filterForme !== 'all' && s.forme_juridique !== filterForme) return false;
            if (!q) return true;
            return (
                s.code_fournisseur.toLowerCase().includes(q) ||
                s.raison_sociale.toLowerCase().includes(q) ||
                (s.num_impot?.toLowerCase().includes(q) ?? false) ||
                (s.rccm?.toLowerCase().includes(q) ?? false) ||
                s.telephone_principal.toLowerCase().includes(q) ||
                s.ville.toLowerCase().includes(q)
            );
        });
    }, [suppliers, search, filterStatut, filterForme]);

    const stats = useMemo(() => ({
        total: suppliers.length,
        actifs: suppliers.filter((s) => s.statut === 'Actif').length,
        attente: suppliers.filter((s) => s.statut === 'En attente de validation').length,
        bloques: suppliers.filter((s) => s.statut === 'Suspendu' || s.statut === 'Blacklisté').length,
    }), [suppliers]);

    const openCreate = () => {
        setEditingSupplier(null);
        form.reset();
        form.setData({
            code_fournisseur: '',
            raison_sociale: '',
            forme_juridique: 'Etablissement',
            rccm: '',
            id_nat: '',
            num_impot: '',
            num_arsp: '',
            assujetti_tva: false,
            adresse_physique: '',
            ville: 'Kolwezi',
            province: 'Lualaba',
            telephone_principal: '',
            telephone_secondaire: '',
            email: '',
            nom_contact_principal: '',
            nom_banque: '',
            numero_compte_bancaire: '',
            code_swift: '',
            devise_principale: 'USD',
            compte_mobile_money: '',
            statut: 'Actif',
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (s: SupplierItem) => {
        setEditingSupplier(s);
        form.setData({
            code_fournisseur: s.code_fournisseur,
            raison_sociale: s.raison_sociale,
            forme_juridique: s.forme_juridique,
            rccm: s.rccm ?? '',
            id_nat: s.id_nat ?? '',
            num_impot: s.num_impot ?? '',
            num_arsp: s.num_arsp ?? '',
            assujetti_tva: s.assujetti_tva,
            adresse_physique: s.adresse_physique,
            ville: s.ville,
            province: s.province,
            telephone_principal: s.telephone_principal,
            telephone_secondaire: s.telephone_secondaire ?? '',
            email: s.email ?? '',
            nom_contact_principal: s.nom_contact_principal ?? '',
            nom_banque: s.nom_banque ?? '',
            numero_compte_bancaire: s.numero_compte_bancaire ?? '',
            code_swift: s.code_swift ?? '',
            devise_principale: s.devise_principale,
            compte_mobile_money: s.compte_mobile_money ?? '',
            statut: s.statut,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingSupplier) {
            form.put(route('finance.suppliers.update', editingSupplier.id), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post(route('finance.suppliers.store'), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(route('finance.suppliers.destroy', deleteTarget.id), {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const handleImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!importFile) return;
        setImporting(true);
        router.post(
            route('finance.suppliers.import'),
            { file: importFile },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => {
                    setImporting(false);
                    setImportFile(null);
                },
            }
        );
    };

    const handleUploadDocument = (e: React.FormEvent) => {
        e.preventDefault();
        if (!docsSupplier || !docForm.data.file) return;
        docForm.post(route('finance.suppliers.documents.store', docsSupplier.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                docForm.reset('file', 'numero_document', 'date_emission', 'date_expiration');
            },
        });
    };

    const handleDocStatusChange = (docId: string, statut_verification: string) => {
        router.patch(
            route('finance.suppliers.documents.status', docId),
            { statut_verification },
            { preserveScroll: true }
        );
    };

    const handleDeleteDoc = (docId: string) => {
        router.delete(route('finance.suppliers.documents.destroy', docId), { preserveScroll: true });
    };

    const badgeStatut = (st: string) => {
        switch (st) {
            case 'Actif':
                return 'bg-emerald-50 text-emerald-800 border-emerald-200';
            case 'En attente de validation':
                return 'bg-amber-50 text-amber-800 border-amber-200';
            default:
                return 'bg-red-50 text-red-800 border-red-200';
        }
    };

    return (
        <AppLayout>
            <Head title="Fournisseurs & Contrats (Finance)" />

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Direction Financière</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">Fournisseurs &amp; Contrats (Normes RDC)</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            Répertoire Complet des Fournisseurs
                        </h1>
                        <p className="text-xs text-gray-500 mt-1">
                            Gestion légale RDC (RCCM, Id. Nat, Num. Impôt, ARSP, TVA), coordonnées bancaires, dossiers/contrats scannés et import Excel.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <a
                            href={route('finance.suppliers.template')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#B2BED6] bg-white hover:bg-gray-50 text-[#0B192C] rounded text-xs font-bold shadow-sm transition"
                        >
                            <Download className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Modèle Excel</span>
                        </a>
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Nouveau Fournisseur</span>
                        </button>
                    </div>
                </header>

                {flash?.success && (
                    <div className="p-3.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded bg-red-50 border border-red-300 text-red-900 text-xs font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm">
                        <span className="text-[10px] font-bold uppercase text-gray-500">Total Fournisseurs</span>
                        <p className="text-2xl font-black text-[#0B192C] mt-1">{stats.total}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-emerald-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500">Actifs (Éligibles PR)</span>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{stats.actifs}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-[#F58F20]">
                        <span className="text-[10px] font-bold uppercase text-gray-500">En attente validation</span>
                        <p className="text-2xl font-black text-[#F58F20] mt-1">{stats.attente}</p>
                    </div>
                    <div className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm border-l-4 border-l-red-600">
                        <span className="text-[10px] font-bold uppercase text-gray-500">Suspendus / Blacklistés</span>
                        <p className="text-2xl font-black text-red-700 mt-1">{stats.bloques}</p>
                    </div>
                </div>

                {/* Barre Import Excel */}
                <form onSubmit={handleImport} className="bg-white border border-[#B2BED6] rounded p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                        <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
                        <div>
                            <strong className="text-[#0B192C] block">Importation massive par fichier Excel (.xlsx, .xls, .csv)</strong>
                            <span className="text-[11px] text-gray-500">Met à jour les fournisseurs existants ou crée les nouveaux tout en conservant les numéros de téléphone complets.</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)}
                            className="text-xs border border-[#B2BED6] rounded p-1.5 bg-gray-50 max-w-[230px]"
                        />
                        <button
                            type="submit"
                            disabled={!importFile || importing}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded font-bold text-xs transition"
                        >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{importing ? 'Import...' : 'Importer'}</span>
                        </button>
                    </div>
                </form>

                {/* Filtres + Tableau (100% client-side) */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Rechercher code, raison sociale, Impôt, RCCM, tél..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                                />
                            </div>
                            <select
                                value={filterForme}
                                onChange={(e) => setFilterForme(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">Toutes formes juridiques</option>
                                {formesJuridiques.map((f) => (
                                    <option key={f} value={f}>{f}</option>
                                ))}
                            </select>
                            <select
                                value={filterStatut}
                                onChange={(e) => setFilterStatut(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">Tous statuts</option>
                                {statuts.map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                ))}
                            </select>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                            {filteredSuppliers.length} fournisseur(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">Code / Raison Sociale</th>
                                    <th className="px-4 py-3">Identifiants RDC</th>
                                    <th className="px-4 py-3">Coordonnées</th>
                                    <th className="px-4 py-3">Banque / Compte</th>
                                    <th className="px-4 py-3 text-center">Dossier</th>
                                    <th className="px-4 py-3 text-center">Statut</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filteredSuppliers.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400 italic">
                                            Aucun fournisseur trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredSuppliers.map((s) => (
                                        <tr key={s.id} className="hover:bg-[#F9F9FF]">
                                            <td className="px-4 py-3.5">
                                                <span className="font-mono text-[10px] font-bold text-[#04326D] bg-blue-50 px-1.5 py-0.5 rounded">
                                                    {s.code_fournisseur}
                                                </span>
                                                <p className="font-bold text-[#0B192C] mt-1">{s.raison_sociale}</p>
                                                <span className="text-[10px] text-gray-500">
                                                    {s.forme_juridique} {s.assujetti_tva ? '• TVA 16%' : ''}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-[11px] space-y-0.5 font-mono">
                                                <p><strong>Impôt :</strong> {s.num_impot || '—'}</p>
                                                <p className="text-gray-500">RCCM : {s.rccm || '—'}</p>
                                                <p className="text-gray-500">Id.Nat : {s.id_nat || '—'}</p>
                                            </td>
                                            <td className="px-4 py-3.5 text-[11px] space-y-0.5">
                                                <p className="font-semibold flex items-center gap-1">
                                                    <Phone className="w-3 h-3 text-gray-400" />
                                                    {s.telephone_principal}
                                                </p>
                                                <p className="text-gray-500 truncate max-w-[180px]" title={s.adresse_physique}>
                                                    {s.ville}, {s.province} — {s.adresse_physique}
                                                </p>
                                                {s.email && <p className="text-[#04326D]">{s.email}</p>}
                                            </td>
                                            <td className="px-4 py-3.5 text-[11px]">
                                                <p className="font-semibold">{s.nom_banque || '—'}</p>
                                                <p className="font-mono text-[#04326D]">{s.numero_compte_bancaire || '—'}</p>
                                                <span className="text-[10px] text-gray-500">{s.devise_principale}</span>
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => setDocsSupplier(s)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#04326D] border border-blue-200 rounded text-[11px] font-bold transition"
                                                >
                                                    <FolderOpen className="w-3.5 h-3.5" />
                                                    <span>{s.documents.length} pièce(s)</span>
                                                </button>
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeStatut(s.statut)}`}>
                                                    {s.statut}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(s)}
                                                        className="p-1.5 text-[#04326D] hover:bg-blue-50 rounded transition"
                                                        title="Modifier"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(s)}
                                                        className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                                                        title="Supprimer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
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

            {/* MODALE CRÉATION / ÉDITION FOURNISSEUR */}
            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 text-xs">
                        <header className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-base font-bold text-[#0B192C]">
                                {editingSupplier ? `Modifier Fournisseur : ${editingSupplier.raison_sociale}` : 'Nouveau Fournisseur (Normes RDC)'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
                        </header>

                        {/* Section 1 : Identité & Fiscalité */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#04326D] border-b pb-1">
                                1. Identité &amp; Identifiants Légaux (RDC)
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Code Fournisseur (Auto si vide)</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: FRN-2026-001"
                                        value={form.data.code_fournisseur}
                                        onChange={(e) => form.setData('code_fournisseur', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                    {form.errors.code_fournisseur && <p className="text-[10px] text-red-600 mt-1">{form.errors.code_fournisseur}</p>}
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block font-bold text-gray-700 mb-1">Raison Sociale / Nom *</label>
                                    <input
                                        type="text"
                                        value={form.data.raison_sociale}
                                        onChange={(e) => form.setData('raison_sociale', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-semibold"
                                        required
                                    />
                                    {form.errors.raison_sociale && <p className="text-[10px] text-red-600 mt-1">{form.errors.raison_sociale}</p>}
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Forme Juridique *</label>
                                    <select
                                        value={form.data.forme_juridique}
                                        onChange={(e) => form.setData('forme_juridique', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    >
                                        {formesJuridiques.map((f) => <option key={f} value={f}>{f}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Numéro Impôt (DGI) *</label>
                                    <input
                                        type="text"
                                        value={form.data.num_impot}
                                        onChange={(e) => form.setData('num_impot', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                        required
                                    />
                                    {form.errors.num_impot && <p className="text-[10px] text-red-600 mt-1">{form.errors.num_impot}</p>}
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Statut *</label>
                                    <select
                                        value={form.data.statut}
                                        onChange={(e) => form.setData('statut', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-bold bg-white"
                                    >
                                        {statuts.map((st) => <option key={st} value={st}>{st}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">RCCM</label>
                                    <input
                                        type="text"
                                        value={form.data.rccm}
                                        onChange={(e) => form.setData('rccm', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                    {form.errors.rccm && <p className="text-[10px] text-red-600 mt-1">{form.errors.rccm}</p>}
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Identification Nationale (Id. Nat)</label>
                                    <input
                                        type="text"
                                        value={form.data.id_nat}
                                        onChange={(e) => form.setData('id_nat', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                    {form.errors.id_nat && <p className="text-[10px] text-red-600 mt-1">{form.errors.id_nat}</p>}
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Numéro ARSP (Sous-traitance)</label>
                                    <input
                                        type="text"
                                        value={form.data.num_arsp}
                                        onChange={(e) => form.setData('num_arsp', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                            </div>
                            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={form.data.assujetti_tva}
                                    onChange={(e) => form.setData('assujetti_tva', e.target.checked)}
                                    className="rounded border-gray-300 text-[#04326D]"
                                />
                                <span className="font-semibold text-gray-700">Fournisseur assujetti à la TVA (16%)</span>
                            </label>
                        </div>

                        {/* Section 2 : Coordonnées */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#04326D] border-b pb-1">
                                2. Localisation &amp; Contact
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="sm:col-span-3">
                                    <label className="block font-bold text-gray-700 mb-1">Adresse Physique *</label>
                                    <input
                                        type="text"
                                        value={form.data.adresse_physique}
                                        onChange={(e) => form.setData('adresse_physique', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Ville</label>
                                    <input
                                        type="text"
                                        value={form.data.ville}
                                        onChange={(e) => form.setData('ville', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Province</label>
                                    <input
                                        type="text"
                                        value={form.data.province}
                                        onChange={(e) => form.setData('province', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Nom du Contact Principal</label>
                                    <input
                                        type="text"
                                        value={form.data.nom_contact_principal}
                                        onChange={(e) => form.setData('nom_contact_principal', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Téléphone Principal *</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: 0992028194"
                                        value={form.data.telephone_principal}
                                        onChange={(e) => form.setData('telephone_principal', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Téléphone Secondaire</label>
                                    <input
                                        type="text"
                                        value={form.data.telephone_secondaire}
                                        onChange={(e) => form.setData('telephone_secondaire', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Email</label>
                                    <input
                                        type="email"
                                        value={form.data.email}
                                        onChange={(e) => form.setData('email', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 3 : Paiement */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#04326D] border-b pb-1">
                                3. Coordonnées Bancaires &amp; Mobile Money (Payment Request)
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Nom de la Banque</label>
                                    <input
                                        type="text"
                                        value={form.data.nom_banque}
                                        onChange={(e) => form.setData('nom_banque', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">N° Compte Bancaire (Credit Acct.)</label>
                                    <input
                                        type="text"
                                        value={form.data.numero_compte_bancaire}
                                        onChange={(e) => form.setData('numero_compte_bancaire', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Devise Principale</label>
                                    <select
                                        value={form.data.devise_principale}
                                        onChange={(e) => form.setData('devise_principale', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white font-bold"
                                    >
                                        <option value="USD">USD</option>
                                        <option value="CDF">CDF</option>
                                        <option value="EUR">EUR</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Code SWIFT</label>
                                    <input
                                        type="text"
                                        value={form.data.code_swift}
                                        onChange={(e) => form.setData('code_swift', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Compte Mobile Money</label>
                                    <input
                                        type="text"
                                        placeholder="M-Pesa / Airtel / Orange"
                                        value={form.data.compte_mobile_money}
                                        onChange={(e) => form.setData('compte_mobile_money', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t">
                            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded font-semibold">Annuler</button>
                            <button type="submit" disabled={form.processing} className="px-5 py-2 bg-[#04326D] text-white rounded font-bold">
                                {form.processing ? 'Enregistrement...' : editingSupplier ? 'Mettre à jour' : 'Enregistrer le Fournisseur'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODALE DOSSIERS & CONTRATS FOURNISSEUR */}
            {docsSupplier && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4">
                    <div className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 text-xs">
                        <header className="flex items-start justify-between border-b pb-3">
                            <div>
                                <span className="text-[10px] font-bold uppercase text-[#04326D] flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5" /> Dossier Administratif &amp; Contrats
                                </span>
                                <h2 className="text-base font-bold text-[#0B192C] mt-0.5">
                                    {docsSupplier.raison_sociale} ({docsSupplier.code_fournisseur})
                                </h2>
                            </div>
                            <button type="button" onClick={() => setDocsSupplier(null)}><X className="w-5 h-5 text-gray-400" /></button>
                        </header>

                        {/* Formulaire ajout pièce */}
                        <form onSubmit={handleUploadDocument} className="p-4 bg-gray-50 border border-[#B2BED6] rounded space-y-3">
                            <h3 className="font-bold text-[#0B192C] uppercase text-[11px]">Joindre un nouveau document / contrat</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Type de document *</label>
                                    <select
                                        value={docForm.data.type_document}
                                        onChange={(e) => docForm.setData('type_document', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    >
                                        {typesDocuments.map((t) => (
                                            <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">N° Document / Contrat</label>
                                    <input
                                        type="text"
                                        value={docForm.data.numero_document}
                                        onChange={(e) => docForm.setData('numero_document', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Statut Vérification</label>
                                    <select
                                        value={docForm.data.statut_verification}
                                        onChange={(e) => docForm.setData('statut_verification', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    >
                                        {statutsVerification.map((st) => <option key={st} value={st}>{st}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Date Émission</label>
                                    <input
                                        type="date"
                                        value={docForm.data.date_emission}
                                        onChange={(e) => docForm.setData('date_emission', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Date Expiration</label>
                                    <input
                                        type="date"
                                        value={docForm.data.date_expiration}
                                        onChange={(e) => docForm.setData('date_expiration', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Fichier scanné (PDF/IMG, max 10Mo) *</label>
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={(e) => docForm.setData('file', e.target.files ? e.target.files[0] : null)}
                                        className="w-full border border-dashed border-[#B2BED6] rounded p-1.5 bg-white"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={docForm.processing || !docForm.data.file} className="px-4 py-1.5 bg-[#04326D] text-white rounded font-bold disabled:opacity-50">
                                    {docForm.processing ? 'Envoi...' : 'Ajouter au Dossier'}
                                </button>
                            </div>
                        </form>

                        {/* Liste documents */}
                        <div className="border border-[#B2BED6] rounded overflow-hidden">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#0B192C] text-white uppercase text-[10px]">
                                    <tr>
                                        <th className="p-2.5">Type &amp; Fichier</th>
                                        <th className="p-2.5">N° / Dates</th>
                                        <th className="p-2.5">Vérification</th>
                                        <th className="p-2.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {docsSupplier.documents.length === 0 ? (
                                        <tr><td colSpan={4} className="p-6 text-center text-gray-400 italic">Aucun document attaché à ce fournisseur.</td></tr>
                                    ) : (
                                        docsSupplier.documents.map((d) => (
                                            <tr key={d.id}>
                                                <td className="p-2.5">
                                                    <p className="font-bold text-[#04326D] flex items-center gap-1">
                                                        <FileText className="w-3.5 h-3.5" />
                                                        {d.type_document.replace(/_/g, ' ')}
                                                    </p>
                                                    <p className="text-[11px] text-gray-600">{d.nom_fichier_original} ({d.taille_ko} Ko)</p>
                                                </td>
                                                <td className="p-2.5 font-mono text-[11px] text-gray-600">
                                                    <p>N° : {d.numero_document || '—'}</p>
                                                    <p>Exp : {d.date_expiration || '—'}</p>
                                                </td>
                                                <td className="p-2.5">
                                                    <select
                                                        value={d.statut_verification}
                                                        onChange={(e) => handleDocStatusChange(d.id, e.target.value)}
                                                        className="border border-[#B2BED6] rounded px-2 py-1 text-[11px] font-bold bg-white"
                                                    >
                                                        {statutsVerification.map((st) => <option key={st} value={st}>{st}</option>)}
                                                    </select>
                                                </td>
                                                <td className="p-2.5 text-right space-x-1">
                                                    <a
                                                        href={d.file_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-[#04326D] rounded font-bold hover:bg-blue-100"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" /> Voir
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteDoc(d.id)}
                                                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* MODALE SUPPRESSION */}
            {deleteTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded p-6 max-w-md w-full space-y-4 text-xs shadow-2xl">
                        <h3 className="font-bold text-base text-[#0B192C]">Supprimer ce fournisseur ?</h3>
                        <p className="text-gray-600">
                            Voulez-vous supprimer définitivement <strong>{deleteTarget.raison_sociale}</strong> et tous ses documents scannés ?
                        </p>
                        <div className="flex justify-end gap-2 pt-2 border-t">
                            <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 border rounded">Annuler</button>
                            <button type="button" onClick={handleDelete} className="px-4 py-2 bg-red-600 text-white rounded font-bold">Supprimer</button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}