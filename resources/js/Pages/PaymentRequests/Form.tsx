import { useState, useMemo } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import { numberToWordsFR } from '@/lib/numberToWords';
import {
    FileCheck2,
    Save,
    ShieldCheck,
    Building2,
    UserCheck,
    Wallet,
    Paperclip,
    AlertTriangle,
    ChevronRight,
    Lock,
    Search,
    X,
    ExternalLink,
    Upload,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface SupplierOption {
    id: string;
    code_fournisseur: string;
    raison_sociale: string;
    adresse_physique: string;
    ville: string;
    telephone_principal: string;
    email?: string | null;
    nom_banque?: string | null;
    numero_compte_bancaire?: string | null;
    compte_mobile_money?: string | null;
    devise_principale: string;
}

interface StaffOption {
    id: string;
    matricule: string;
    full_name: string;
    position?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    bank_account_number?: string | null;
}

interface BankAccountOption {
    id: string;
    label: string;
    bank_name: string;
    account_number: string;
    currency: string;
    code?: string | null;
}

interface PrItem {
    demande_id?: string | null;
    description: string;
    charge_name: string;
    donor_code: string;
    project_code: string;
    logfram_code: string;
    expenditure_type: string;
    amount: number;
}

interface Props extends PageProps {
    requisition: {
        id: string;
        numero: string;
        nature: 'Achat' | 'Service';
        projet: string;
        caisse: string;
        devise: 'USD' | 'FC' | 'EUR';
        montant_total: number;
        observation?: string | null;
        justificatifs: { id: string; name: string; url: string | null }[];
    };
    initialData: {
        voucher_number: string;
        voucher_type: string;
        caisse_label: string;
        payee_type: 'supplier' | 'staff';
        supplier_id: string;
        staff_member_id: string;
        payable_to_name: string;
        payable_to_matricule: string;
        payable_to_address: string;
        payable_to_phone: string;
        payable_to_email: string;
        invoice_number: string;
        invoice_date: string;
        request_date: string;
        bank_account_id: string;
        debited_account: string;
        debited_bank_name: string;
        credit_account: string;
        currency: 'USD' | 'FC' | 'EUR';
        total_amount: number;
        issuance_note: string;
        items: PrItem[];
        signatories: {
            prepared_by_name: string;
            prepared_by_position: string;
            reviewed_by_name: string;
            reviewed_by_position: string;
            approved_by_name: string;
            approved_by_position: string;
        };
    };
    existingAttachments?: { id: string; name: string; url: string }[];
    draftDeadlineAt?: string | null;
    suppliers: SupplierOption[];
    staffMembers: StaffOption[];
    bankAccounts: BankAccountOption[];
    voucherTypes: string[];
    expenditureTypes: string[];
}

const inputCls =
    'w-full h-8 px-2.5 text-xs text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#04326D] focus:ring-2 focus:ring-[#04326D]/15 transition-colors';
const labelCls = 'block text-[11px] font-medium text-slate-600 mb-1';

export default function PaymentRequestForm({
    requisition,
    initialData,
    existingAttachments = [],
    draftDeadlineAt,
    suppliers = [],
    staffMembers = [],
    bankAccounts = [],
    voucherTypes = [],
    expenditureTypes = [],
}: Props) {
    const { __ } = useTranslation();
    const { errors } = usePage<PageProps & { errors: Record<string, string> }>().props;

    const [form, setForm] = useState(initialData);
    const [payeeSearch, setPayeeSearch] = useState('');
    const [attachments, setAttachments] = useState<File[]>([]);
    const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const displayCurrency = form.currency === 'FC' ? 'CDF' : form.currency;

    const matchingBankAccounts = useMemo(
        () => bankAccounts.filter((b) => b.currency === requisition.devise),
        [bankAccounts, requisition.devise]
    );

    const selectedSupplier = useMemo(
        () => suppliers.find((s) => s.id === form.supplier_id) || null,
        [suppliers, form.supplier_id]
    );

    const selectedStaff = useMemo(
        () => staffMembers.find((s) => s.id === form.staff_member_id) || null,
        [staffMembers, form.staff_member_id]
    );

    const filteredSuppliers = useMemo(() => {
        const q = payeeSearch.toLowerCase().trim();
        if (!q) return suppliers;
        return suppliers.filter(
            (s) =>
                s.raison_sociale.toLowerCase().includes(q) ||
                s.code_fournisseur.toLowerCase().includes(q) ||
                s.telephone_principal.includes(q)
        );
    }, [suppliers, payeeSearch]);

    const filteredStaff = useMemo(() => {
        const q = payeeSearch.toLowerCase().trim();
        if (!q) return staffMembers;
        return staffMembers.filter(
            (s) =>
                s.matricule.toLowerCase().includes(q) ||
                s.full_name.toLowerCase().includes(q)
        );
    }, [staffMembers, payeeSearch]);

    const handlePayeeTypeChange = (type: 'supplier' | 'staff') => {
        setPayeeSearch('');
        setForm((prev) => ({
            ...prev,
            payee_type: type,
            supplier_id: '',
            staff_member_id: '',
            payable_to_name: '',
            payable_to_matricule: '',
            payable_to_address: '',
            payable_to_phone: '',
            payable_to_email: '',
            credit_account: '',
        }));
    };

    const handleSelectSupplier = (supplierId: string) => {
        const s = suppliers.find((item) => item.id === supplierId);
        if (!s) {
            setForm((prev) => ({
                ...prev,
                supplier_id: '',
                payable_to_name: '',
                payable_to_address: '',
                payable_to_phone: '',
                payable_to_email: '',
                credit_account: '',
            }));
            return;
        }

        const formattedCreditAccount = s.numero_compte_bancaire
            ? (s.nom_banque ? `${s.nom_banque} — ${s.numero_compte_bancaire}` : s.numero_compte_bancaire)
            : (s.compte_mobile_money ? `Mobile Money — ${s.compte_mobile_money}` : '');

        setForm((prev) => ({
            ...prev,
            supplier_id: s.id,
            staff_member_id: '',
            payable_to_name: s.raison_sociale,
            payable_to_matricule: '',
            payable_to_address: `${s.adresse_physique}${s.ville ? ` — ${s.ville}` : ''}`,
            payable_to_phone: s.telephone_principal,
            payable_to_email: s.email ?? '',
            credit_account: formattedCreditAccount,
        }));
    };

    const handleSelectStaff = (staffId: string) => {
        const st = staffMembers.find((item) => item.id === staffId);
        if (!st) {
            setForm((prev) => ({
                ...prev,
                staff_member_id: '',
                payable_to_name: '',
                payable_to_matricule: '',
                payable_to_address: '',
                payable_to_phone: '',
                payable_to_email: '',
                credit_account: '',
            }));
            return;
        }
        setForm((prev) => ({
            ...prev,
            staff_member_id: st.id,
            supplier_id: '',
            payable_to_name: st.full_name,
            payable_to_matricule: st.matricule,
            payable_to_address: st.address ?? '',
            payable_to_phone: st.phone ?? '',
            payable_to_email: st.email ?? '',
            credit_account: st.bank_account_number ?? '',
        }));
    };

    const handleSelectBankAccount = (bankId: string) => {
        const bank = bankAccounts.find((b) => b.id === bankId);
        if (!bank) {
            setForm((prev) => ({
                ...prev,
                bank_account_id: '',
                debited_account: '',
                debited_bank_name: '',
            }));
            return;
        }
        setForm((prev) => ({
            ...prev,
            bank_account_id: bank.id,
            debited_account: bank.account_number,
            debited_bank_name: bank.bank_name,
            caisse_label: bank.label,
        }));
    };

    const updateItemField = (index: number, field: keyof PrItem, value: any) => {
        setForm((prev) => {
            const nextItems = [...prev.items];
            (nextItems[index] as any)[field] = value;
            return { ...prev, items: nextItems };
        });
    };

    const computedTotal = useMemo(
        () => form.items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0),
        [form.items]
    );

    const submitPayload = (finalize: boolean) => {
        setSubmitting(true);
        const fd = new FormData();
        fd.append('finalize', finalize ? '1' : '0');
        fd.append('voucher_type', form.voucher_type);
        fd.append('caisse_label', form.caisse_label || '');
        fd.append('payee_type', form.payee_type);
        if (form.supplier_id) fd.append('supplier_id', form.supplier_id);
        if (form.staff_member_id) fd.append('staff_member_id', form.staff_member_id);
        fd.append('payable_to_name', form.payable_to_name || '');
        fd.append('payable_to_matricule', form.payable_to_matricule || '');
        fd.append('payable_to_address', form.payable_to_address || '');
        fd.append('payable_to_phone', form.payable_to_phone || '');
        fd.append('payable_to_email', form.payable_to_email || '');
        fd.append('invoice_number', form.invoice_number || '');
        if (form.invoice_date) fd.append('invoice_date', form.invoice_date);
        fd.append('request_date', form.request_date);
        if (form.bank_account_id) fd.append('bank_account_id', form.bank_account_id);
        fd.append('debited_account', form.debited_account || '');
        fd.append('debited_bank_name', form.debited_bank_name || '');
        fd.append('credit_account', form.credit_account || '');
        fd.append('issuance_note', form.issuance_note || '');

        form.items.forEach((item, idx) => {
            if (item.demande_id) fd.append(`items[${idx}][demande_id]`, item.demande_id);
            fd.append(`items[${idx}][description]`, item.description);
            fd.append(`items[${idx}][charge_name]`, item.charge_name || '');
            fd.append(`items[${idx}][donor_code]`, item.donor_code || '');
            fd.append(`items[${idx}][project_code]`, item.project_code || '');
            fd.append(`items[${idx}][logfram_code]`, item.logfram_code || '');
            fd.append(`items[${idx}][expenditure_type]`, item.expenditure_type || '');
            fd.append(`items[${idx}][amount]`, String(item.amount));
        });

        attachments.forEach((file, idx) => {
            fd.append(`attachments[${idx}]`, file);
        });

        router.post(route('payment-requests.store-or-update', requisition.id), fd, {
            forceFormData: true,
            onFinish: () => {
                setSubmitting(false);
                setConfirmFinalizeOpen(false);
            },
        });
    };

    return (
        <AppLayout>
            <Head title={`Payment Request — ${requisition.numero}`} />

            <div className="space-y-5">
                {/* En-tête épuré */}
                <header className="bg-white border border-slate-200 rounded-lg px-5 py-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <nav className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                            <Link href={route('dashboard')} className="hover:text-[#04326D] transition-colors">
                                {__('Tableau de bord')}
                            </Link>
                            <ChevronRight className="w-3 h-3" />
                            <Link href={route('payment-requests.index')} className="hover:text-[#04326D] transition-colors">
                                Payment Requests
                            </Link>
                            <ChevronRight className="w-3 h-3" />
                            <span className="text-slate-600">{requisition.nature}</span>
                        </nav>

                        <div className="flex flex-wrap items-center gap-2">
                            <FileCheck2 className="w-4 h-4 text-[#04326D]" />
                            <h1 className="text-base font-semibold text-slate-900">
                                {__('Établissement du Payment Request')}
                            </h1>
                            <span className="font-mono text-[11px] font-semibold bg-slate-900 text-amber-400 px-2 py-0.5 rounded">
                                {form.voucher_number}
                            </span>
                            <span className="font-mono text-[11px] font-medium bg-blue-50 text-[#04326D] border border-blue-200 px-2 py-0.5 rounded">
                                Réq. {requisition.numero}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                            <span>
                                {__('Projet')} : <strong className="font-medium text-slate-800">{requisition.projet}</strong>
                            </span>
                            <span>
                                Caisse source : <strong className="font-medium text-slate-800">{requisition.caisse}</strong>
                            </span>
                            <span>
                                Montant : <strong className="font-mono font-semibold text-[#04326D] tabular-nums">{requisition.montant_total.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {displayCurrency}</strong>
                            </span>
                            {draftDeadlineAt && (
                                <span className="text-amber-700 font-medium">
                                    Échéance brouillon : {draftDeadlineAt}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitPayload(false)}
                            className="inline-flex items-center gap-1.5 h-8 px-3 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 rounded-md text-xs font-medium transition-colors"
                        >
                            <Save className="w-3.5 h-3.5 text-slate-500" />
                            <span>{__('Garder le Brouillon')}</span>
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setConfirmFinalizeOpen(true)}
                            className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-medium shadow-sm transition-colors"
                        >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{__('Valider & Enregistrer Définitivement')}</span>
                        </button>
                    </div>
                </header>

                {Object.keys(errors).length > 0 && (
                    <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-lg text-xs space-y-1">
                        <div className="font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                            <span>Veuillez corriger les champs suivants :</span>
                        </div>
                        <ul className="list-disc pl-5 text-[11px] space-y-0.5">
                            {Object.values(errors).map((err, i) => <li key={i}>{err}</li>)}
                        </ul>
                    </div>
                )}

                {/* Formulaire principal : 2 cartes propres */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Colonne Gauche : Bénéficiaire (Payable To) */}
                    <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                                Bénéficiaire (Payable To)
                            </h2>
                            <div className="inline-flex rounded-md overflow-hidden border border-slate-300 bg-white text-[11px] font-medium">
                                <button
                                    type="button"
                                    onClick={() => handlePayeeTypeChange('supplier')}
                                    className={`px-2.5 py-1 flex items-center gap-1.5 transition-colors ${
                                        form.payee_type === 'supplier'
                                            ? 'bg-[#04326D] text-white'
                                            : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    <Building2 className="w-3 h-3" />
                                    <span>{__('Fournisseur')}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handlePayeeTypeChange('staff')}
                                    className={`px-2.5 py-1 flex items-center gap-1.5 border-l border-slate-300 transition-colors ${
                                        form.payee_type === 'staff'
                                            ? 'bg-[#04326D] text-white'
                                            : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    <UserCheck className="w-3 h-3" />
                                    <span>Avance / Staff</span>
                                </button>
                            </div>
                        </div>

                        <div className="p-4 space-y-4">
                            {/* Sélecteur fournisseur / staff */}
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                    <div className="sm:col-span-5 relative">
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            placeholder={form.payee_type === 'supplier' ? 'Filtrer fournisseur...' : 'Filtrer staff / matricule...'}
                                            value={payeeSearch}
                                            onChange={(e) => setPayeeSearch(e.target.value)}
                                            className="w-full h-8 pl-8 pr-6 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#04326D]"
                                        />
                                        {payeeSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setPayeeSearch('')}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>

                                    <div className="sm:col-span-7">
                                        {form.payee_type === 'supplier' ? (
                                            <select
                                                value={form.supplier_id}
                                                onChange={(e) => handleSelectSupplier(e.target.value)}
                                                className="w-full h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#04326D]"
                                            >
                                                <option value="">— Sélectionner un fournisseur ({filteredSuppliers.length} actif(s)) —</option>
                                                {filteredSuppliers.map((s) => (
                                                    <option key={s.id} value={s.id}>
                                                        {s.code_fournisseur} — {s.raison_sociale}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <select
                                                value={form.staff_member_id}
                                                onChange={(e) => handleSelectStaff(e.target.value)}
                                                className="w-full h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#04326D]"
                                            >
                                                <option value="">— Sélectionner un employé ({filteredStaff.length}) —</option>
                                                {filteredStaff.map((st) => (
                                                    <option key={st.id} value={st.id}>
                                                        {st.matricule} — {st.full_name}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>
                                </div>

                                {form.payee_type === 'supplier' && selectedSupplier && (
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1.5 border-t border-slate-200 text-[11px] text-slate-600">
                                        <span>Code : <strong className="font-mono text-slate-800">{selectedSupplier.code_fournisseur}</strong></span>
                                        <span>Devise : <strong className="text-slate-800">{selectedSupplier.devise_principale}</strong></span>
                                        <span>Banque : <strong className="text-slate-800">{selectedSupplier.nom_banque || '—'}</strong></span>
                                        <span>Compte : <strong className="font-mono text-[#04326D]">{selectedSupplier.numero_compte_bancaire || selectedSupplier.compte_mobile_money || 'Non renseigné'}</strong></span>
                                    </div>
                                )}

                                {form.payee_type === 'staff' && selectedStaff && (
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1.5 border-t border-slate-200 text-[11px] text-slate-600">
                                        <span>Matricule : <strong className="font-mono text-slate-800">{selectedStaff.matricule}</strong></span>
                                        <span>Poste : <strong className="text-slate-800">{selectedStaff.position || '—'}</strong></span>
                                        <span>Compte : <strong className="font-mono text-[#04326D]">{selectedStaff.bank_account_number || 'Non renseigné'}</strong></span>
                                    </div>
                                )}
                            </div>

                            {/* Coordonnées du bénéficiaire */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className={form.payee_type === 'staff' ? '' : 'sm:col-span-2'}>
                                    <label className={labelCls}>Nom / Raison sociale (Name) *</label>
                                    <input
                                        type="text"
                                        value={form.payable_to_name}
                                        onChange={(e) => setForm({ ...form, payable_to_name: e.target.value })}
                                        placeholder="Nom du fournisseur ou de l'employé"
                                        className={inputCls}
                                        required
                                    />
                                </div>

                                {form.payee_type === 'staff' && (
                                    <div>
                                        <label className={labelCls}>{__('Matricule')}</label>
                                        <input
                                            type="text"
                                            value={form.payable_to_matricule}
                                            onChange={(e) => setForm({ ...form, payable_to_matricule: e.target.value })}
                                            className={`${inputCls} font-mono`}
                                        />
                                    </div>
                                )}

                                <div className="sm:col-span-2">
                                    <label className={labelCls}>{__('Adresse')}</label>
                                    <input
                                        type="text"
                                        value={form.payable_to_address}
                                        onChange={(e) => setForm({ ...form, payable_to_address: e.target.value })}
                                        placeholder="Adresse complète"
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>{__('Téléphone')}</label>
                                    <input
                                        type="text"
                                        value={form.payable_to_phone}
                                        onChange={(e) => setForm({ ...form, payable_to_phone: e.target.value })}
                                        className={`${inputCls} font-mono`}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>{__('Email')}</label>
                                    <input
                                        type="email"
                                        value={form.payable_to_email}
                                        onChange={(e) => setForm({ ...form, payable_to_email: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Date de la facture</label>
                                    <input
                                        type="date"
                                        value={form.invoice_date}
                                        onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>

                                <div>
                                    <label className={labelCls}>Compte à créditer (Credit Acct.)</label>
                                    <input
                                        type="text"
                                        placeholder="N° compte bancaire ou Mobile Money"
                                        value={form.credit_account}
                                        onChange={(e) => setForm({ ...form, credit_account: e.target.value })}
                                        className={`${inputCls} font-mono text-[#04326D] font-medium`}
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Colonne Droite : Accounting Use Only & Banque */}
                    <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5 text-[#04326D]" />
                            <h2 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                                Comptabilité &amp; Banque (Accounting Use Only)
                            </h2>
                        </div>

                        <div className="p-4 space-y-3.5">
                            <div>
                                <label className={labelCls}>Type de Voucher *</label>
                                <select
                                    value={form.voucher_type}
                                    onChange={(e) => setForm({ ...form, voucher_type: e.target.value })}
                                    className={inputCls}
                                >
                                    {voucherTypes.map((vt) => (
                                        <option key={vt} value={vt}>{vt}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                                <label className="block text-[11px] font-medium text-slate-700">
                                    Compte bancaire à débiter ({displayCurrency}) *
                                </label>
                                <select
                                    value={form.bank_account_id}
                                    onChange={(e) => handleSelectBankAccount(e.target.value)}
                                    className="w-full h-8 px-2.5 text-xs font-medium text-[#04326D] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#04326D]"
                                >
                                    <option value="">— Choisir le compte bancaire —</option>
                                    {matchingBankAccounts.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.label} — {b.bank_name} ({b.account_number})
                                        </option>
                                    ))}
                                </select>
                                {form.debited_account && (
                                    <div className="text-[11px] bg-white px-2.5 py-1.5 rounded border border-slate-200 flex flex-col gap-0.5 text-slate-600">
                                        <span>{__('Banque')} : <strong className="text-slate-800">{form.debited_bank_name}</strong></span>
                                        <span>Debited Acct. : <strong className="font-mono text-[#04326D]">{form.debited_account}</strong></span>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>N° de facture</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: FAC-456"
                                        value={form.invoice_number}
                                        onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                                        className={`${inputCls} font-mono`}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Date du Payment Request *</label>
                                    <input
                                        type="date"
                                        value={form.request_date}
                                        onChange={(e) => setForm({ ...form, request_date: e.target.value })}
                                        className={inputCls}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Caisse / Libellé affiché</label>
                                    <input
                                        type="text"
                                        value={form.caisse_label}
                                        onChange={(e) => setForm({ ...form, caisse_label: e.target.value })}
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>{__('Devise')}</label>
                                    <input
                                        type="text"
                                        value={displayCurrency}
                                        disabled
                                        className="w-full h-8 px-2.5 text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md cursor-not-allowed"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>Note d’émission (Optionnel)</label>
                                <input
                                    type="text"
                                    placeholder="(si laissé vide, émis dans les 10 jours suivant réception)"
                                    value={form.issuance_note}
                                    onChange={(e) => setForm({ ...form, issuance_note: e.target.value })}
                                    className={inputCls}
                                />
                            </div>
                        </div>
                    </section>
                </div>

                {/* Lignes de Paiement */}
                <section className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                            Lignes de Paiement (Réquisition {requisition.numero})
                        </h2>
                        <span className="font-mono text-xs font-semibold text-[#04326D] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded tabular-nums">
                            Total : {computedTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {displayCurrency}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-100/80 text-slate-600 uppercase text-[10.5px] font-semibold tracking-wider border-b border-slate-200">
                                    <th className="py-2 px-3 min-w-[230px]">In Payment of *</th>
                                    <th className="py-2 px-2.5 w-28">Charge Name</th>
                                    <th className="py-2 px-2.5 w-24">Donor</th>
                                    <th className="py-2 px-2.5 w-24">Project</th>
                                    <th className="py-2 px-2.5 w-28">Logfram</th>
                                    <th className="py-2 px-2.5 w-44">Expenditure Type *</th>
                                    <th className="py-2 px-3 w-32 text-right">Amount ({displayCurrency})</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {form.items.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/60">
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.description}
                                                onChange={(e) => updateItemField(idx, 'description', e.target.value)}
                                                className={inputCls}
                                                required
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.charge_name}
                                                onChange={(e) => updateItemField(idx, 'charge_name', e.target.value)}
                                                className={`${inputCls} text-center`}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.donor_code}
                                                onChange={(e) => updateItemField(idx, 'donor_code', e.target.value)}
                                                className={`${inputCls} text-center font-mono`}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.project_code}
                                                onChange={(e) => updateItemField(idx, 'project_code', e.target.value)}
                                                className={`${inputCls} text-center`}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.logfram_code}
                                                onChange={(e) => updateItemField(idx, 'logfram_code', e.target.value)}
                                                className={`${inputCls} text-center font-mono font-medium text-[#04326D]`}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <select
                                                value={item.expenditure_type}
                                                onChange={(e) => updateItemField(idx, 'expenditure_type', e.target.value)}
                                                className={inputCls}
                                            >
                                                <option value="">— Choisir —</option>
                                                {expenditureTypes.map((et) => (
                                                    <option key={et} value={et}>{et}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="p-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                            {Number(item.amount).toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="bg-slate-50 border-t border-slate-200">
                                <tr>
                                    <td colSpan={6} className="px-3 py-2.5 text-right text-[11px] text-slate-600">
                                        <span className="font-semibold uppercase mr-1.5">Total :</span>
                                        <span className="italic">({numberToWordsFR(computedTotal, requisition.devise)})</span>
                                    </td>
                                    <td className="px-3 py-2.5 text-right font-mono text-sm font-semibold text-[#04326D] tabular-nums whitespace-nowrap">
                                        {computedTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} {displayCurrency}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </section>

                {/* Pièces justificatives & Signataires */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5 text-[#04326D]" />
                            <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                                Pièces justificatives
                            </h3>
                        </div>

                        <div className="p-4 space-y-3 text-xs">
                            {requisition.justificatifs.length > 0 && (
                                <div className="space-y-1.5">
                                    <span className="text-[10.5px] font-medium uppercase text-slate-500 block">
                                        Pièces de la réquisition
                                    </span>
                                    {requisition.justificatifs.map((j) => (
                                        <div key={j.id} className="flex items-center justify-between px-2.5 py-1.5 bg-slate-50 rounded-md border border-slate-200 text-[11px]">
                                            <span className="truncate text-slate-700">{j.name}</span>
                                            {j.url && (
                                                <a href={j.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#04326D] font-medium hover:underline ml-2 shrink-0">
                                                    <span>Voir</span>
                                                    <ExternalLink className="w-3 h-3" />
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {existingAttachments.length > 0 && (
                                <div className="space-y-1.5">
                                    <span className="text-[10.5px] font-medium uppercase text-slate-500 block">
                                        Pièces ajoutées au Payment Request
                                    </span>
                                    {existingAttachments.map((a) => (
                                        <div key={a.id} className="flex items-center justify-between px-2.5 py-1.5 bg-blue-50/70 rounded-md border border-blue-200 text-[11px]">
                                            <span className="truncate text-slate-800">{a.name}</span>
                                            <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#04326D] font-medium hover:underline ml-2 shrink-0">
                                                <span>Voir</span>
                                                <ExternalLink className="w-3 h-3" />
                                            </a>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div>
                                <label className={labelCls}>Joindre Facture Définitive / Bordereau (PDF, JPG, PNG)</label>
                                <label className="flex items-center justify-center gap-2 px-3 py-2.5 border border-dashed border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors text-slate-600 text-[11px]">
                                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                                    <span>
                                        {attachments.length > 0
                                            ? `${attachments.length} fichier(s) sélectionné(s)`
                                            : 'Cliquez pour sélectionner un ou plusieurs fichiers'}
                                    </span>
                                    <input
                                        type="file"
                                        multiple
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={(e) => setAttachments(Array.from(e.target.files ?? []))}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        </div>
                    </section>

                    <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                            <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
                                Signataires affichés sur le document officiel ({requisition.nature})
                            </h3>
                        </div>

                        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block">Préparé par</span>
                                <p className="text-xs font-semibold text-slate-900">{form.signatories.prepared_by_name}</p>
                                <p className="text-[11px] font-medium text-[#04326D]">{form.signatories.prepared_by_position}</p>
                            </div>
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block">Vérifié par</span>
                                <p className="text-xs font-semibold text-slate-900">{form.signatories.reviewed_by_name}</p>
                                <p className="text-[11px] font-medium text-[#04326D]">{form.signatories.reviewed_by_position}</p>
                            </div>
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-0.5">
                                <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block">Approuvé par</span>
                                <p className="text-xs font-semibold text-slate-900">{form.signatories.approved_by_name}</p>
                                <p className="text-[11px] font-medium text-[#04326D]">{form.signatories.approved_by_position}</p>
                            </div>
                        </div>
                    </section>
                </div>
            </div>

            {/* Modale confirmation verrouillage définitif */}
            {confirmFinalizeOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4">
                    <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                                <Lock className="w-4 h-4 text-emerald-600" />
                                <span>Confirmation d’enregistrement définitif</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setConfirmFinalizeOpen(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-slate-600 leading-relaxed">
                            Une fois validé définitivement, le Payment Request <strong className="font-mono text-slate-900">{form.voucher_number}</strong> sera <strong className="text-slate-900">verrouillé définitivement</strong>. Le montant engagé sera confirmé dans le budget et le document PDF sera prêt pour impression et signature physique.
                        </p>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setConfirmFinalizeOpen(false)}
                                className="h-8 px-3.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-md font-medium"
                            >
                                {__('Annuler')}
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => submitPayload(true)}
                                className="h-8 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-medium shadow-sm disabled:opacity-50"
                            >
                                {submitting ? 'Enregistrement...' : 'Confirmer et Verrouiller'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}