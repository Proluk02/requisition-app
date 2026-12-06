import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Transition } from '@headlessui/react';
import { router, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler, useEffect, useRef, useState } from 'react';
import { KeyRound, CheckCircle2, Mail, RefreshCw, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function UpdatePasswordForm({ className = '' }: { className?: string }) {
    const { __ } = useTranslation();
    const user = usePage<PageProps>().props.auth.user;

    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const [sendingOtp, setSendingOtp] = useState(false);
    const [otpSentMessage, setOtpSentMessage] = useState<string | null>(null);
    const [otpSendError, setOtpSendError] = useState<string | null>(null);
    const [cooldown, setCooldown] = useState(0);

    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '',
        otp: '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [cooldown]);

    const handleSendOtp = () => {
        if (sendingOtp || cooldown > 0) return;
        setSendingOtp(true);
        setOtpSendError(null);
        setOtpSentMessage(null);

        router.post(
            route('password.otp'),
            {},
            {
                preserveScroll: true,
                onFinish: () => setSendingOtp(false),
                onSuccess: () => {
                    setCooldown(60);
                    setOtpSentMessage(`Code OTP envoyé à ${user.email} (valable 10 minutes).`);
                },
                onError: (errs) => {
                    setOtpSendError((errs as Record<string, string>).otp || "Impossible d'envoyer le code OTP.");
                },
            }
        );
    };

    const updatePassword: FormEventHandler = (e) => {
        e.preventDefault();

        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setOtpSentMessage(null);
            },
            onError: (errs) => {
                if (errs.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }

                if (errs.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <section className={className}>
            <header className="flex items-start gap-3 mb-5 border-b border-slate-100 pb-4">
                <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4 text-amber-700" />
                </div>
                <div>
                    <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                        {__('Mettre à jour le mot de passe')}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {__('Vérification obligatoire par code OTP envoyé sur votre adresse e-mail professionnelle.')}
                    </p>
                </div>
            </header>

            {/* Étape 1 : Demande d'OTP par e-mail */}
            <div className="mb-5 p-3.5 bg-slate-50 border border-slate-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs space-y-0.5">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#04326D]" />
                        <span>Validation par code OTP</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                        Le code à 6 chiffres sera envoyé à <strong className="text-slate-700">{user.email}</strong>.
                    </p>
                </div>

                <button
                    type="button"
                    disabled={sendingOtp || cooldown > 0}
                    onClick={handleSendOtp}
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-[#04326D] hover:bg-[#06428f] text-white rounded-md text-xs font-medium shadow-sm disabled:opacity-50 shrink-0 transition-colors"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${sendingOtp ? 'animate-spin' : ''}`} />
                    <span>
                        {sendingOtp
                            ? 'Envoi...'
                            : cooldown > 0
                              ? `Renvoyer (${cooldown}s)`
                              : 'Envoyer un code OTP'}
                    </span>
                </button>
            </div>

            {otpSentMessage && (
                <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{otpSentMessage}</span>
                </div>
            )}

            {otpSendError && (
                <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {otpSendError}
                </div>
            )}

            <form onSubmit={updatePassword} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <InputLabel htmlFor="current_password" value="Mot de passe actuel *" />
                        <div className="relative mt-1">
                            <TextInput
                                id="current_password"
                                ref={currentPasswordInput}
                                value={data.current_password}
                                onChange={(e) => setData('current_password', e.target.value)}
                                type={showCurrent ? 'text' : 'password'}
                                className="block w-full pr-9 text-xs border-slate-300 rounded-md"
                                autoComplete="current-password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowCurrent(!showCurrent)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                tabIndex={-1}
                            >
                                {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                        <InputError message={errors.current_password} className="mt-1.5" />
                    </div>

                    <div>
                        <InputLabel htmlFor="profile_otp" value="Code OTP reçu par e-mail (6 chiffres) *" />
                        <TextInput
                            id="profile_otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={data.otp}
                            onChange={(e) => setData('otp', e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="000000"
                            className="mt-1 block w-full text-center font-mono text-sm font-bold tracking-[0.4em] text-[#04326D] border-slate-300 rounded-md"
                            autoComplete="one-time-code"
                            required
                        />
                        <InputError message={errors.otp} className="mt-1.5" />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <InputLabel htmlFor="password" value="Nouveau mot de passe *" />
                        <div className="relative mt-1">
                            <TextInput
                                id="password"
                                ref={passwordInput}
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                type={showNew ? 'text' : 'password'}
                                className="block w-full pr-9 text-xs border-slate-300 rounded-md"
                                autoComplete="new-password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowNew(!showNew)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                tabIndex={-1}
                            >
                                {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Minimum 8 caractères (lettres et chiffres).
                        </p>
                        <InputError message={errors.password} className="mt-1" />
                    </div>

                    <div>
                        <InputLabel htmlFor="password_confirmation" value="Confirmer le mot de passe *" />
                        <div className="relative mt-1">
                            <TextInput
                                id="password_confirmation"
                                value={data.password_confirmation}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                type={showConfirm ? 'text' : 'password'}
                                className="block w-full pr-9 text-xs border-slate-300 rounded-md"
                                autoComplete="new-password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirm(!showConfirm)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                tabIndex={-1}
                            >
                                {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                        <InputError message={errors.password_confirmation} className="mt-1.5" />
                    </div>
                </div>

                <div className="flex items-center gap-4 pt-2">
                    <PrimaryButton
                        disabled={processing || data.otp.length !== 6}
                        className="bg-[#04326D] hover:bg-[#06428f] text-white text-xs font-semibold h-9 px-4 rounded-md shadow-sm transition-all disabled:opacity-50"
                    >
                        {processing ? __('Enregistrement…') : __('Enregistrer')}
                    </PrimaryButton>

                    <Transition
                        show={recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{__('Enregistré')}</span>
                        </p>
                    </Transition>
                </div>
            </form>
        </section>
    );
}