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
    const { errors, flash } = usePage<PageProps & { errors: Record<string, string>; flash?: { success?: string; error?: string } }>().props;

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
            setForm((prev) => ({ ...prev, supplier_id: '' }));
            return;
        }
        setForm((prev) => ({
            ...prev,
            supplier_id: s.id,
            staff_member_id: '',
            payable_to_name: s.raison_sociale,
            payable_to_matricule: '',
            payable_to_address: `${s.adresse_physique}${s.ville ? ` — ${s.ville}` : ''}`,
            payable_to_phone: s.telephone_principal,
            payable_to_email: s.email ?? '',
            credit_account: s.numero_compte_bancaire || s.compte_mobile_money || '',
        }));
    };

    const handleSelectStaff = (staffId: string) => {
        const st = staffMembers.find((item) => item.id === staffId);
        if (!st) {
            setForm((prev) => ({ ...prev, staff_member_id: '' }));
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

            <div className="space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <Link href={route("dashboard")} className="hover:text-[#04326D]">{__('Tableau de bord')}{' '}</Link>
                            <ChevronRight className="w-3 h-3" />
                            <span className="text-[#04326D]">{__('Payment Request (')}{' '}{requisition.nature})</span>
                        </nav>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-xl font-bold text-[#0B192C] flex items-center gap-2">
                                <FileCheck2 className="w-5 h-5 text-[#04326D]" />
                                {__('Établissement du Payment Request')}{' '}</h1>
                            <span className="font-mono text-xs font-bold bg-[#0B192C] text-[#F58F20] px-2.5 py-0.5 rounded">
                                {form.voucher_number}
                            </span>
                            <span className="font-mono text-xs font-bold bg-blue-50 text-[#04326D] border border-blue-200 px-2.5 py-0.5 rounded">
                                {__('Réq.')}{' '}{requisition.numero}
                            </span>
                        </div>
                        {draftDeadlineAt && (
                            <p className="text-[11px] text-amber-800 font-semibold mt-1">
                                {__('Brouillon en cours — Délai limite de validation :')}{' '}<strong>{draftDeadlineAt}</strong>
                            </p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitPayload(false)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#04326D] text-[#04326D] bg-white hover:bg-blue-50 rounded text-xs font-bold transition"
                        >
                            <Save className="w-3.5 h-3.5" />
                            <span>{__('Garder le Brouillon')}{' '}</span>
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setConfirmFinalizeOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#10B981] hover:bg-[#059669] text-white rounded text-xs font-bold shadow transition"
                        >
                            <ShieldCheck className="w-4 h-4" />
                            <span>{__('Valider & Enregistrer Définitivement')}{' '}</span>
                        </button>
                    </div>
                </header>

                {Object.keys(errors).length > 0 && (
                    <div className="p-3.5 bg-red-50 border border-red-300 text-red-900 rounded text-xs space-y-1">
                        <strong className="flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {__('Veuillez corriger les champs suivants :')}{' '}</strong>
                        <ul className="list-disc pl-5">
                            {Object.values(errors).map((err, i) => <li key={i}>{err}</li>)}
                        </ul>
                    </div>
                )}

                {/* Paramètres Voucher & Banque */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                    {/* Colonne Gauche : Payable To */}
                    <div className="lg:col-span-7 bg-white border border-[#B2BED6] rounded p-5 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                            <h2 className="font-bold uppercase tracking-wider text-[#0B192C] text-xs">
                                {__('Payable To (Bénéficiaire / Avance)')}{' '}</h2>
                            <div className="flex rounded overflow-hidden border border-[#B2BED6] text-[11px] font-bold">
                                <button
                                    type="button"
                                    onClick={() => handlePayeeTypeChange("supplier")}
                                    className={`px-3 py-1 flex items-center gap-1.5 transition ${
                                        form.payee_type === 'supplier' ? "bg-[#04326D] text-white" : "bg-white text-gray-700 hover:bg-gray-50"
                                    }`}
                                >
                                    <Building2 className="w-3.5 h-3.5" />
                                    <span>{__('Fournisseur')}{' '}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handlePayeeTypeChange("staff")}
                                    className={`px-3 py-1 flex items-center gap-1.5 transition ${
                                        form.payee_type === 'staff' ? "bg-[#04326D] text-white" : "bg-white text-gray-700 hover:bg-gray-50"
                                    }`}
                                >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>{__('Avance / Staff')}{' '}</span>
                                </button>
                            </div>
                        </div>

                        {/* Sélecteur avec recherche instantanée côté frontend */}
                        <div className="p-3 bg-blue-50/50 border border-blue-200 rounded space-y-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder={form.payee_type === 'supplier' ? __('Filtrer les fournisseurs actifs (nom, code, tél)...') : __('Filtrer le staff (matricule BPxxx ou nom)...')}
                                    value={payeeSearch}
                                    onChange={(e) => setPayeeSearch(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 border border-[#B2BED6] rounded text-xs bg-white"
                                />
                            </div>

                            {form.payee_type === 'supplier' ? (
                                <select
                                    value={form.supplier_id}
                                    onChange={(e) => handleSelectSupplier(e.target.value)}
                                    className="w-full border border-[#04326D] rounded p-2 text-xs font-bold bg-white text-[#0B192C]"
                                >
                                    <option value="">{__('— Sélectionner un fournisseur (')}{' '}{filteredSuppliers.length} {__('actif(s)) —')}{' '}</option>
                                    {filteredSuppliers.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.code_fournisseur} — {s.raison_sociale} ({s.telephone_principal})
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <select
                                    value={form.staff_member_id}
                                    onChange={(e) => handleSelectStaff(e.target.value)}
                                    className="w-full border border-[#04326D] rounded p-2 text-xs font-bold bg-white text-[#0B192C]"
                                >
                                    <option value="">{__('— Sélectionner un employé / code staff (')}{' '}{filteredStaff.length}) —</option>
                                    {filteredStaff.map((st) => (
                                        <option key={st.id} value={st.id}>
                                            {st.matricule} — {st.full_name}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className={form.payee_type === 'staff' ? '' : "sm:col-span-2"}>
                                <label className="block font-bold text-gray-700 mb-1">{__('Name *')}{' '}</label>
                                <input
                                    type="text"
                                    value={form.payable_to_name}
                                    onChange={(e) => setForm({ ...form, payable_to_name: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-semibold bg-gray-50"
                                    required
                                />
                            </div>
                            {form.payee_type === "staff" && (
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">{__('Matricule')}{' '}</label>
                                    <input
                                        type="text"
                                        value={form.payable_to_matricule}
                                        onChange={(e) => setForm({ ...form, payable_to_matricule: e.target.value })}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono font-bold bg-gray-50"
                                    />
                                </div>
                            )}
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-gray-700 mb-1">{__('Adresse')}{' '}</label>
                                <input
                                    type="text"
                                    value={form.payable_to_address}
                                    onChange={(e) => setForm({ ...form, payable_to_address: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('T?l?phone')}{' '}</label>
                                <input
                                    type="text"
                                    value={form.payable_to_phone}
                                    onChange={(e) => setForm({ ...form, payable_to_phone: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('E-mail')}{' '}</label>
                                <input
                                    type="email"
                                    value={form.payable_to_email}
                                    onChange={(e) => setForm({ ...form, payable_to_email: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('Date de la facture')}{' '}</label>
                                <input
                                    type="date"
                                    value={form.invoice_date}
                                    onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('Credit Acct. (Compte bénéficiaire)')}{' '}</label>
                                <input
                                    type="text"
                                    value={form.credit_account}
                                    onChange={(e) => setForm({ ...form, credit_account: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Colonne Droite : Accounting Use Only & Banque */}
                    <div className="lg:col-span-5 bg-white border border-[#B2BED6] rounded p-5 shadow-sm space-y-4">
                        <h2 className="font-bold uppercase tracking-wider text-[#0B192C] text-xs border-b pb-3 flex items-center gap-1.5">
                            <Wallet className="w-4 h-4 text-[#04326D]" />
                            {__('Accounting Use Only & Banque à Débiter')}{' '}</h2>

                        <div className="space-y-3">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('Type de Voucher *')}{' '}</label>
                                <select
                                    value={form.voucher_type}
                                    onChange={(e) => setForm({ ...form, voucher_type: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2 bg-white font-semibold"
                                >
                                    {voucherTypes.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
                                </select>
                            </div>

                            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded space-y-2">
                                <label className="block font-bold text-[#0B192C]">
                                    {__('Sélectionner la Banque / Compte à Débiter (')}{' '}{displayCurrency}) *
                                </label>
                                <select
                                    value={form.bank_account_id}
                                    onChange={(e) => handleSelectBankAccount(e.target.value)}
                                    className="w-full border border-[#04326D] rounded p-2 bg-white font-bold text-[#04326D]"
                                >
                                    <option value="">{__('— Choisir le compte bancaire —')}{' '}</option>
                                    {matchingBankAccounts.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.label} — {b.bank_name} ({b.account_number})
                                        </option>
                                    ))}
                                </select>
                                {form.debited_account && (
                                    <div className="text-[11px] bg-white p-2 rounded border border-amber-200 space-y-0.5">
                                        <p><strong>{__('Banque :')}{' '}</strong> {form.debited_bank_name}</p>
                                        <p><strong>{__('Debited Acct. :')}{' '}</strong> <span className="font-mono font-bold text-[#04326D]">{form.debited_account}</span></p>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">{__('N? de facture')}{' '}</label>
                                    <input
                                        type="text"
                                        placeholder={__('N° Facture')}
                                        value={form.invoice_number}
                                        onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">{__('Date du Payment Request *')}{' '}</label>
                                    <input
                                        type="date"
                                        value={form.request_date}
                                        onChange={(e) => setForm({ ...form, request_date: e.target.value })}
                                        className="w-full border border-[#B2BED6] rounded p-2"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">{__('Caisse / Compte affiché')}{' '}</label>
                                    <input
                                        type="text"
                                        value={form.caisse_label}
                                        onChange={(e) => setForm({ ...form, caisse_label: e.target.value })}
                                        className="w-full border border-[#B2BED6] rounded p-2 font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">{__('Devise (Réquisition)')}{' '}</label>
                                    <input
                                        type="text"
                                        value={displayCurrency}
                                        disabled
                                        className="w-full border border-emerald-300 bg-emerald-50 rounded p-2 font-mono font-bold text-emerald-900"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1">{__('Note d\'émission (Optionnel)')}{' '}</label>
                                <input
                                    type="text"
                                    placeholder={__('(si laiss? vide, le document sera ?mis dans les 10 jours suivant sa r?ception)')}
                                    value={form.issuance_note}
                                    onChange={(e) => setForm({ ...form, issuance_note: e.target.value })}
                                    className="w-full border border-[#B2BED6] rounded p-2"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Lignes répercutées de la réquisition */}
                <div className="bg-white border border-[#B2BED6] rounded shadow-sm overflow-hidden">
                    <div className="p-4 bg-[#0B192C] text-white flex items-center justify-between">
                        <h2 className="text-xs font-bold uppercase tracking-wider">
                            {__('Lignes de Paiement (Répercutées depuis la Réquisition')}{' '}{requisition.numero})
                        </h2>
                        <span className="font-mono text-xs font-bold text-[#F58F20]">
                            {__('Total :')}{' '}{computedTotal.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} {displayCurrency}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-100 text-gray-700 uppercase text-[10px] font-bold border-b">
                                    <th className="p-2.5 min-w-[220px]">{__('In Payment of *')}{' '}</th>
                                    <th className="p-2.5 w-28">{__('Nom de la d?pense')}{' '}</th>
                                    <th className="p-2.5 w-28">{__('Bailleur')}{' '}</th>
                                    <th className="p-2.5 w-28">{__('Projet')}{' '}</th>
                                    <th className="p-2.5 w-28">{__('Logfram')}{' '}</th>
                                    <th className="p-2.5 w-44">{__('Expenditure Type *')}{' '}</th>
                                    <th className="p-2.5 w-32 text-right">{__('Amount (')}{' '}{displayCurrency})</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {form.items.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-[#F9F9FF]">
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.description}
                                                onChange={(e) => updateItemField(idx, 'description', e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-1.5 text-xs"
                                                required
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.charge_name}
                                                onChange={(e) => updateItemField(idx, "charge_name", e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-1.5 text-xs text-center"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.donor_code}
                                                onChange={(e) => updateItemField(idx, "donor_code", e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-1.5 text-xs text-center font-mono"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.project_code}
                                                onChange={(e) => updateItemField(idx, 'project_code', e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-1.5 text-xs text-center"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={item.logfram_code}
                                                onChange={(e) => updateItemField(idx, 'logfram_code', e.target.value)}
                                                className="w-full border border-[#B2BED6] rounded p-1.5 text-xs text-center font-mono font-bold text-[#04326D]"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <select
                                                value={item.expenditure_type}
                                                onChange={(e) => updateItemField(idx, "expenditure_type", e.target.value)}
                                                className="w-full border border-[#04326D] rounded p-1.5 text-xs bg-white font-semibold"
                                            >
                                                <option value="">{__('— Choisir —')}{' '}</option>
                                                {expenditureTypes.map((et) => (
                                                    <option key={et} value={et}>{et}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="p-2 text-right font-mono font-bold text-[#0B192C]">
                                            {Number(item.amount).toLocaleString(__('fr-FR'), { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="bg-gray-50 font-bold border-t">
                                <tr>
                                    <td colSpan={6} className="p-3 text-right uppercase text-[11px] text-gray-600">
                                        {__('Total (')}{' '}{numberToWordsFR(computedTotal, requisition.devise)}) :
                                    </td>
                                    <td className="p-3 text-right font-mono text-base text-[#04326D]">
                                        {computedTotal.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} {displayCurrency}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>

                {/* Pièces jointes & Aperçu des 3 signataires */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                    <div className="lg:col-span-5 bg-white border border-[#B2BED6] rounded p-4 shadow-sm space-y-3">
                        <h3 className="font-bold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                            <Paperclip className="w-4 h-4 text-[#04326D]" />
                            {__('Pi?ces justificatives')}{' '}</h3>

                        {requisition.justificatifs.length > 0 && (
                            <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase text-gray-500">{__('Pièces de la réquisition :')}{' '}</span>
                                {requisition.justificatifs.map((j) => (
                                    <div key={j.id} className="flex items-center justify-between p-1.5 bg-gray-50 rounded border text-[11px]">
                                        <span className="truncate">{j.name}</span>
                                        {j.url && <a href={j.url} target="_blank" rel="noreferrer" className="text-[#04326D] font-bold underline ml-2">{__('Voir')}{' '}</a>}
                                    </div>
                                ))}
                            </div>
                        )}

                        {existingAttachments.length > 0 && (
                            <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase text-gray-500">{__('Pièces ajoutées au PR :')}{' '}</span>
                                {existingAttachments.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between p-1.5 bg-blue-50 rounded border border-blue-200 text-[11px]">
                                        <span className="truncate">{a.name}</span>
                                        <a href={a.url} target="_blank" rel="noreferrer" className="text-[#04326D] font-bold underline ml-2">{__('Voir')}{' '}</a>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">{__('Joindre Facture Définitive / Bordereau (PDF/IMG)')}{' '}</label>
                            <input
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={(e) => setAttachments(Array.from(e.target.files ?? []))}
                                className="w-full border border-dashed border-[#B2BED6] rounded p-2 bg-gray-50"
                            />
                        </div>
                    </div>

                    <div className="lg:col-span-7 bg-white border border-[#B2BED6] rounded p-4 shadow-sm space-y-3">
                        <h3 className="font-bold uppercase tracking-wider text-[#0B192C]">
                            {__('Signataires affichés sur le document physique (')}{' '}{requisition.nature})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="p-3 bg-gray-50 border rounded">
                                <span className="text-[10px] uppercase font-bold text-gray-500">{__('Pr?par? par')}{' '}</span>
                                <p className="font-bold text-[#0B192C] mt-1">{form.signatories.prepared_by_name}</p>
                                <p className="text-[11px] text-[#04326D]">{form.signatories.prepared_by_position}</p>
                            </div>
                            <div className="p-3 bg-gray-50 border rounded">
                                <span className="text-[10px] uppercase font-bold text-gray-500">{__('V?rifi? par')}{' '}</span>
                                <p className="font-bold text-[#0B192C] mt-1">{form.signatories.reviewed_by_name}</p>
                                <p className="text-[11px] text-[#04326D]">{form.signatories.reviewed_by_position}</p>
                            </div>
                            <div className="p-3 bg-gray-50 border rounded">
                                <span className="text-[10px] uppercase font-bold text-gray-500">{__('Approuv? par')}{' '}</span>
                                <p className="font-bold text-[#0B192C] mt-1">{form.signatories.approved_by_name}</p>
                                <p className="text-[11px] text-[#04326D]">{form.signatories.approved_by_position}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modale confirmation verrouillage à vie */}
            {confirmFinalizeOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">
                    <div className="bg-white rounded border-2 border-[#04326D] shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
                        <div className="flex items-center justify-between border-b pb-3">
                            <h3 className="font-bold text-sm text-[#0B192C] flex items-center gap-2">
                                <Lock className="w-4 h-4 text-[#10B981]" />
                                {__('Confirmation d\'enregistrement définitif')}{' '}</h3>
                            <button type="button" onClick={() => setConfirmFinalizeOpen(false)}><X className="w-4 h-4 text-gray-400" /></button>
                        </div>
                        <p className="text-gray-700 leading-relaxed">
                            {__('Une fois validé définitivement, ce Payment Request (')}{' '}<strong>{form.voucher_number}</strong>{__(') sera')}{' '}<strong>{__('verrouillé pour toujours')}{' '}</strong> {__('(aucune modification possible), le montant engagé sera confirmé dans le budget, et vous pourrez le télécharger en PDF ou l\'imprimer pour signature physique.')}{' '}</p>
                        <div className="flex justify-end gap-2 pt-2 border-t">
                            <button type="button" onClick={() => setConfirmFinalizeOpen(false)} className="px-4 py-2 border rounded">{__('Annuler')}{' '}</button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => submitPayload(true)}
                                className="px-4 py-2 bg-[#10B981] hover:bg-[#059669] text-white rounded font-bold"
                            >
                                {submitting ? __('Enregistrement...') : __('Confirmer et Verrouiller')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}