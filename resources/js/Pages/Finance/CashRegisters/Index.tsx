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

            <div className="space-y-5">
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <FolderKanban className="w-3.5 h-3.5 text-primary" />
                            <span>Direction Financière</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">Caisses (Sans Solde)</span>
                        </nav>
                        <h1>Caisses &amp; Sources de Financement (Sans Solde)</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Sources sélectionnables sur les réquisitions (Caisse Principale, Local Found, Saint-Jean Eudes, Boulangerie...).
                        </p>
                    </div>

                    <button type="button" onClick={openCreate} className="erp-btn-primary">
                        <Plus className="w-4 h-4" />
                        <span>Nouvelle Caisse</span>
                    </button>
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

                <div className="erp-card overflow-hidden">
                    <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="relative w-72">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Rechercher nom, code, devise, compte lié..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="erp-input pl-8"
                            />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {filtered.length} caisse(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr>
                                    <th className="erp-table-th">Nom de la Caisse</th>
                                    <th className="erp-table-th">Code</th>
                                    <th className="erp-table-th text-center">Devise</th>
                                    <th className="erp-table-th">Compte Bancaire Associé</th>
                                    <th className="erp-table-th text-center">Statut</th>
                                    <th className="erp-table-th text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-slate-400">
                                            Aucune caisse trouvée.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((c) => (
                                        <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                                            <td className="px-4 py-3 font-medium text-primary">{c.code}</td>
                                            <td className="px-4 py-3 text-center font-semibold">{c.devise}</td>
                                            <td className="px-4 py-3">
                                                {c.bank_account_label ? (
                                                    <div>
                                                        <p className="font-medium text-primary">{c.bank_account_label}</p>
                                                        <p className="text-[10.5px] text-slate-500 tabular-nums">{c.bank_account_number}</p>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400 text-[11px]">Paiement Cash / Non lié</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                                                    c.is_active
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                    {c.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(c)}
                                                        className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(c)}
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
                    <form onSubmit={handleSubmit} className="bg-white rounded-md border border-slate-200 shadow-modal max-w-md w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h2 className="text-base font-semibold text-slate-900">
                                {editing ? `Modifier Caisse : ${editing.name}` : 'Nouvelle Caisse (Sans Solde)'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
                        </header>

                        <div className="space-y-3">
                            <div>
                                <label className="erp-label">Nom de la Caisse *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Caisse Principale, Boulangerie, Local Found..."
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className="erp-input"
                                    required
                                />
                                {form.errors.name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.name}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="erp-label">Code Unique *</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: CP-USD"
                                        value={form.data.code}
                                        onChange={(e) => form.setData('code', e.target.value.toUpperCase())}
                                        className="erp-input uppercase"
                                        required
                                    />
                                    {form.errors.code && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.code}</p>}
                                </div>
                                <div>
                                    <label className="erp-label">Devise *</label>
                                    <select
                                        value={form.data.devise}
                                        onChange={(e) => form.setData({ ...form.data, devise: e.target.value as 'USD' | 'FC' | 'EUR', bank_account_id: '' })}
                                        className="erp-input font-medium"
                                    >
                                        <option value="USD">USD</option>
                                        <option value="FC">FC (CDF)</option>
                                        <option value="EUR">EUR</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="erp-label">Compte Bancaire associé (Optionnel)</label>
                                <select
                                    value={form.data.bank_account_id}
                                    onChange={(e) => form.setData('bank_account_id', e.target.value)}
                                    className="erp-input"
                                >
                                    <option value="">— Aucun (Caisse cash / sélection manuelle au PR) —</option>
                                    {matchingBankAccounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.label} ({a.account_number})
                                        </option>
                                    ))}
                                </select>
                                {form.errors.bank_account_id && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.bank_account_id}</p>}
                            </div>
                            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_active}
                                    onChange={(e) => form.setData('is_active', e.target.checked)}
                                    className="rounded border-slate-300 text-primary"
                                />
                                <span className="font-medium text-slate-700">Caisse active (visible lors des réquisitions)</span>
                            </label>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                            <button type="button" onClick={() => setModalOpen(false)} className="erp-btn-secondary">Annuler</button>
                            <button type="submit" disabled={form.processing} className="erp-btn-primary">
                                {form.processing ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Enregistrer'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {deleteTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md p-6 max-w-md w-full space-y-4 text-xs shadow-modal border border-slate-200">
                        <h3 className="font-semibold text-base text-slate-900">Supprimer cette caisse ?</h3>
                        <p className="text-slate-600">
                            Voulez-vous supprimer <strong>{deleteTarget.name}</strong> ({deleteTarget.code}) ?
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