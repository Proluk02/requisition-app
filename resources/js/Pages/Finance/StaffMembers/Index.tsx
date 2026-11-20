import { useState, useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    UserCheck,
    Plus,
    Search,
    Pencil,
    Trash2,
    CheckCircle2,
    AlertCircle,
    X,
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

    return (
        <AppLayout>
            <Head title="Staff & Matricules (Avances)" />

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Direction Financière</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">Staff &amp; Matricules</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            Référentiel du Staff (Codes Matricules pour Avances)
                        </h1>
                        <p className="text-xs text-gray-500 mt-1">
                            Sélectionnable dans le champ &laquo; Payable To / Matricule &raquo; du Payment Request lorsqu&apos;il s&apos;agit d&apos;une avance à un employé.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nouveau Membre Staff</span>
                    </button>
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

                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Rechercher matricule (BP...), nom, fonction..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">Tous</option>
                                <option value="active">Actifs</option>
                                <option value="inactive">Inactifs</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                            {filtered.length} membre(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">Matricule</th>
                                    <th className="px-4 py-3">Nom Complet</th>
                                    <th className="px-4 py-3">Fonction / Poste</th>
                                    <th className="px-4 py-3">Contact</th>
                                    <th className="px-4 py-3">Compte Bancaire</th>
                                    <th className="px-4 py-3 text-center">Statut</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-gray-400 italic">
                                            Aucun membre trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((s) => (
                                        <tr key={s.id} className="hover:bg-[#F9F9FF]">
                                            <td className="px-4 py-3 font-mono font-bold text-[#04326D]">{s.matricule}</td>
                                            <td className="px-4 py-3 font-bold text-[#0B192C]">{s.full_name}</td>
                                            <td className="px-4 py-3 text-gray-600">{s.position || '—'}</td>
                                            <td className="px-4 py-3 text-[11px]">
                                                <p>{s.phone || '—'}</p>
                                                {s.email && <p className="text-[#04326D]">{s.email}</p>}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-[11px] text-gray-600">
                                                {s.bank_account_number || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    s.is_active
                                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                        : 'bg-gray-100 text-gray-600 border-gray-200'
                                                }`}>
                                                    {s.is_active ? 'Actif' : 'Inactif'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(s)}
                                                        className="p-1.5 text-[#04326D] hover:bg-blue-50 rounded transition"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(s)}
                                                        className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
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

            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-xl w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-base font-bold text-[#0B192C]">
                                {editing ? `Modifier Staff : ${editing.matricule}` : 'Nouveau Membre du Staff'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
                        </header>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Matricule * (ex: BP053)</label>
                                <input
                                    type="text"
                                    value={form.data.matricule}
                                    onChange={(e) => form.setData('matricule', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono uppercase font-bold"
                                    required
                                />
                                {form.errors.matricule && <p className="text-[10px] text-red-600 mt-1">{form.errors.matricule}</p>}
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Nom Complet *</label>
                                <input
                                    type="text"
                                    value={form.data.full_name}
                                    onChange={(e) => form.setData('full_name', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-semibold"
                                    required
                                />
                                {form.errors.full_name && <p className="text-[10px] text-red-600 mt-1">{form.errors.full_name}</p>}
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Fonction / Poste</label>
                                <input
                                    type="text"
                                    value={form.data.position}
                                    onChange={(e) => form.setData('position', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Téléphone</label>
                                <input
                                    type="text"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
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
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">N° Compte Bancaire (Optionnel)</label>
                                <input
                                    type="text"
                                    value={form.data.bank_account_number}
                                    onChange={(e) => form.setData('bank_account_number', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-gray-700 mb-1">Adresse</label>
                                <input
                                    type="text"
                                    value={form.data.address}
                                    onChange={(e) => form.setData('address', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-gray-700 mb-1">Compte Utilisateur lié (Optionnel)</label>
                                <select
                                    value={form.data.user_id}
                                    onChange={(e) => form.setData('user_id', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 bg-white"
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
                                className="rounded border-gray-300 text-[#04326D]"
                            />
                            <span className="font-semibold text-gray-700">Membre actif (disponible pour les avances)</span>
                        </label>

                        <div className="flex justify-end gap-2 pt-3 border-t">
                            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded">Annuler</button>
                            <button type="submit" disabled={form.processing} className="px-5 py-2 bg-[#04326D] text-white rounded font-bold">
                                {form.processing ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Enregistrer'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {deleteTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded p-6 max-w-md w-full space-y-4 text-xs shadow-2xl">
                        <h3 className="font-bold text-base text-[#0B192C]">Supprimer ce membre du staff ?</h3>
                        <p className="text-gray-600">
                            Voulez-vous supprimer <strong>{deleteTarget.matricule} — {deleteTarget.full_name}</strong> ?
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