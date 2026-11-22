import { useState, useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    Wallet,
    Plus,
    Search,
    Pencil,
    Trash2,
    CheckCircle2,
    AlertCircle,
    X,
    Link2,
} from 'lucide-react';

interface LinkedCashRegister {
    id: string;
    name: string;
    devise: string;
}

interface BankAccountItem {
    id: string;
    label: string;
    bank_name: string;
    account_number: string;
    currency: 'USD' | 'FC' | 'EUR';
    code?: string | null;
    swift_code?: string | null;
    is_active: boolean;
    cash_registers: LinkedCashRegister[];
}

interface CashRegisterRow {
    id: string;
    name: string;
    code: string;
    devise: string;
    bank_account_id?: string | null;
    bank_account_label?: string | null;
    is_active: boolean;
}

interface Props extends PageProps {
    bankAccounts?: BankAccountItem[];
    cashRegisters?: CashRegisterRow[];
}

export default function BankAccountsIndex({
    bankAccounts = [],
    cashRegisters = [],
}: Props) {
    const { flash } = usePage<PageProps & { flash?: { success?: string; error?: string } }>().props;

    const [search, setSearch] = useState('');
    const [currencyFilter, setCurrencyFilter] = useState('all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<BankAccountItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<BankAccountItem | null>(null);

    const form = useForm({
        label: '',
        bank_name: '',
        account_number: '',
        currency: 'USD' as 'USD' | 'FC' | 'EUR',
        code: '',
        swift_code: '',
        is_active: true,
    });

    const filteredAccounts = useMemo(() => {
        const q = search.toLowerCase().trim();
        return bankAccounts.filter((a) => {
            if (currencyFilter !== 'all' && a.currency !== currencyFilter) return false;
            if (!q) return true;
            return (
                a.label.toLowerCase().includes(q) ||
                a.bank_name.toLowerCase().includes(q) ||
                a.account_number.toLowerCase().includes(q) ||
                (a.code?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [bankAccounts, search, currencyFilter]);

    const openCreate = () => {
        setEditing(null);
        form.setData({
            label: '',
            bank_name: '',
            account_number: '',
            currency: 'USD',
            code: '',
            swift_code: '',
            is_active: true,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const openEdit = (acc: BankAccountItem) => {
        setEditing(acc);
        form.setData({
            label: acc.label,
            bank_name: acc.bank_name,
            account_number: acc.account_number,
            currency: acc.currency,
            code: acc.code ?? '',
            swift_code: acc.swift_code ?? '',
            is_active: acc.is_active,
        });
        form.clearErrors();
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(route('finance.bank-accounts.update', editing.id), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post(route('finance.bank-accounts.store'), {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(route('finance.bank-accounts.destroy', deleteTarget.id), {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const handleLinkCashRegister = (cashRegisterId: string, bankAccountId: string) => {
        router.patch(
            route('finance.cash-registers.link-bank-account', cashRegisterId),
            { bank_account_id: bankAccountId || null },
            { preserveScroll: true }
        );
    };

    return (
        <AppLayout>
            <Head title="Comptes Bancaires (Finance)" />

            <div className="space-y-5">
                <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5 text-primary" />
                            <span>Direction Financière</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">Comptes Bancaires</span>
                        </nav>
                        <h1>Comptes Bancaires (Sans Solde)</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Référentiel signalétique des comptes utilisés sur les Payment Requests.
                        </p>
                    </div>

                    <button type="button" onClick={openCreate} className="erp-btn-primary">
                        <Plus className="w-4 h-4" />
                        <span>Nouveau Compte Bancaire</span>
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
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Rechercher libellé, banque, N° compte, code..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="erp-input pl-8"
                                />
                            </div>
                            <select
                                value={currencyFilter}
                                onChange={(e) => setCurrencyFilter(e.target.value)}
                                className="erp-input w-auto font-medium"
                            >
                                <option value="all">Toutes devises</option>
                                <option value="USD">USD</option>
                                <option value="FC">FC (CDF)</option>
                                <option value="EUR">EUR</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {filteredAccounts.length} compte(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr>
                                    <th className="erp-table-th">Intitulé / Code</th>
                                    <th className="erp-table-th">Banque</th>
                                    <th className="erp-table-th">N° Compte (Debited Acct.)</th>
                                    <th className="erp-table-th text-center">Devise</th>
                                    <th className="erp-table-th">Caisses associées</th>
                                    <th className="erp-table-th text-center">Statut</th>
                                    <th className="erp-table-th text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filteredAccounts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400">
                                            Aucun compte bancaire trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAccounts.map((acc) => (
                                        <tr key={acc.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900">{acc.label}</p>
                                                {acc.code && (
                                                    <span className="text-[10.5px] bg-primary-soft text-primary px-1.5 py-0.5 rounded font-medium">
                                                        {acc.code}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-800">{acc.bank_name}</p>
                                                {acc.swift_code && <p className="text-[10.5px] text-slate-500">SWIFT : {acc.swift_code}</p>}
                                            </td>
                                            <td className="px-4 py-3 font-medium text-primary tabular-nums">
                                                {acc.account_number}
                                            </td>
                                            <td className="px-4 py-3 text-center font-semibold">
                                                {acc.currency}
                                            </td>
                                            <td className="px-4 py-3">
                                                {acc.cash_registers.length === 0 ? (
                                                    <span className="text-[11px] text-slate-400">Aucune caisse liée</span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1">
                                                        {acc.cash_registers.map((c) => (
                                                            <span key={c.id} className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[10.5px] font-medium">
                                                                {c.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                                                    acc.is_active
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                    {acc.is_active ? 'Actif' : 'Inactif'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(acc)}
                                                        className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(acc)}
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

                {/* Liaison rapide Caisse <-> Compte Bancaire */}
                <div className="erp-card p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
                        <Link2 className="w-4 h-4 text-primary" />
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                            Correspondance Caisse &harr; Compte Bancaire
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        {cashRegisters.map((cr) => {
                            const matchingAccounts = bankAccounts.filter((a) => a.is_active && a.currency === cr.devise);
                            return (
                                <div key={cr.id} className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <strong className="text-slate-900 font-semibold">{cr.name}</strong>
                                        <span className="text-[10.5px] font-semibold bg-white border border-slate-200 px-1.5 py-0.5 rounded">{cr.devise}</span>
                                    </div>
                                    <select
                                        value={cr.bank_account_id ?? ''}
                                        onChange={(e) => handleLinkCashRegister(cr.id, e.target.value)}
                                        className="erp-input font-medium"
                                    >
                                        <option value="">— Aucun compte bancaire lié —</option>
                                        {matchingAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.label} ({a.account_number})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded-md border border-slate-200 shadow-modal max-w-lg w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h2 className="text-base font-semibold text-slate-900">
                                {editing ? `Modifier Compte : ${editing.label}` : 'Nouveau Compte Bancaire'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
                        </header>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="erp-label">Intitulé (ex: Compte Principal) *</label>
                                <input
                                    type="text"
                                    value={form.data.label}
                                    onChange={(e) => form.setData('label', e.target.value)}
                                    className="erp-input"
                                    required
                                />
                                {form.errors.label && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.label}</p>}
                            </div>
                            <div>
                                <label className="erp-label">Nom de la Banque *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Rawbank, TMB..."
                                    value={form.data.bank_name}
                                    onChange={(e) => form.setData('bank_name', e.target.value)}
                                    className="erp-input"
                                    required
                                />
                                {form.errors.bank_name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.bank_name}</p>}
                            </div>
                            <div className="sm:col-span-2">
                                <label className="erp-label">Numéro de Compte (Debited Acct.) *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: 00017255001000701642864USD"
                                    value={form.data.account_number}
                                    onChange={(e) => form.setData('account_number', e.target.value)}
                                    className="erp-input font-medium tabular-nums"
                                    required
                                />
                                {form.errors.account_number && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.account_number}</p>}
                            </div>
                            <div>
                                <label className="erp-label">Devise *</label>
                                <select
                                    value={form.data.currency}
                                    onChange={(e) => form.setData('currency', e.target.value as 'USD' | 'FC' | 'EUR')}
                                    className="erp-input font-medium"
                                >
                                    <option value="USD">USD</option>
                                    <option value="FC">FC (CDF)</option>
                                    <option value="EUR">EUR</option>
                                </select>
                            </div>
                            <div>
                                <label className="erp-label">Code Programme / Compte (ex: OC1)</label>
                                <input
                                    type="text"
                                    value={form.data.code}
                                    onChange={(e) => form.setData('code', e.target.value)}
                                    className="erp-input"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="erp-label">Code SWIFT (Optionnel)</label>
                                <input
                                    type="text"
                                    value={form.data.swift_code}
                                    onChange={(e) => form.setData('swift_code', e.target.value)}
                                    className="erp-input"
                                />
                            </div>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                                className="rounded border-slate-300 text-primary"
                            />
                            <span className="font-medium text-slate-700">Compte actif (disponible sur les Payment Requests)</span>
                        </label>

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
                        <h3 className="font-semibold text-base text-slate-900">Supprimer ce compte bancaire ?</h3>
                        <p className="text-slate-600">
                            Voulez-vous supprimer <strong>{deleteTarget.label}</strong> ({deleteTarget.account_number}) ?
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