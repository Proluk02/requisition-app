import { useState, useMemo, useEffect } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { isValidEmail, isValidPhone, PHONE_HINT, sanitizePhoneInput } from '@/lib/validation';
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
    Paperclip,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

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

interface PendingDocumentInput {
    id: string;
    type_document: string;
    numero_document: string;
    date_emission: string;
    date_expiration: string;
    statut_verification: string;
    file: File | null;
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
    typesDocuments = ['Contrat_Partenariat', 'RCCM', 'Identification_Nationale', 'Notification_Num_Impot', 'RIB_Bancaire', 'Autre'],
    statutsVerification = ['En attente', 'Valide', 'Rejeté', 'Expiré'],
}: Props) {
    const { __ } = useTranslation();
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
    const [saving, setSaving] = useState(false);
    const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

    const [formData, setFormData] = useState({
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

    const [pendingDocs, setPendingDocs] = useState<PendingDocumentInput[]>([]);

    useEffect(() => {
        if (docsSupplier) {
            const refreshed = suppliers.find((s) => s.id === docsSupplier.id);
            if (refreshed) {
                setDocsSupplier(refreshed);
            }
        }
    }, [suppliers]);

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

    const phone1Valid = isValidPhone(formData.telephone_principal, true);
    const phone2Valid = isValidPhone(formData.telephone_secondaire, false);
    const mobileMoneyValid = isValidPhone(formData.compte_mobile_money, false);
    const emailValid = isValidEmail(formData.email, false);

    const openCreate = () => {
        setEditingSupplier(null);
        setServerErrors({});
        setPendingDocs([]);
        setFormData({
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
        setModalOpen(true);
    };

    const openEdit = (s: SupplierItem) => {
        setEditingSupplier(s);
        setServerErrors({});
        setPendingDocs([]);
        setFormData({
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
        setModalOpen(true);
    };

    const addPendingDoc = () => {
        setPendingDocs((prev) => [
            ...prev,
            {
                id: `${Date.now()}-${Math.random()}`,
                type_document: typesDocuments[0] ?? 'Contrat_Partenariat',
                numero_document: '',
                date_emission: '',
                date_expiration: '',
                statut_verification: 'Valide',
                file: null,
            },
        ]);
    };

    const updatePendingDoc = (id: string, field: keyof PendingDocumentInput, value: any) => {
        setPendingDocs((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
    };

    const removePendingDoc = (id: string) => {
        setPendingDocs((prev) => prev.filter((d) => d.id !== id));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!phone1Valid || !phone2Valid || !mobileMoneyValid || !emailValid) {
            return;
        }

        const validDocs = pendingDocs.filter((d) => d.file !== null);
        if (pendingDocs.some((d) => d.file === null)) {
            setServerErrors({ documents: 'Veuillez sélectionner un fichier pour chaque document ajouté ou retirer les lignes vides.' });
            return;
        }

        const fd = new FormData();
        if (editingSupplier) {
            fd.append('_method', 'PUT');
        }

        Object.entries(formData).forEach(([key, val]) => {
            if (typeof val === 'boolean') {
                fd.append(key, val ? '1' : '0');
            } else {
                fd.append(key, String(val ?? ''));
            }
        });

        validDocs.forEach((doc, idx) => {
            fd.append(`documents[${idx}][type_document]`, doc.type_document);
            fd.append(`documents[${idx}][numero_document]`, doc.numero_document);
            if (doc.date_emission) fd.append(`documents[${idx}][date_emission]`, doc.date_emission);
            if (doc.date_expiration) fd.append(`documents[${idx}][date_expiration]`, doc.date_expiration);
            fd.append(`documents[${idx}][statut_verification]`, doc.statut_verification);
            if (doc.file) fd.append(`documents[${idx}][file]`, doc.file);
        });

        setSaving(true);
        setServerErrors({});

        const targetUrl = editingSupplier
            ? route('finance.suppliers.update', editingSupplier.id)
            : route('finance.suppliers.store');

        router.post(targetUrl, fd, {
            forceFormData: true,
            preserveScroll: true,
            onFinish: () => setSaving(false),
            onError: (errs) => setServerErrors(errs),
            onSuccess: () => {
                setModalOpen(false);
                setPendingDocs([]);
            },
        });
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
                return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            case 'En attente de validation':
                return 'bg-amber-50 text-amber-700 border-amber-200';
            default:
                return 'bg-red-50 text-red-700 border-red-200';
        }
    };

    return (
        <AppLayout>
            <Head title={__('Fournisseurs & Contrats (Finance)')} />

            <div className="space-y-5">
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-primary" />
                            <span>{__('Direction Financière')}{' '}</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">{__('Fournisseurs & Contrats')}{' '}</span>
                        </nav>
                        <h1>{__('Répertoire des Fournisseurs (Normes RDC)')}{' '}</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {__('Identification fiscale (Impôt, RCCM, Id. Nat, ARSP), coordonnées bancaires, dossiers contractuels et import Excel.')}{' '}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <a href={route("finance.suppliers.template")} className="erp-btn-secondary">
                            <Download className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{__('Modèle Excel')}{' '}</span>
                        </a>
                        <button type="button" onClick={openCreate} className="erp-btn-primary">
                            <Plus className="w-4 h-4" />
                            <span>{__('Nouveau Fournisseur')}{' '}</span>
                        </button>
                    </div>
                </header>

                {/* Indicateurs sobres */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="erp-card p-3.5">
                        <span className="text-[11px] font-medium text-slate-500">{__('Total Fournisseurs')}{' '}</span>
                        <p className="text-xl font-semibold tabular-nums text-slate-900 mt-1">{stats.total}</p>
                    </div>
                    <div className="erp-card p-3.5">
                        <span className="text-[11px] font-medium text-slate-500">{__('Actifs (Éligibles PR)')}{' '}</span>
                        <p className="text-xl font-semibold tabular-nums text-emerald-700 mt-1">{stats.actifs}</p>
                    </div>
                    <div className="erp-card p-3.5">
                        <span className="text-[11px] font-medium text-slate-500">{__('En attente validation')}{' '}</span>
                        <p className="text-xl font-semibold tabular-nums text-amber-700 mt-1">{stats.attente}</p>
                    </div>
                    <div className="erp-card p-3.5">
                        <span className="text-[11px] font-medium text-slate-500">{__('Suspendus / Blacklistés')}{' '}</span>
                        <p className="text-xl font-semibold tabular-nums text-red-700 mt-1">{stats.bloques}</p>
                    </div>
                </div>

                {/* Import Excel */}
                <form onSubmit={handleImport} className="erp-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                            <p className="font-semibold text-slate-900">{__('Importation par fichier Excel (.xlsx, .xls, .csv)')}{' '}</p>
                            <p className="text-[11px] text-slate-500">{__('Crée ou met à jour les fournisseurs en préservant les numéros de téléphone complets.')}{' '}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)}
                            className="text-xs border border-slate-300 rounded p-1.5 bg-slate-50 max-w-[230px]"
                        />
                        <button
                            type="submit"
                            disabled={!importFile || importing}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded text-xs font-medium transition-colors"
                        >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{importing ? __('Import...') : __('Importer')}</span>
                        </button>
                    </div>
                </form>

                {/* Filtres + Tableau */}
                <div className="erp-card overflow-hidden">
                    <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder={__('Rechercher code, raison sociale, Impôt, RCCM, tél...')}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="erp-input pl-8"
                                />
                            </div>
                            <select
                                value={filterForme}
                                onChange={(e) => setFilterForme(e.target.value)}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">{__('Toutes formes juridiques')}{' '}</option>
                                {formesJuridiques.map((f) => (
                                    <option key={f} value={f}>{f}</option>
                                ))}
                            </select>
                            <select
                                value={filterStatut}
                                onChange={(e) => setFilterStatut(e.target.value)}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">{__('Tous statuts')}{' '}</option>
                                {statuts.map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                ))}
                            </select>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {filteredSuppliers.length} {__('fournisseur(s)')}{' '}</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr>
                                    <th className="erp-table-th">{__('Code & Raison Sociale')}{' '}</th>
                                    <th className="erp-table-th">{__('Identifiants RDC')}{' '}</th>
                                    <th className="erp-table-th">{__('Coordonnées')}{' '}</th>
                                    <th className="erp-table-th">{__('Banque / Compte')}{' '}</th>
                                    <th className="erp-table-th text-center">{__('Dossier')}{' '}</th>
                                    <th className="erp-table-th text-center">{__('Statut')}{' '}</th>
                                    <th className="erp-table-th text-right">{__('Actions')}{' '}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filteredSuppliers.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400">
                                            {__('Aucun fournisseur trouvé.')}{' '}</td>
                                    </tr>
                                ) : (
                                    filteredSuppliers.map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3">
                                                <span className="text-[10.5px] font-medium text-primary bg-primary-soft px-1.5 py-0.5 rounded">
                                                    {s.code_fournisseur}
                                                </span>
                                                <p className="font-semibold text-slate-900 mt-1">{s.raison_sociale}</p>
                                                <span className="text-[11px] text-slate-500">
                                                    {s.forme_juridique}{s.assujetti_tva ? __('• Assujetti TVA 16%') : ''}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-[11px] space-y-0.5 text-slate-600 tabular-nums">
                                                <p><span className="text-slate-500">{__('Impôt :')}{' '}</span> <strong className="text-slate-800">{s.num_impot || '—'}</strong></p>
                                                <p><span className="text-slate-500">{__('RCCM :')}{' '}</span> {s.rccm || '—'}</p>
                                                <p><span className="text-slate-500">{__('Id.Nat :')}{' '}</span> {s.id_nat || '—'}</p>
                                            </td>
                                            <td className="px-4 py-3 text-[11px] space-y-0.5">
                                                <p className="font-medium text-slate-800 flex items-center gap-1 tabular-nums">
                                                    <Phone className="w-3 h-3 text-slate-400" />
                                                    {s.telephone_principal}
                                                </p>
                                                <p className="text-slate-500 truncate max-w-[200px]" title={s.adresse_physique}>
                                                    {s.ville}, {s.province} — {s.adresse_physique}
                                                </p>
                                                {s.email && <p className="text-primary">{s.email}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-[11px]">
                                                <p className="font-medium text-slate-800">{s.nom_banque || '—'}</p>
                                                <p className="text-primary tabular-nums">{s.numero_compte_bancaire || '—'}</p>
                                                <span className="text-[10px] text-slate-500">{s.devise_principale}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => setDocsSupplier(s)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[11px] font-medium transition-colors"
                                                >
                                                    <FolderOpen className="w-3.5 h-3.5 text-primary" />
                                                    <span>{s.documents.length} {__('pièce(s)')}{' '}</span>
                                                </button>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded border text-[10.5px] font-medium ${badgeStatut(s.statut)}`}>
                                                    {s.statut}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(s)}
                                                        className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                        title="Modifier"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(s)}
                                                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title="Supprimer"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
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

            {/* MODALE CRÉATION / ÉDITION AVEC JOINTURE DIRECTE DE DOCUMENTS */}
            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded-md border border-slate-200 shadow-modal max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 text-xs">
                        <header className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <div>
                                <h2 className="text-base font-semibold text-slate-900">
                                    {editingSupplier ? `Modifier Fournisseur : ${editingSupplier.raison_sociale}` : __('Nouveau Fournisseur (Normes RDC)')}
                                </h2>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    {__('Remplissez la fiche légale et joignez directement les pièces justificatives (contrat, RCCM, Impôt...).')}{' '}</p>
                            </div>
                            <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </header>

                        {Object.keys(serverErrors).length > 0 && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded text-red-800 text-[11px] space-y-1">
                                {Object.values(serverErrors).map((err, i) => (
                                    <p key={i}>{err}</p>
                                ))}
                            </div>
                        )}

                        {/* 1. Identité & Fiscalité */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                                {__('1. Identité & Identifiants Légaux (RDC)')}{' '}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="erp-label">{__('Code Fournisseur (Auto si vide)')}{' '}</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: FRN-2026-001"
                                        value={formData.code_fournisseur}
                                        onChange={(e) => setFormData({ ...formData, code_fournisseur: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="erp-label">{__('Raison Sociale / Nom *')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.raison_sociale}
                                        onChange={(e) => setFormData({ ...formData, raison_sociale: e.target.value })}
                                        className="erp-input font-medium"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Forme Juridique *')}{' '}</label>
                                    <select
                                        value={formData.forme_juridique}
                                        onChange={(e) => setFormData({ ...formData, forme_juridique: e.target.value })}
                                        className="erp-input"
                                    >
                                        {formesJuridiques.map((f) => <option key={f} value={f}>{f}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="erp-label">{__('Numéro Impôt (DGI) *')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.num_impot}
                                        onChange={(e) => setFormData({ ...formData, num_impot: e.target.value })}
                                        className="erp-input"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Statut *')}{' '}</label>
                                    <select
                                        value={formData.statut}
                                        onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
                                        className="erp-input font-medium"
                                    >
                                        {statuts.map((st) => <option key={st} value={st}>{st}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="erp-label">RCCM</label>
                                    <input
                                        type="text"
                                        value={formData.rccm}
                                        onChange={(e) => setFormData({ ...formData, rccm: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Identification Nationale (Id. Nat)')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.id_nat}
                                        onChange={(e) => setFormData({ ...formData, id_nat: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Numéro ARSP (Sous-traitance)')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.num_arsp}
                                        onChange={(e) => setFormData({ ...formData, num_arsp: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                            </div>
                            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={formData.assujetti_tva}
                                    onChange={(e) => setFormData({ ...formData, assujetti_tva: e.target.checked })}
                                    className="rounded border-slate-300 text-primary"
                                />
                                <span className="font-medium text-slate-700">{__('Fournisseur assujetti à la TVA (16%)')}{' '}</span>
                            </label>
                        </div>

                        {/* 2. Coordonnées avec validation dynamique */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                                {__('2. Localisation & Contact')}{' '}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="sm:col-span-3">
                                    <label className="erp-label">{__('Adresse Physique *')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.adresse_physique}
                                        onChange={(e) => setFormData({ ...formData, adresse_physique: e.target.value })}
                                        className="erp-input"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Ville')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.ville}
                                        onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Province')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.province}
                                        onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Nom du Contact Principal')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.nom_contact_principal}
                                        onChange={(e) => setFormData({ ...formData, nom_contact_principal: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Téléphone Principal *')}{' '}</label>
                                    <input
                                        type="tel"
                                        placeholder="Ex: 0992028194 ou +243992028194"
                                        value={formData.telephone_principal}
                                        onChange={(e) => setFormData({ ...formData, telephone_principal: sanitizePhoneInput(e.target.value) })}
                                        className={`erp-input tabular-nums ${formData.telephone_principal && !phone1Valid ? __('erp-input-error') : ''}`}
                                        required
                                    />
                                    {formData.telephone_principal && !phone1Valid && (
                                        <p className="text-[10.5px] text-red-600 mt-1">{PHONE_HINT}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="erp-label">{__('Téléphone Secondaire')}{' '}</label>
                                    <input
                                        type="tel"
                                        placeholder="Optionnel"
                                        value={formData.telephone_secondaire}
                                        onChange={(e) => setFormData({ ...formData, telephone_secondaire: sanitizePhoneInput(e.target.value) })}
                                        className={`erp-input tabular-nums ${formData.telephone_secondaire && !phone2Valid ? __('erp-input-error') : ''}`}
                                    />
                                    {formData.telephone_secondaire && !phone2Valid && (
                                        <p className="text-[10.5px] text-red-600 mt-1">{PHONE_HINT}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="erp-label">{__('Email')}{' '}</label>
                                    <input
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className={`erp-input ${formData.email && !emailValid ? __('erp-input-error') : ''}`}
                                    />
                                    {formData.email && !emailValid && (
                                        <p className="text-[10.5px] text-red-600 mt-1">{__('Adresse email invalide.')}{' '}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 3. Coordonnées Bancaires */}
                        <div className="space-y-3">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                                {__('3. Coordonnées Bancaires & Mobile Money')}{' '}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="erp-label">{__('Nom de la Banque')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.nom_banque}
                                        onChange={(e) => setFormData({ ...formData, nom_banque: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('N° Compte Bancaire (Credit Acct.)')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.numero_compte_bancaire}
                                        onChange={(e) => setFormData({ ...formData, numero_compte_bancaire: e.target.value })}
                                        className="erp-input tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Devise Principale')}{' '}</label>
                                    <select
                                        value={formData.devise_principale}
                                        onChange={(e) => setFormData({ ...formData, devise_principale: e.target.value })}
                                        className="erp-input font-medium"
                                    >
                                        <option value="USD">USD</option>
                                        <option value="CDF">CDF</option>
                                        <option value="EUR">EUR</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="erp-label">{__('Code SWIFT')}{' '}</label>
                                    <input
                                        type="text"
                                        value={formData.code_swift}
                                        onChange={(e) => setFormData({ ...formData, code_swift: e.target.value })}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Compte Mobile Money')}{' '}</label>
                                    <input
                                        type="tel"
                                        placeholder="Ex: 0851139627"
                                        value={formData.compte_mobile_money}
                                        onChange={(e) => setFormData({ ...formData, compte_mobile_money: sanitizePhoneInput(e.target.value) })}
                                        className={`erp-input tabular-nums ${formData.compte_mobile_money && !mobileMoneyValid ? __('erp-input-error') : ''}`}
                                    />
                                    {formData.compte_mobile_money && !mobileMoneyValid && (
                                        <p className="text-[10.5px] text-red-600 mt-1">{PHONE_HINT}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 4. Jointure des documents (Contrat, RCCM, Impôt...) directement dans le formulaire */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                    <Paperclip className="w-3.5 h-3.5 text-primary" />
                                    {__('4. Pièces & Contrats à joindre au dossier')}{' '}</h3>
                                <button type="button" onClick={addPendingDoc} className="erp-btn-secondary py-1 px-2.5 text-[11px]">
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{__('Joindre un document')}{' '}</span>
                                </button>
                            </div>

                            {editingSupplier && editingSupplier.documents.length > 0 && (
                                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-1">
                                    <p className="text-[11px] font-medium text-slate-600">
                                        {editingSupplier.documents.length} {__('document(s) déjà enregistré(s) :')}{' '}</p>
                                    <div className="flex flex-wrap gap-2">
                                        {editingSupplier.documents.map((doc) => (
                                            <a
                                                key={doc.id}
                                                href={doc.file_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-slate-300 rounded text-[11px] text-primary hover:bg-slate-50"
                                            >
                                                <FileText className="w-3 h-3" />
                                                <span>{doc.type_document.replace(/_/g, ' ')}</span>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {pendingDocs.length === 0 ? (
                                <p className="text-[11px] text-slate-400">
                                    {__('Cliquez sur « Joindre un document » pour attacher un contrat de partenariat, RCCM, notification Num. Impôt, RIB...')}{' '}</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {pendingDocs.map((doc) => (
                                        <div key={doc.id} className="p-3 bg-slate-50 border border-slate-200 rounded grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                            <div className="sm:col-span-3">
                                                <label className="erp-label">{__('Type de pièce *')}{' '}</label>
                                                <select
                                                    value={doc.type_document}
                                                    onChange={(e) => updatePendingDoc(doc.id, "type_document", e.target.value)}
                                                    className="erp-input"
                                                >
                                                    {typesDocuments.map((t) => (
                                                        <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <label className="erp-label">{__('N° Document')}{' '}</label>
                                                <input
                                                    type="text"
                                                    placeholder="Ex: CTR-01"
                                                    value={doc.numero_document}
                                                    onChange={(e) => updatePendingDoc(doc.id, 'numero_document', e.target.value)}
                                                    className="erp-input"
                                                />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <label className="erp-label">{__('Expiration')}{' '}</label>
                                                <input
                                                    type="date"
                                                    value={doc.date_expiration}
                                                    onChange={(e) => updatePendingDoc(doc.id, 'date_expiration', e.target.value)}
                                                    className="erp-input"
                                                />
                                            </div>
                                            <div className="sm:col-span-4">
                                                <label className="erp-label">{__('Fichier (PDF, JPG, PNG) *')}{' '}</label>
                                                <input
                                                    type="file"
                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                    onChange={(e) => updatePendingDoc(doc.id, 'file', e.target.files ? e.target.files[0] : null)}
                                                    className="w-full text-[11px] border border-dashed border-slate-300 rounded p-1 bg-white"
                                                    required
                                                />
                                            </div>
                                            <div className="sm:col-span-1 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => removePendingDoc(doc.id)}
                                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                                                    title="Retirer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                            <button type="button" onClick={() => setModalOpen(false)} className="erp-btn-secondary">
                                {__('Annuler')}{' '}</button>
                            <button
                                type="submit"
                                disabled={saving || !phone1Valid || !phone2Valid || !mobileMoneyValid || !emailValid}
                                className="erp-btn-primary"
                            >
                                {saving ? __('Enregistrement...') : editingSupplier ? __('Mettre à jour') : __('Enregistrer le Fournisseur')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODALE DOSSIER & CONTRATS */}
            {docsSupplier && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 text-xs">
                        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
                            <div>
                                <span className="text-[10.5px] font-semibold uppercase text-primary flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5" /> {__('Dossier Administratif & Contrats')}{' '}</span>
                                <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                                    {docsSupplier.raison_sociale} ({docsSupplier.code_fournisseur})
                                </h2>
                            </div>
                            <button type="button" onClick={() => setDocsSupplier(null)}><X className="w-5 h-5 text-slate-400" /></button>
                        </header>

                        <form onSubmit={handleUploadDocument} className="p-4 bg-slate-50 border border-slate-200 rounded space-y-3">
                            <h3 className="font-semibold text-slate-800 text-xs">{__('Joindre un document supplémentaire')}{' '}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="erp-label">{__('Type de document *')}{' '}</label>
                                    <select
                                        value={docForm.data.type_document}
                                        onChange={(e) => docForm.setData("type_document", e.target.value)}
                                        className="erp-input"
                                    >
                                        {typesDocuments.map((t) => (
                                            <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="erp-label">{__('N° Document / Contrat')}{' '}</label>
                                    <input
                                        type="text"
                                        value={docForm.data.numero_document}
                                        onChange={(e) => docForm.setData('numero_document', e.target.value)}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Statut Vérification')}{' '}</label>
                                    <select
                                        value={docForm.data.statut_verification}
                                        onChange={(e) => docForm.setData("statut_verification", e.target.value)}
                                        className="erp-input"
                                    >
                                        {statutsVerification.map((st) => <option key={st} value={st}>{st}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="erp-label">{__('Date Émission')}{' '}</label>
                                    <input
                                        type="date"
                                        value={docForm.data.date_emission}
                                        onChange={(e) => docForm.setData('date_emission', e.target.value)}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Date Expiration')}{' '}</label>
                                    <input
                                        type="date"
                                        value={docForm.data.date_expiration}
                                        onChange={(e) => docForm.setData('date_expiration', e.target.value)}
                                        className="erp-input"
                                    />
                                </div>
                                <div>
                                    <label className="erp-label">{__('Fichier scanné (PDF/IMG, max 10Mo) *')}{' '}</label>
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={(e) => docForm.setData('file', e.target.files ? e.target.files[0] : null)}
                                        className="w-full border border-dashed border-slate-300 rounded p-1.5 bg-white text-[11px]"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={docForm.processing || !docForm.data.file} className="erp-btn-primary">
                                    {docForm.processing ? __('Envoi...') : __('Ajouter au Dossier')}
                                </button>
                            </div>
                        </form>

                        <div className="border border-slate-200 rounded overflow-hidden">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr>
                                        <th className="erp-table-th">{__('Type & Fichier')}{' '}</th>
                                        <th className="erp-table-th">{__('N° / Dates')}{' '}</th>
                                        <th className="erp-table-th">{__('Vérification')}{' '}</th>
                                        <th className="erp-table-th text-right">{__('Actions')}{' '}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {docsSupplier.documents.length === 0 ? (
                                        <tr><td colSpan={4} className="p-6 text-center text-slate-400">{__('Aucun document attaché à ce fournisseur.')}{' '}</td></tr>
                                    ) : (
                                        docsSupplier.documents.map((d) => (
                                            <tr key={d.id}>
                                                <td className="p-2.5">
                                                    <p className="font-semibold text-primary flex items-center gap-1">
                                                        <FileText className="w-3.5 h-3.5" />
                                                        {d.type_document.replace(/_/g, ' ')}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">{d.nom_fichier_original} ({d.taille_ko} {__('Ko)')}{' '}</p>
                                                </td>
                                                <td className="p-2.5 text-[11px] text-slate-600 tabular-nums">
                                                    <p>{__('N° :')}{' '}{d.numero_document || '—'}</p>
                                                    <p>{__('Exp :')}{' '}{d.date_expiration || '—'}</p>
                                                </td>
                                                <td className="p-2.5">
                                                    <select
                                                        value={d.statut_verification}
                                                        onChange={(e) => handleDocStatusChange(d.id, e.target.value)}
                                                        className="erp-input w-auto py-1 text-[11px]"
                                                    >
                                                        {statutsVerification.map((st) => <option key={st} value={st}>{st}</option>)}
                                                    </select>
                                                </td>
                                                <td className="p-2.5 text-right space-x-1">
                                                    <a
                                                        href={d.file_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-primary rounded font-medium hover:bg-slate-200"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" /> {__('Voir')}{' '}</a>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteDoc(d.id)}
                                                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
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

            {deleteTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md p-6 max-w-md w-full space-y-4 text-xs shadow-modal border border-slate-200">
                        <h3 className="font-semibold text-base text-slate-900">{__('Supprimer ce fournisseur ?')}{' '}</h3>
                        <p className="text-slate-600">
                            {__('Voulez-vous supprimer définitivement')}{' '}<strong>{deleteTarget.raison_sociale}</strong> {__('et tous ses documents scannés ?')}{' '}</p>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                            <button type="button" onClick={() => setDeleteTarget(null)} className="erp-btn-secondary">{__('Annuler')}{' '}</button>
                            <button type="button" onClick={handleDelete} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded font-medium">{__('Supprimer')}{' '}</button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}