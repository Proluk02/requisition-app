import { useState, useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { isValidEmail, isValidPhone, PHONE_HINT, sanitizePhoneInput } from '@/lib/validation';
import {
    UserCheck,
    Plus,
    Search,
    Pencil,
    Trash2,
    CheckCircle2,
    AlertCircle,
    X,
    FileSpreadsheet,
    Download,
    Upload,
} from 'lucide-react';

interface StaffMemberItem {
    id: string;
    matricule: string;
    full_name: string;
    position?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    bank_account_number?: string | null;
    user_id?: string | null;
    user_email?: string | null;
    is_active: boolean;
}

interface UserOption {
    id: string;
    name: string;
    email: string;
}

interface Props extends PageProps {
    staffMembers?: StaffMemberItem[];
    users?: UserOption[];
}

export default function StaffMembersIndex({
    staffMembers = [],
    users = [],
}: Props) {
    const { flash } = usePage<PageProps & { flash?: { success?: string; error?: string } }>().props;

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<StaffMemberItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<StaffMemberItem | null>(null);

    const [importFile, setImportFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);

    const form = useForm({
        matricule: '',
        full_name: '',
        position: '',
        phone: '',
        email: '',
        address: '',
        bank_account_number: '',
        user_id: '',
        is_active: true,
    });

    const phoneValid = isValidPhone(form.data.phone, false);
    const emailValid = isValidEmail(form.data.email, false);

    const filtered = useMemo(() => {
        const q = search.toLowerCase().trim();
        return staffMembers.filter((s) => {
            if (statusFilter === 'active' && !s.is_active) return false;
            if (statusFilter === 'inactive' && s.is_active) return false;
            if (!q) return true;
            return (
                s.matricule.toLowerCase().includes(q) ||
                s.full_name.toLowerCase().includes(q) ||
                (s.position?.toLowerCase().includes(q) ?? false) ||
                (s.phone?.toLowerCase().includes(q) ?? false) ||
                (s.email?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [staffMembers, search, statusFilter]);

    const openCreate = () => {
        setEditing(null);
        form.setData({
            matricule: '',
            full_name: '',
            position: '',
            phone: '',
            email: '',
            address: '',
            bank_account_number: '',
            user_id: '',
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (s: StaffMemberItem) => {
        setEditing(s);
        form.setData({
            matricule: s.matricule,
            full_name: s.full_name,
            position: s.position ?? '',
            phone: s.phone ?? '',
            email: s.email ?? '',
            address: s.address ?? '',
            bank_account_number: s.bank_account_number ?? '',
            user_id: s.user_id ?? '',
            is_active: s.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!phoneValid || !emailValid) return;

        if (editing) {
            form.put(route('finance.staff-members.update', editing.id), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post(route('finance.staff-members.store'), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(route('finance.staff-members.destroy', deleteTarget.id), {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const handleImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!importFile) return;
        setImporting(true);
        router.post(
            route('finance.staff-members.import'),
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

    return (
        <AppLayout>
            <Head title="Staff & Matricules (Avances)" />

            <div className="space-y-5">
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-primary" />
                            <span>Direction Financière</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">Staff &amp; Matricules</span>
                        </nav>
                        <h1>Référentiel du Staff (Codes Matricules pour Avances)</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Utilisé pour les avances employés sur les Payment Requests et importable par fichier Excel.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <a href={route('finance.staff-members.template')} className="erp-btn-secondary">
                            <Download className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Modèle Excel</span>
                        </a>
                        <button type="button" onClick={openCreate} className="erp-btn-primary">
                            <Plus className="w-4 h-4" />
                            <span>Nouveau Membre Staff</span>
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

                {/* Import Excel Staff */}
                <form onSubmit={handleImport} className="erp-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                            <p className="font-semibold text-slate-900">Importation du Staff par fichier Excel (.xlsx, .xls, .csv)</p>
                            <p className="text-[11px] text-slate-500">Crée ou met à jour les employés par matricule (ex. BP001..BP053) avec validation des numéros.</p>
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
                            <span>{importing ? 'Import...' : 'Importer'}</span>
                        </button>
                    </div>
                </form>

                <div className="erp-card overflow-hidden">
                    <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Rechercher matricule (BP...), nom, fonction..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="erp-input pl-8"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">Tous</option>
                                <option value="active">Actifs</option>
                                <option value="inactive">Inactifs</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {filtered.length} membre(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr>
                                    <th className="erp-table-th">Matricule</th>
                                    <th className="erp-table-th">Nom Complet</th>
                                    <th className="erp-table-th">Fonction / Poste</th>
                                    <th className="erp-table-th">Contact</th>
                                    <th className="erp-table-th">Compte Bancaire</th>
                                    <th className="erp-table-th text-center">Statut</th>
                                    <th className="erp-table-th text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400">
                                            Aucun membre trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3 font-semibold text-primary tabular-nums">{s.matricule}</td>
                                            <td className="px-4 py-3 font-semibold text-slate-900">{s.full_name}</td>
                                            <td className="px-4 py-3 text-slate-600">{s.position || '—'}</td>
                                            <td className="px-4 py-3 text-[11px]">
                                                <p className="tabular-nums text-slate-800">{s.phone || '—'}</p>
                                                {s.email && <p className="text-primary">{s.email}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-[11px] text-slate-600 tabular-nums">
                                                {s.bank_account_number || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                                                    s.is_active
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                    {s.is_active ? 'Actif' : 'Inactif'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(s)}
                                                        className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(s)}
                                                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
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

            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded-md border border-slate-200 shadow-modal max-w-xl w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h2 className="text-base font-semibold text-slate-900">
                                {editing ? `Modifier Staff : ${editing.matricule}` : 'Nouveau Membre du Staff'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
                        </header>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="erp-label">Matricule * (ex: BP053)</label>
                                <input
                                    type="text"
                                    value={form.data.matricule}
                                    onChange={(e) => form.setData('matricule', e.target.value.toUpperCase())}
                                    className="erp-input uppercase font-semibold"
                                    required
                                />
                                {form.errors.matricule && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.matricule}</p>}
                            </div>
                            <div>
                                <label className="erp-label">Nom Complet *</label>
                                <input
                                    type="text"
                                    value={form.data.full_name}
                                    onChange={(e) => form.setData('full_name', e.target.value)}
                                    className="erp-input font-medium"
                                    required
                                />
                                {form.errors.full_name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.full_name}</p>}
                            </div>
                            <div>
                                <label className="erp-label">Fonction / Poste</label>
                                <input
                                    type="text"
                                    value={form.data.position}
                                    onChange={(e) => form.setData('position', e.target.value)}
                                    className="erp-input"
                                />
                            </div>
                            <div>
                                <label className="erp-label">Téléphone</label>
                                <input
                                    type="tel"
                                    placeholder="Ex: 0992028194 ou +243992028194"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', sanitizePhoneInput(e.target.value))}
                                    className={`erp-input tabular-nums ${form.data.phone && !phoneValid ? 'erp-input-error' : ''}`}
                                />
                                {form.data.phone && !phoneValid && <p className="text-[10.5px] text-red-600 mt-1">{PHONE_HINT}</p>}
                                {form.errors.phone && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.phone}</p>}
                            </div>
                            <div>
                                <label className="erp-label">Email</label>
                                <input
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    className={`erp-input ${form.data.email && !emailValid ? 'erp-input-error' : ''}`}
                                />
                                {form.data.email && !emailValid && <p className="text-[10.5px] text-red-600 mt-1">Adresse email invalide.</p>}
                                {form.errors.email && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.email}</p>}
                            </div>
                            <div>
                                <label className="erp-label">N° Compte Bancaire (Optionnel)</label>
                                <input
                                    type="text"
                                    value={form.data.bank_account_number}
                                    onChange={(e) => form.setData('bank_account_number', e.target.value)}
                                    className="erp-input tabular-nums"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="erp-label">Adresse</label>
                                <input
                                    type="text"
                                    value={form.data.address}
                                    onChange={(e) => form.setData('address', e.target.value)}
                                    className="erp-input"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="erp-label">Compte Utilisateur lié (Optionnel)</label>
                                <select
                                    value={form.data.user_id}
                                    onChange={(e) => form.setData('user_id', e.target.value)}
                                    className="erp-input"
                                >
                                    <option value="">— Aucun compte applicatif lié —</option>
                                    {users.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name} ({u.email})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                                className="rounded border-slate-300 text-primary"
                            />
                            <span className="font-medium text-slate-700">Membre actif (disponible pour les avances)</span>
                        </label>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                            <button type="button" onClick={() => setModalOpen(false)} className="erp-btn-secondary">Annuler</button>
                            <button type="submit" disabled={form.processing || !phoneValid || !emailValid} className="erp-btn-primary">
                                {form.processing ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Enregistrer'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {deleteTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md p-6 max-w-md w-full space-y-4 text-xs shadow-modal border border-slate-200">
                        <h3 className="font-semibold text-base text-slate-900">Supprimer ce membre du staff ?</h3>
                        <p className="text-slate-600">
                            Voulez-vous supprimer <strong>{deleteTarget.matricule} — {deleteTarget.full_name}</strong> ?
                        </p>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                            <button type="button" onClick={() => setDeleteTarget(null)} className="erp-btn-secondary">Annuler</button>
                            <button type="button" onClick={handleDelete} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded font-medium">Supprimer</button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}