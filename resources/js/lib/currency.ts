export interface ExchangeRateInfo {
    date_taux?: string | null;
    taux_eur_usd: number;
    taux_eur_cdf: number;
}

export interface BudgetLineLike {
    project_id?: string | null;
    code: string;
    normalizedCode?: string;
    libelle: string;
    solde: number;
    devise?: string | null;
}

export function normalizeCurrency(devise?: string | null): 'EUR' | 'USD' | 'FC' {
    const clean = (devise || 'EUR').trim().toUpperCase();
    if (clean === 'CDF' || clean === 'FC') return 'FC';
    if (clean === 'USD') return 'USD';
    return 'EUR';
}

export function formatMoney(amount: number, currency?: string | null): string {
    const label = normalizeCurrency(currency);
    return `${Number(amount || 0).toLocaleString('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} ${label}`;
}

export function convertToLineCurrency(
    amount: number,
    fromDevise: string,
    toDevise?: string | null,
    rate?: ExchangeRateInfo | null
): { converted: number | null; error: string | null } {
    const from = normalizeCurrency(fromDevise);
    const to = normalizeCurrency(toDevise || 'EUR');
    const safeAmount = Number(amount) || 0;

    if (from === to) {
        return { converted: Math.round(safeAmount * 100) / 100, error: null };
    }

    if (!rate) {
        return {
            converted: null,
            error: `Aucun taux de change n’est enregistré dans le système pour convertir ${from} → ${to}.`,
        };
    }

    const usdRate = Number(rate.taux_eur_usd);
    const cdfRate = Number(rate.taux_eur_cdf);

    if ((from === 'USD' || to === 'USD') && (!Number.isFinite(usdRate) || usdRate <= 0)) {
        return {
            converted: null,
            error: 'Taux de change EUR/USD invalide ou absent.',
        };
    }

    if ((from === 'FC' || to === 'FC') && (!Number.isFinite(cdfRate) || cdfRate <= 0)) {
        return {
            converted: null,
            error: 'Taux de change EUR/CDF invalide ou absent.',
        };
    }

    let eurPivot = safeAmount;
    if (from === 'USD') eurPivot = safeAmount / usdRate;
    else if (from === 'FC') eurPivot = safeAmount / cdfRate;

    let result = eurPivot;
    if (to === 'USD') result = eurPivot * usdRate;
    else if (to === 'FC') result = eurPivot * cdfRate;

    return {
        converted: Math.round(result * 100) / 100,
        error: null,
    };
}

export interface CodeBudgetEvaluation {
    code: string;
    lineDevise: string;
    rawTotal: number;
    convertedTotal: number | null;
    solde: number;
    remaining: number | null;
    isOverdraft: boolean;
    rateError: string | null;
}

/**
 * Évalue le cumul des montants par code budgétaire après conversion dans la devise de chaque ligne.
 */
export function evaluateArticlesBudget(
    articles: {
        total: number;
        code?: string;
        splits?: { code_allocation: string; montant: number }[] | null;
    }[],
    requisitionDevise: string,
    budgetLines: BudgetLineLike[],
    projectId?: string | null,
    rate?: ExchangeRateInfo | null
): {
    hasOverdraft: boolean;
    rateError: string | null;
    byCode: Record<string, CodeBudgetEvaluation>;
} {
    const rawTotalsByCode: Record<string, number> = {};

    for (const art of articles) {
        if (art.splits && art.splits.length > 0) {
            for (const sp of art.splits) {
                const norm = sp.code_allocation.trim().toLowerCase();
                if (!norm) continue;
                rawTotalsByCode[norm] = (rawTotalsByCode[norm] || 0) + (Number(sp.montant) || 0);
            }
        } else if (art.code?.trim()) {
            const norm = art.code.trim().toLowerCase();
            rawTotalsByCode[norm] = (rawTotalsByCode[norm] || 0) + (Number(art.total) || 0);
        }
    }

    const byCode: Record<string, CodeBudgetEvaluation> = {};
    let hasOverdraft = false;
    let firstRateError: string | null = null;

    for (const [norm, rawTotal] of Object.entries(rawTotalsByCode)) {
        const bLine = budgetLines.find(
            (l) =>
                (l.normalizedCode || l.code.trim().toLowerCase()) === norm &&
                (!projectId || !l.project_id || String(l.project_id) === String(projectId))
        );

        if (!bLine) continue;

        const lineDevise = bLine.devise || 'EUR';
        const { converted, error } = convertToLineCurrency(rawTotal, requisitionDevise, lineDevise, rate);

        if (error && !firstRateError) {
            firstRateError = error;
        }

        const solde = Math.round((Number(bLine.solde) || 0) * 100) / 100;
        const remaining = converted !== null ? Math.round((solde - converted) * 100) / 100 : null;
        const isOverdraft = converted !== null && converted > solde + 0.01;

        if (isOverdraft) {
            hasOverdraft = true;
        }

        byCode[norm] = {
            code: bLine.code,
            lineDevise: normalizeCurrency(lineDevise),
            rawTotal: Math.round(rawTotal * 100) / 100,
            convertedTotal: converted,
            solde,
            remaining,
            isOverdraft,
            rateError: error,
        };
    }

    return {
        hasOverdraft,
        rateError: firstRateError,
        byCode,
    };
}