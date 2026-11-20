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

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Direction Financière</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">Comptes Bancaires</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            Gestion des Comptes Bancaires (Sans Solde)
                        </h1>
                        <p className="text-xs text-gray-500 mt-1">
                            Référentiel signalétique des comptes à débiter sur les Payment Requests (aucun suivi de solde).
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow-sm transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nouveau Compte Bancaire</span>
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

                {/* Tableau Comptes Bancaires */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-72">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="Rechercher libellé, banque, N° compte, code..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white focus:outline-none focus:border-[#04326D]"
                                />
                            </div>
                            <select
                                value={currencyFilter}
                                onChange={(e) => setCurrencyFilter(e.target.value)}
                                className="border border-[#B2BED6] rounded px-2.5 py-1.5 text-xs font-semibold bg-white"
                            >
                                <option value="all">Toutes devises</option>
                                <option value="USD">USD</option>
                                <option value="FC">FC (CDF)</option>
                                <option value="EUR">EUR</option>
                            </select>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                            {filteredAccounts.length} compte(s)
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-[#0B192C] text-white uppercase text-[10px] font-bold tracking-wider">
                                    <th className="px-4 py-3">Intitulé / Code</th>
                                    <th className="px-4 py-3">Banque</th>
                                    <th className="px-4 py-3">N° Compte (Debited Acct.)</th>
                                    <th className="px-4 py-3 text-center">Devise</th>
                                    <th className="px-4 py-3">Caisses associées</th>
                                    <th className="px-4 py-3 text-center">Statut</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {filteredAccounts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-gray-400 italic">
                                            Aucun compte bancaire trouvé.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAccounts.map((acc) => (
                                        <tr key={acc.id} className="hover:bg-[#F9F9FF]">
                                            <td className="px-4 py-3.5">
                                                <p className="font-bold text-[#0B192C]">{acc.label}</p>
                                                {acc.code && (
                                                    <span className="text-[10px] font-mono bg-blue-50 text-[#04326D] px-1.5 py-0.5 rounded font-bold">
                                                        {acc.code}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-semibold text-gray-800">{acc.bank_name}</p>
                                                {acc.swift_code && <p className="text-[10px] font-mono text-gray-500">SWIFT : {acc.swift_code}</p>}
                                            </td>
                                            <td className="px-4 py-3.5 font-mono font-bold text-[#04326D]">
                                                {acc.account_number}
                                            </td>
                                            <td className="px-4 py-3.5 text-center font-mono font-bold">
                                                {acc.currency}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                {acc.cash_registers.length === 0 ? (
                                                    <span className="text-[11px] text-gray-400 italic">Aucune caisse liée</span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1">
                                                        {acc.cash_registers.map((c) => (
                                                            <span key={c.id} className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-900 rounded text-[10px] font-bold">
                                                                {c.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                    acc.is_active
                                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                        : 'bg-gray-100 text-gray-600 border-gray-200'
                                                }`}>
                                                    {acc.is_active ? 'Actif' : 'Inactif'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(acc)}
                                                        className="p-1.5 text-[#04326D] hover:bg-blue-50 rounded transition"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(acc)}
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

                {/* Liaison rapide Caisse -> Compte Bancaire */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b pb-2.5">
                        <Link2 className="w-4 h-4 text-[#F58F20]" />
                        <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                            Correspondance Rapide Caisse &harr; Compte Bancaire (Pour Payment Request)
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        {cashRegisters.map((cr) => {
                            const matchingAccounts = bankAccounts.filter((a) => a.is_active && a.currency === cr.devise);
                            return (
                                <div key={cr.id} className="p-3 bg-gray-50 border border-gray-200 rounded space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <strong className="text-[#0B192C]">{cr.name}</strong>
                                        <span className="font-mono text-[10px] font-bold bg-white border px-1.5 py-0.5 rounded">{cr.devise}</span>
                                    </div>
                                    <select
                                        value={cr.bank_account_id ?? ''}
                                        onChange={(e) => handleLinkCashRegister(cr.id, e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-1.5 text-xs bg-white font-semibold"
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
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
                    <form onSubmit={handleSubmit} className="bg-white rounded border border-[#B2BED6] shadow-2xl max-w-lg w-full p-6 space-y-4 text-xs">
                        <header className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-base font-bold text-[#0B192C]">
                                {editing ? `Modifier Compte : ${editing.label}` : 'Nouveau Compte Bancaire'}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
                        </header>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Intitulé (ex: Compte Principal) *</label>
                                <input
                                    type="text"
                                    value={form.data.label}
                                    onChange={(e) => form.setData('label', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                    required
                                />
                                {form.errors.label && <p className="text-[10px] text-red-600 mt-1">{form.errors.label}</p>}
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Nom de la Banque *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Rawbank, TMB..."
                                    value={form.data.bank_name}
                                    onChange={(e) => form.setData('bank_name', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                    required
                                />
                                {form.errors.bank_name && <p className="text-[10px] text-red-600 mt-1">{form.errors.bank_name}</p>}
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-gray-700 mb-1">Numéro de Compte (Debited Acct.) *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: 00017255001000701642864USD"
                                    value={form.data.account_number}
                                    onChange={(e) => form.setData('account_number', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono font-bold"
                                    required
                                />
                                {form.errors.account_number && <p className="text-[10px] text-red-600 mt-1">{form.errors.account_number}</p>}
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Devise *</label>
                                <select
                                    value={form.data.currency}
                                    onChange={(e) => form.setData('currency', e.target.value as 'USD' | 'FC' | 'EUR')}
                                    className="w-full border border-[#B2BED6] rounded p-2 bg-white font-bold"
                                >
                                    <option value="USD">USD</option>
                                    <option value="FC">FC (CDF)</option>
                                    <option value="EUR">EUR</option>
                                </select>
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">Code Programme / Compte (ex: OC1)</label>
                                <input
                                    type="text"
                                    value={form.data.code}
                                    onChange={(e) => form.setData('code', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-gray-700 mb-1">Code SWIFT (Optionnel)</label>
                                <input
                                    type="text"
                                    value={form.data.swift_code}
                                    onChange={(e) => form.setData('swift_code', e.target.value)}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                />
                            </div>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                                className="rounded border-gray-300 text-[#04326D]"
                            />
                            <span className="font-semibold text-gray-700">Compte actif (disponible sur les Payment Requests)</span>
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
                        <h3 className="font-bold text-base text-[#0B192C]">Supprimer ce compte bancaire ?</h3>
                        <p className="text-gray-600">
                            Voulez-vous supprimer <strong>{deleteTarget.label}</strong> ({deleteTarget.account_number}) ?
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