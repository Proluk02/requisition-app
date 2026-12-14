import { useState, useMemo } from 'react';
import { router, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    evaluateArticlesBudget,
    normalizeCurrency,
    type ExchangeRateInfo,
} from '@/lib/currency';
import { X, Save, AlertCircle, Paperclip, Search, Check, Lock, AlertTriangle, Coins } from 'lucide-react';

export interface LigneCorrection {
    id: string;
    activite: string;
    codeBudget: string;
    nature: string;
    quantiteOuDuree: number;
    unite: string;
    prixUnitaire: number;
}

export interface RequisitionCorrectionData {
    id: string;
    numero: string;
    project_id?: string;
    nature: 'Achat' | 'Service';
    devise: string;
    caisse: string;
    observation: string | null;
    motifRejet?: string | null;
    lignes: LigneCorrection[];
}

interface BudgetLineOption {
    id: string;
    project_id?: string;
    code: string;
    libelle: string;
    normalizedCode?: string;
    solde: number;
    devise: string;
}

interface Props {
    requisition: RequisitionCorrectionData;
    budgetLines?: BudgetLineOption[];
    onClose: () => void;
    onSuccess: () => void;
}

export default function RequisitionCorrectionForm({ requisition, budgetLines = [], onClose, onSuccess }: Props) {
    const { cashRegisters, caisses, activeExchangeRate } = usePage<
        PageProps & {
            cashRegisters?: { name: string; devise: string }[];
            caisses?: { name: string; devise: string }[];
            activeExchangeRate?: ExchangeRateInfo | null;
        }
    >().props;

    const availableCaisses = cashRegisters ?? caisses ?? [];
    const initialCaisseObj = availableCaisses.find((c) => c.name === requisition.caisse);
    const initialDevise = initialCaisseObj ? initialCaisseObj.devise : (requisition.devise || 'USD');

    const [data, setData] = useState({
        nature_requisition: requisition.nature,
        caisse_decaissement: requisition.caisse,
        devise: initialDevise,
        observation: requisition.observation || '',
        articles: requisition.lignes.map((l) => ({
            id: l.id,
            activite: l.activite,
            code_all_budget: l.codeBudget || '',
            nature: l.nature,
            quantiteOuDuree: l.quantiteOuDuree,
            unite: l.unite || '',
            prixUnitaire: l.prixUnitaire,
            justificatifs: [] as File[],
        })),
    });

    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [activeInputIndex, setActiveInputIndex] = useState<number | null>(null);

    const isService = data.nature_requisition === 'Service';
    const money = (amount: number, currency: string) =>
        `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;

    const handleCaisseChange = (caisseNom: string) => {
        const caisseObj = availableCaisses.find((c) => c.name === caisseNom);
        setData({
            ...data,
            caisse_decaissement: caisseNom,
            devise: caisseObj ? caisseObj.devise : data.devise,
        });
    };

    const updateArticle = (index: number, field: string, value: any) => {
        const newArticles = [...data.articles];
        (newArticles[index] as any)[field] = value;
        setData({ ...data, articles: newArticles });
    };

    const totalGeneral = useMemo(() => {
        return data.articles.reduce((acc, curr) => acc + curr.quantiteOuDuree * curr.prixUnitaire, 0);
    }, [data.articles]);

    // Évaluation convertie et cumulée par code budgétaire
    const budgetEval = useMemo(() => {
        return evaluateArticlesBudget(
            data.articles.map((a) => ({
                total: a.quantiteOuDuree * a.prixUnitaire,
                code: a.code_all_budget,
            })),
            data.devise,
            budgetLines,
            requisition.project_id,
            activeExchangeRate
        );
    }, [data.articles, data.devise, budgetLines, requisition.project_id, activeExchangeRate]);

    const hasDepassement = budgetEval.hasOverdraft;
    const hasRateError = Boolean(budgetEval.rateError);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});

        const missingCodes = data.articles.some((a) => !a.code_all_budget.trim());
        if (missingCodes) {
            setErrors({ general: "Toutes les lignes doivent impérativement avoir un code d'imputation budgétaire valide." });
            setProcessing(false);
            return;
        }

        if (budgetEval.rateError) {
            setErrors({ general: budgetEval.rateError });
            setProcessing(false);
            return;
        }

        if (hasDepassement) {
            setErrors({ general: 'Soumission bloquée : le montant converti dépasse le solde disponible sur au moins une ligne budgétaire.' });
            setProcessing(false);
            return;
        }

        router.post(
            route('requisitions.update', requisition.id),
            {
                _method: 'patch',
                nature_requisition: data.nature_requisition,
                caisse_decaissement: data.caisse_decaissement,
                devise: data.devise,
                observation: data.observation,
                articles: data.articles.map((art) => ({
                    id: art.id,
                    activite: art.activite,
                    code_all_budget: art.code_all_budget,
                    nature: art.nature,
                    quantiteOuDuree: art.quantiteOuDuree,
                    unite: art.unite,
                    prixUnitaire: art.prixUnitaire,
                    justificatifs: art.justificatifs.map((file) => ({
                        file,
                        description: file.name,
                    })),
                })),
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onSuccess(),
                onError: (errs) => {
                    const firstError = Object.values(errs)[0];
                    setErrors({ general: firstError || "Une erreur est survenue lors de l'enregistrement." });
                },
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-4 animate-fade-in">
            <div className="bg-white rounded-lg border-2 border-[#04326D] shadow-2xl max-w-6xl w-full p-4 sm:p-6 space-y-4 max-h-[95vh] flex flex-col overflow-y-auto">
                <header className="flex items-start justify-between border-b pb-3 shrink-0 gap-3">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] text-[#04326D] font-bold uppercase tracking-wider">
                                Formulaire de Correction
                            </span>
                            {activeExchangeRate && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                    <Coins className="w-3 h-3" />
                                    1 EUR = {activeExchangeRate.taux_eur_usd} USD · {activeExchangeRate.taux_eur_cdf.toLocaleString('fr-FR')} CDF
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-bold text-[#0B192C] mt-1">
                            Réquisition N° {requisition.numero} ({data.nature_requisition})
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">Vérifiez et corrigez les informations budgétaires ou les quantités.</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-red-600 font-bold" title="Fermer">
                        <X className="w-5 h-5" />
                    </button>
                </header>

                {budgetEval.rateError && (
                    <div className="p-3 bg-red-100 border border-red-400 rounded text-xs text-red-900 font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                        <span>{budgetEval.rateError}</span>
                    </div>
                )}

                {hasDepassement && (
                    <div className="p-3 bg-red-100 border border-red-400 rounded text-xs text-red-900 font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                        <span>Attention : Une ou plusieurs lignes dépassent le solde budgétaire disponible (après conversion).</span>
                    </div>
                )}

                {requisition.motifRejet && (
                    <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-900 shrink-0 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                        <div>
                            <strong className="block text-red-800 uppercase mb-1 font-bold">Motif du Rejet / Retour :</strong>
                            <p className="whitespace-pre-wrap font-medium">{requisition.motifRejet}</p>
                        </div>
                    </div>
                )}

                {errors.general && (
                    <div className="rounded bg-red-100 border border-red-200 p-2.5 text-xs text-red-800 font-bold text-center shrink-0">
                        {errors.general}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 p-3.5 rounded shrink-0">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Caisse *</label>
                            <select
                                value={data.caisse_decaissement}
                                onChange={(e) => handleCaisseChange(e.target.value)}
                                className="w-full border border-slate-300 rounded p-2 text-xs font-semibold bg-white"
                                required
                            >
                                {availableCaisses.map((c, i) => (
                                    <option key={i} value={c.name}>{c.name} ({c.devise})</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Nature *</label>
                            <select
                                value={data.nature_requisition}
                                onChange={(e) => setData({ ...data, nature_requisition: e.target.value as 'Achat' | 'Service' })}
                                className="w-full border border-slate-300 rounded p-2 text-xs font-semibold bg-white"
                                required
                            >
                                <option value="Achat">Achat</option>
                                <option value="Service">Service</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1 flex items-center justify-between">
                                <span>Devise *</span>
                                <span className="text-[9px] text-slate-400 font-normal flex items-center gap-0.5">
                                    <Lock className="w-2.5 h-2.5 text-emerald-600" /> Liée caisse
                                </span>
                            </label>
                            <input
                                type="text"
                                value={data.devise}
                                disabled
                                className="w-full border border-slate-300 bg-slate-100 rounded p-2 text-xs font-mono font-bold text-slate-700 cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Observation globale</label>
                            <input
                                type="text"
                                value={data.observation}
                                onChange={(e) => setData({ ...data, observation: e.target.value })}
                                placeholder="Optionnel..."
                                className="w-full border border-slate-300 rounded p-2 text-xs bg-white"
                            />
                        </div>
                    </div>

                    <div className="border border-slate-300 rounded overflow-x-auto shadow-sm">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#0B192C] text-white font-bold">
                                <tr>
                                    <th className="p-2.5 uppercase tracking-wider text-[10px] min-w-[180px]">Désignation *</th>
                                    <th className="p-2.5 min-w-[280px] uppercase tracking-wider text-[10px]">Code Budgétaire *</th>
                                    <th className="p-2.5 w-20 text-center uppercase tracking-wider text-[10px]">{isService ? 'Durée' : 'Qté'} *</th>
                                    <th className="p-2.5 w-24 uppercase tracking-wider text-[10px]">Unité</th>
                                    <th className="p-2.5 w-28 text-right uppercase tracking-wider text-[10px]">P.U ({data.devise}) *</th>
                                    <th className="p-2.5 w-32 text-right uppercase tracking-wider text-[10px]">Total ({data.devise})</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 text-slate-700 bg-white">
                                {data.articles.map((art, index) => {
                                    const currentCode = art.code_all_budget || '';
                                    const codeNorm = currentCode.trim().toLowerCase();
                                    const matchedLine = budgetLines.find(
                                        (l) =>
                                            (l.normalizedCode || l.code.trim().toLowerCase()) === codeNorm &&
                                            (!requisition.project_id || !l.project_id || l.project_id === requisition.project_id)
                                    ) || null;

                                    const totalLigne = Math.round(art.quantiteOuDuree * art.prixUnitaire * 100) / 100;
                                    const codeEval = codeNorm ? budgetEval.byCode[codeNorm] : undefined;
                                    const depassement = Boolean(codeEval?.isOverdraft);
                                    const isDiffCurrency = matchedLine && normalizeCurrency(data.devise) !== normalizeCurrency(matchedLine.devise);

                                    const filteredSuggestions = budgetLines.filter((b) => {
                                        if (requisition.project_id && b.project_id && b.project_id !== requisition.project_id) return false;
                                        const q = currentCode.trim().toLowerCase();
                                        if (!q) return false;
                                        return b.code.toLowerCase().includes(q) || b.libelle.toLowerCase().includes(q);
                                    });

                                    return (
                                        <tr key={art.id} className={depassement ? 'bg-red-50/80' : ''}>
                                            <td className="p-2.5 align-top">
                                                <textarea
                                                    value={art.activite}
                                                    onChange={(e) => updateArticle(index, 'activite', e.target.value)}
                                                    className="w-full border border-slate-300 rounded p-1.5 text-xs font-medium resize-none"
                                                    rows={2}
                                                    required
                                                />
                                                <label className="flex items-center gap-1.5 mt-2 text-[10px] font-bold text-slate-500 cursor-pointer hover:text-[#04326D]">
                                                    <Paperclip className="w-3.5 h-3.5" />
                                                    <span className={art.justificatifs.length > 0 ? 'text-[#04326D]' : ''}>
                                                        {art.justificatifs.length > 0 ? `${art.justificatifs.length} nouveau(x) fichier(s)` : 'Ajouter justificatifs (PDF/IMG)'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        multiple
                                                        accept=".pdf,.png,.jpg,.jpeg"
                                                        onChange={(e) => {
                                                            if (e.target.files) {
                                                                updateArticle(index, 'justificatifs', Array.from(e.target.files));
                                                            }
                                                        }}
                                                    />
                                                </label>
                                            </td>
                                            <td className="p-2.5 align-top relative">
                                                <div className="relative">
                                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        value={currentCode}
                                                        onFocus={() => setActiveInputIndex(index)}
                                                        onChange={(e) => {
                                                            updateArticle(index, 'code_all_budget', e.target.value);
                                                            setActiveInputIndex(index);
                                                        }}
                                                        placeholder="Chercher code ou libellé..."
                                                        className={`w-full pl-7 pr-2 border rounded p-1.5 text-xs font-mono font-bold focus:outline-none ${
                                                            matchedLine
                                                                ? depassement
                                                                    ? 'border-red-500 text-red-800 bg-red-50'
                                                                    : 'border-emerald-500 text-emerald-800 bg-emerald-50'
                                                                : 'border-slate-300'
                                                        }`}
                                                        required
                                                    />

                                                    {activeInputIndex === index && filteredSuggestions.length > 0 && (
                                                        <div className="absolute left-0 top-full mt-1 w-full min-w-[300px] bg-white border-2 border-[#04326D] rounded shadow-2xl z-[200] max-h-52 overflow-y-auto divide-y text-xs">
                                                            {filteredSuggestions.map((sug) => (
                                                                <button
                                                                    key={sug.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        updateArticle(index, 'code_all_budget', sug.code);
                                                                        setActiveInputIndex(null);
                                                                    }}
                                                                    className="w-full p-2.5 text-left hover:bg-blue-50 flex flex-col gap-1"
                                                                >
                                                                    <div className="flex justify-between items-center">
                                                                        <div className="flex items-center gap-1.5">
                                                                            <strong className="font-mono text-[#04326D]">{sug.code}</strong>
                                                                            {sug.code === currentCode && <Check className="w-3 h-3 text-[#04326D]" />}
                                                                        </div>
                                                                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                                                                            Solde: {money(sug.solde, sug.devise)}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[11px] text-slate-700 font-medium">{sug.libelle}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="text-[10px] mt-1.5 px-1 font-medium leading-tight space-y-0.5">
                                                        {matchedLine ? (
                                                            <>
                                                                <span className={depassement ? 'text-red-700 font-bold block' : 'text-emerald-700 font-bold block'}>
                                                                    {depassement
                                                                        ? `⚠️ Dépassement (${codeEval?.convertedTotal !== null ? money(codeEval!.convertedTotal, matchedLine.devise) : ''} > ${money(matchedLine.solde, matchedLine.devise)})`
                                                                        : `✓ ${matchedLine.libelle} (${money(matchedLine.solde, matchedLine.devise)} dispo)`}
                                                                </span>
                                                                {isDiffCurrency && codeEval?.convertedTotal !== null && (
                                                                    <span className="text-[#04326D] font-mono block">
                                                                        Cumul imputé : {money(codeEval!.convertedTotal, matchedLine.devise)}
                                                                    </span>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <span className="text-slate-400">Aucun code valide sélectionné</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-2.5 align-top">
                                                <input
                                                    type="number"
                                                    min="0.1"
                                                    step="any"
                                                    value={art.quantiteOuDuree}
                                                    onChange={(e) => updateArticle(index, 'quantiteOuDuree', parseFloat(e.target.value) || 0)}
                                                    className="w-full border border-slate-300 rounded p-1.5 text-xs text-center font-mono"
                                                    required
                                                />
                                            </td>
                                            <td className="p-2.5 align-top">
                                                <input
                                                    type="text"
                                                    value={art.unite}
                                                    onChange={(e) => updateArticle(index, 'unite', e.target.value)}
                                                    placeholder="Pcs, Jours"
                                                    className="w-full border border-slate-300 rounded p-1.5 text-xs"
                                                />
                                            </td>
                                            <td className="p-2.5 align-top">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    value={art.prixUnitaire}
                                                    onChange={(e) => updateArticle(index, 'prixUnitaire', parseFloat(e.target.value) || 0)}
                                                    className="w-full border border-slate-300 rounded p-1.5 text-xs text-right font-mono"
                                                    required
                                                />
                                            </td>
                                            <td className="p-2.5 align-top text-right font-mono font-bold text-[#0B192C] bg-slate-50 whitespace-nowrap">
                                                {money(totalLigne, data.devise)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot className="bg-slate-100 font-bold border-t border-slate-300">
                                <tr>
                                    <td colSpan={5} className="p-3 text-right uppercase text-[#0B192C] text-[11px] tracking-widest">Total Général :</td>
                                    <td className="p-3 text-right font-mono text-[#04326D] text-sm font-bold whitespace-nowrap">
                                        {money(totalGeneral, data.devise)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={processing}
                            className="px-4 py-2 border border-slate-300 rounded font-bold text-slate-600 text-xs hover:bg-slate-50"
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            disabled={processing || hasDepassement || hasRateError}
                            className={`inline-flex items-center gap-1.5 px-5 py-2 text-white rounded font-bold shadow text-xs transition ${
                                hasDepassement || hasRateError
                                    ? 'bg-slate-400 cursor-not-allowed opacity-60'
                                    : 'bg-[#04326D] hover:bg-[#06428f]'
                            }`}
                        >
                            <Save className="w-4 h-4" />
                            <span>
                                {hasRateError
                                    ? 'Taux de change requis'
                                    : hasDepassement
                                      ? 'Resoumission bloquée (Dépassement)'
                                      : processing
                                        ? 'Enregistrement...'
                                        : 'Valider & Resoumettre'}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}