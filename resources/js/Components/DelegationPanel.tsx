import { useState } from 'react';
import { router } from '@inertiajs/react';
import { ShieldCheck, UserCheck, RotateCcw } from 'lucide-react';

export interface DelegateOption {
    id: string;
    name: string;
    email: string;
    role?: string;
    position_rank?: string;
}

export interface DelegationSourceItem {
    id: string;
    name: string;
    role?: string;
    delegated_at?: string | null;
    delegation_note?: string | null;
}

export interface DelegationInfoProp {
    is_titulaire: boolean;
    is_adjoint: boolean;
    can_act_currently: boolean;
    current_delegate?: DelegateOption | null;
    delegated_at?: string | null;
    delegation_note?: string | null;
    delegated_from: DelegationSourceItem[];
    available_delegates: DelegateOption[];
}

export default function DelegationPanel({ info }: { info?: DelegationInfoProp }) {
    const [selectedDelegateId, setSelectedDelegateId] = useState(
        info?.available_delegates?.[0]?.id ?? ''
    );
    const [note, setNote] = useState('');
    const [processing, setProcessing] = useState(false);

    if (!info) {
        return null;
    }

    const handleDelegate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDelegateId) return;
        setProcessing(true);
        router.post(
            route('delegation.delegate'),
            {
                delegate_user_id: selectedDelegateId,
                delegation_note: note.trim() || null,
            },
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
                onSuccess: () => setNote(''),
            }
        );
    };

    const handleRevoke = () => {
        setProcessing(true);
        router.post(
            route('delegation.revoke'),
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessing(false),
            }
        );
    };

    // Vue Adjoint
    if (info.is_adjoint) {
        return (
            <div className={`erp-card p-3.5 text-xs flex items-center justify-between gap-3 ${
                info.delegated_from.length > 0
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
                <div className="flex items-center gap-2.5">
                    <UserCheck className={`w-4 h-4 shrink-0 ${info.delegated_from.length > 0 ? 'text-emerald-700' : 'text-slate-400'}`} />
                    {info.delegated_from.length > 0 ? (
                        <div>
                            <p className="font-semibold">
                                Délégation de signature active (Adjoint intérimaire)
                            </p>
                            <p className="text-[11px] mt-0.5">
                                Vous validez actuellement les dossiers par délégation de{' '}
                                <strong>{info.delegated_from.map((d) => d.name).join(', ')}</strong>
                                {info.delegated_from[0]?.delegation_note ? ` — ${info.delegated_from[0].delegation_note}` : ''}.
                            </p>
                        </div>
                    ) : (
                        <div>
                            <p className="font-semibold text-slate-700">Poste Adjoint — En veille</p>
                            <p className="text-[11px] text-slate-500">
                                Toutes les validations passent actuellement par le Titulaire. Vous recevrez les dossiers dès qu&apos;il vous activera une délégation.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Vue Titulaire
    return (
        <div className="erp-card p-3.5 text-xs space-y-2.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <ShieldCheck className={`w-4 h-4 shrink-0 ${info.current_delegate ? 'text-amber-600' : 'text-primary'}`} />
                    <div>
                        <p className="font-semibold text-slate-900">
                            Délégation de signature ({info.current_delegate ? 'Déléguée' : 'Titulaire actif'})
                        </p>
                        {info.current_delegate ? (
                            <p className="text-[11px] text-amber-800">
                                Vos réquisitions sont redirigées vers <strong>{info.current_delegate.name}</strong> depuis le {info.delegated_at}
                                {info.delegation_note ? ` (${info.delegation_note})` : ''}.
                            </p>
                        ) : (
                            <p className="text-[11px] text-slate-500">
                                En cas d&apos;absence, déléguez votre signature à votre adjoint pour que toutes les validations passent sur son tableau de bord.
                            </p>
                        )}
                    </div>
                </div>

                {info.current_delegate ? (
                    <button
                        type="button"
                        disabled={processing}
                        onClick={handleRevoke}
                        className="erp-btn-secondary border-amber-300 text-amber-900 hover:bg-amber-50 shrink-0"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{processing ? 'Reprise...' : 'Reprendre la signature'}</span>
                    </button>
                ) : info.available_delegates.length > 0 ? (
                    <form onSubmit={handleDelegate} className="flex flex-wrap items-center gap-2">
                        <select
                            value={selectedDelegateId}
                            onChange={(e) => setSelectedDelegateId(e.target.value)}
                            className="erp-input w-auto min-w-[200px] font-medium"
                            required
                        >
                            {info.available_delegates.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name} ({d.position_rank === 'adjoint' ? 'Adjoint' : 'Intérim'})
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            placeholder="Motif / Période (optionnel)"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="erp-input w-48"
                        />
                        <button type="submit" disabled={processing} className="erp-btn-primary">
                            {processing ? 'Activation...' : 'Déléguer'}
                        </button>
                    </form>
                ) : (
                    <span className="text-[11px] text-slate-400">
                        Aucun adjoint enregistré pour ce poste.
                    </span>
                )}
            </div>
        </div>
    );
}