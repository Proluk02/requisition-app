import { useState, useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    FolderKanban,
    Plus,
    Search,
    Pencil,
    Trash2,
    CheckCircle2,
    AlertCircle,
    X,
} from 'lucide-react';

interface CashRegisterItem {
    id: string;
    name: string;
    code: string;
    devise: 'USD' | 'FC' | 'EUR';
    bank_account_id?: string | null;
    bank_account_label?: string | null;
    bank_account_number?: string | null;
    is_active: boolean;
}

interface BankAccountOption {
    id: string;
    label: string;
    bank_name: string;
    account_number: string;
    currency: string;
}

interface Props extends PageProps {
    cashRegisters?: CashRegisterItem[];
    bankAccounts?: BankAccountOption[];
}

export default function CashRegistersIndex({
    cashRegisters = [],
    bankAccounts = [],
}: Props) {
    const { flash } = usePage<PageProps & { flash?: { success?: string; error?: string } }>().props;

    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<CashRegisterItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<CashRegisterItem | null>(null);

    const form = useForm({
        name: '',
        code: '',
        devise: 'USD' as 'USD' | 'FC' | 'EUR',
        bank_account_id: '',
        is_active: true,
    });

    const filtered = useMemo(() => {
        const q = search.toLowerCase().trim();
        return cashRegisters.filter((c) => {
            if (!q) return true;
            return (
                c.name.toLowerCase().includes(q) ||
                c.code.toLowerCase().includes(q) ||
                c.devise.toLowerCase().includes(q) ||
                (c.bank_account_label?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [cashRegisters, search]);

    const matchingBankAccounts = useMemo(
        () => bankAccounts.filter((a) => a.currency === form.data.devise),
        [bankAccounts, form.data.devise]
    );

    const openCreate = () => {
        setEditing(null);
        form.setData({
            name: '',
            code: '',
            devise: 'USD',
            bank_account_id: '',
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (c: CashRegisterItem) => {
        setEditing(c);
        form.setData({
            name: c.name,
            code: c.code,
            devise: c.devise,
            bank_account_id: c.bank_account_id ?? '',
            is_active: c.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(route('finance.cash-registers.update', editing.id), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post(route('finance.cash-registers.store'), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(route('finance.cash-registers.destroy', deleteTarget.id), {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <AppLayout>
            <Head title="Caisses & Sources (Sans Solde)" />

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <FolderKanban className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Direction Financière</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">Caisses (Sans Solde)</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            Gestion des Caisses / Sources de Financement (Sans Solde)
                        </h1>
                        <p className="text-xs text-gray-500 mt-1">
                            Définissez les caisses sélectionnables sur les réquisitions (Caisse Principale, Local Found, Saint-Jean Eudes, Boulangerie...) et liez-les aux comptes bancaires.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nouvelle Caisse</span>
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
                        <div className="relative w-72">
                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Rechercher nom, code, devise, compte lié..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                            />
                        </div>
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                            {filtered.length} caisse(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">Nom de la Caisse</th>
                                    <th className="px-4 py-3">Code</th>
                                    <th className="px-4 py-3 text-center">Devise</th>
                                    <th className="px-4 py-3">Compte Bancaire Associé</th>
                                    <th className="px-4 py-3 text-center">Statut</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-gray-400 italic">
                                            Aucune caisse trouvée.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((c) => (
                                        <tr key={c.id} className="hover:bg-[#F9F9FF]">
                                            <td className="px-4 py-3.5 font-bold text-[#0B192C]">{c.name}</td>
                                            <td className="px-4 py-3.5 font-mono text-[#04326D] font-bold">{c.code}</td>
                                            <td className="px-4 py-3.5 text-center font-mono font-bold">{c.devise}</td>
                                            <td className="px-4 py-3.5">
                                                {c.bank_account_label ? (
                                                    <div>
                                                        <p className="font-semibold text-[#04326D]">{c.bank_account_label}</p>
                                                        <p className="text-[10px] font-mono text-gray-500">{c.bank_account_number}</p>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400 italic text-[11px]">Paiement Cash / Non lié</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    c.is_active
                                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                        : 'bg-gray-100 text-gray-600 border-gray-200'
                                                }`}>
                                                    {c.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(c)}
                                                        className="p-1.5 text-[#04326D] hover:bg-blue-50 rounded transition"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(c)}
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
                    <form onSubmit={handleSubmit} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-base font-bold text-[#0B192C]">
                                {editing ? `Modifier Caisse : ${editing.name}` : 'Nouvelle Caisse (Sans Solde)'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
                        </header>

                        <div className="space-y-3">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Nom de la Caisse *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Caisse Principale, Boulangerie, Local Found..."
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                    required
                                />
                                {form.errors.name && <p className="text-[10px] text-red-600 mt-1">{form.errors.name}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Code Unique *</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: CP-USD"
                                        value={form.data.code}
                                        onChange={(e) => form.setData('code', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono uppercase"
                                        required
                                    />
                                    {form.errors.code && <p className="text-[10px] text-red-600 mt-1">{form.errors.code}</p>}
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Devise *</label>
                                    <select
                                        value={form.data.devise}
                                        onChange={(e) => form.setData({ ...form.data, devise: e.target.value as 'USD' | 'FC' | 'EUR', bank_account_id: '' })}
                                        className="w-full border border-[#B2BED6] rounded p-2 bg-white font-bold"
                                    >
                                        <option value="USD">USD</option>
                                        <option value="FC">FC (CDF)</option>
                                        <option value="EUR">EUR</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Compte Bancaire associé (Optionnel)</label>
                                <select
                                    value={form.data.bank_account_id}
                                    onChange={(e) => form.setData('bank_account_id', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 bg-white"
                                >
                                    <option value="">— Aucun (Caisse cash / sélection manuelle au PR) —</option>
                                    {matchingBankAccounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.label} ({a.account_number})
                                        </option>
                                    ))}
                                </select>
                                {form.errors.bank_account_id && <p className="text-[10px] text-red-600 mt-1">{form.errors.bank_account_id}</p>}
                            </div>
                            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_active}
                                    onChange={(e) => form.setData('is_active', e.target.checked)}
                                    className="rounded border-gray-300 text-[#04326D]"
                                />
                                <span className="font-semibold text-gray-700">Caisse active (visible lors des réquisitions)</span>
                            </label>
                        </div>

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
                        <h3 className="font-bold text-base text-[#0B192C]">Supprimer cette caisse ?</h3>
                        <p className="text-gray-600">
                            Voulez-vous supprimer <strong>{deleteTarget.name}</strong> ({deleteTarget.code}) ?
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