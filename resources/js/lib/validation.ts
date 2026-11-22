export const PHONE_HINT = 'Format attendu : 0992028194 ou +243992028194 (9 à 15 chiffres).';

/**
 * Nettoie la saisie en direct pour n'autoriser que les chiffres, le '+' en début et les espaces.
 */
export function sanitizePhoneInput(value: string): string {
    const trimmed = value.replace(/[^\d+\s]/g, '');
    if (trimmed.includes('+')) {
        const hasLeadingPlus = trimmed.trimStart().startsWith('+');
        const digits = trimmed.replace(/\+/g, '');
        return (hasLeadingPlus ? '+' : '') + digits;
    }
    return trimmed;
}

/**
 * Valide un numéro RDC (08.../09... sur 10 chiffres) ou international (+243... 9 à 15 chiffres).
 */
export function isValidPhone(value: string, required = false): boolean {
    const clean = value.replace(/[\s.\-]/g, '').trim();
    if (!clean) {
        return !required;
    }
    return /^(\+?[1-9]\d{7,14}|0[1-9]\d{8})$/.test(clean);
}

export function isValidEmail(value: string, required = false): boolean {
    const clean = value.trim();
    if (!clean) {
        return !required;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}