import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { KeyRound, ShieldCheck, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface Props {
    hasPin: boolean;
    pinSetAt?: string;
    className?: string;
}

export default function UpdateSignaturePinForm({ hasPin, pinSetAt, className = '' }: Props) {
    const { __ } = useTranslation();
    const [showPwd, setShowPwd] = useState(false);

    const { data, setData, patch, errors, processing, recentlySuccessful, reset } = useForm({
        current_password: '',
        pin: '',
        pin_confirmation: '',
    });

    const updatePin = (e: React.FormEvent) => {
        e.preventDefault();
        patch(route('profile.pin.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    return (
        <section className={className}>
            <header className="border-b border-slate-100 pb-4 mb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#04326D]" />
                        <span>{__('Code PIN de Signature Électronique')}</span>
                    </h2>
                    {hasPin ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-200">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{__('PIN Actif')} ({pinSetAt})</span>
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full border border-amber-200">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>{__('Non configuré')}</span>
                        </span>
                    )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                    {__('Ce code PIN personnel (4 à 6 chiffres) servira à signer électroniquement vos réquisitions et visas en remplacement de votre mot de passe long.')}
                </p>
            </header>

            <form onSubmit={updatePin} className="space-y-4 max-w-xl text-xs">
                <div>
                    <InputLabel htmlFor="current_password_pin" value="Mot de passe actuel du compte *" />
                    <div className="relative mt-1">
                        <TextInput
                            id="current_password_pin"
                            type={showPwd ? 'text' : 'password'}
                            value={data.current_password}
                            onChange={(e) => setData('current_password', e.target.value)}
                            className="block w-full pr-9 border-slate-300 text-xs rounded-md"
                            placeholder="••••••••"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPwd(!showPwd)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            tabIndex={-1}
                        >
                            {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                    </div>
                    <InputError message={errors.current_password} className="mt-1" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <InputLabel htmlFor="pin" value="Nouveau Code PIN (4 à 6 chiffres) *" />
                        <TextInput
                            id="pin"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={data.pin}
                            onChange={(e) => setData('pin', e.target.value.replace(/\D/g, ''))}
                            className="mt-1 block w-full border-slate-300 text-xs rounded-md font-mono font-bold tracking-[0.4em] text-center"
                            placeholder="••••"
                            required
                        />
                        <InputError message={errors.pin} className="mt-1" />
                    </div>

                    <div>
                        <InputLabel htmlFor="pin_confirmation" value="Confirmer le Code PIN *" />
                        <TextInput
                            id="pin_confirmation"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={data.pin_confirmation}
                            onChange={(e) => setData('pin_confirmation', e.target.value.replace(/\D/g, ''))}
                            className="mt-1 block w-full border-slate-300 text-xs rounded-md font-mono font-bold tracking-[0.4em] text-center"
                            placeholder="••••"
                            required
                        />
                        <InputError message={errors.pin_confirmation} className="mt-1" />
                    </div>
                </div>

                <div className="flex items-center gap-4 pt-2">
                    <PrimaryButton
                        disabled={processing}
                        className="bg-[#04326D] hover:bg-[#06428f] text-xs font-semibold h-9 px-4 rounded-md shadow-sm"
                    >
                        {hasPin ? __('Modifier mon Code PIN') : __('Activer mon Code PIN')}
                    </PrimaryButton>

                    {recentlySuccessful && (
                        <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{__('Code PIN enregistré avec succès.')}</span>
                        </p>
                    )}
                </div>
            </form>
        </section>
    );
}