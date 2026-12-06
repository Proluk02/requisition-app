import InputError from '@/Components/InputError';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { FormEventHandler, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function ResetPassword({
    email = '',
    status,
}: {
    token?: string;
    email?: string;
    status?: string;
}) {
    const { __ } = useTranslation();
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(status ? 60 : 0);
    const [resending, setResending] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: email || '',
        otp: '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [resendCooldown]);

    const handleOtpChange = (value: string) => {
        const digitsOnly = value.replace(/\D/g, '').slice(0, 6);
        setData('otp', digitsOnly);
    };

    const handleResendOtp = () => {
        if (!data.email.trim() || resendCooldown > 0 || resending) return;
        setResending(true);
        router.post(
            route('password.email'),
            { email: data.email.trim() },
            {
                preserveScroll: true,
                onFinish: () => setResending(false),
                onSuccess: () => setResendCooldown(60),
            }
        );
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.store'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <GuestLayout>
            <Head title={__('Réinitialiser le mot de passe — Bon Pasteur Kolwezi')} />

            <div className="mb-7 text-center">
                <h1 className="text-[22px] font-extrabold tracking-tight text-on-surface dark:text-white sm:text-2xl">
                    {__('Nouveau mot de passe')}
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {__('Saisissez le code OTP à 6 chiffres reçu par e-mail et définissez votre nouveau mot de passe.')}
                </p>
            </div>

            {status && (
                <div className="mb-5 flex items-start gap-2 rounded-md border border-success/30 bg-success-soft px-3.5 py-2.5 text-[13px] font-medium text-success-dark dark:border-success/30 dark:bg-success/10 dark:text-success">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{status}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-4">
                {/* Email */}
                <div>
                    <label
                        htmlFor="email"
                        className="mb-1.5 block text-[13px] font-semibold text-on-surface dark:text-slate-200"
                    >
                        {__('Adresse e-mail')}
                    </label>
                    <input
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        autoComplete="username"
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder={__('exemple@bonpasteur-kolwezi.org')}
                        className="block w-full rounded-md border border-outline-variant bg-white px-3.5 py-2.5 text-sm text-on-surface placeholder-slate-400 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-tertiary dark:focus:ring-tertiary/25"
                        required
                    />
                    <InputError message={errors.email} className="mt-1.5 text-[12.5px]" />
                </div>

                {/* OTP */}
                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label
                            htmlFor="otp"
                            className="block text-[13px] font-semibold text-on-surface dark:text-slate-200"
                        >
                            {__('Code OTP (6 chiffres)')}
                        </label>
                        <button
                            type="button"
                            disabled={!data.email.trim() || resendCooldown > 0 || resending}
                            onClick={handleResendOtp}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-primary underline-offset-2 hover:underline disabled:text-slate-400 disabled:no-underline dark:text-[#FFB86B]"
                        >
                            <RefreshCw className={`h-3 w-3 ${resending ? 'animate-spin' : ''}`} />
                            <span>
                                {resendCooldown > 0
                                    ? `Renvoyer (${resendCooldown}s)`
                                    : 'Renvoyer un code'}
                            </span>
                        </button>
                    </div>

                    <input
                        id="otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        name="otp"
                        value={data.otp}
                        autoFocus
                        autoComplete="one-time-code"
                        onChange={(e) => handleOtpChange(e.target.value)}
                        placeholder="000000"
                        className="block w-full rounded-md border border-outline-variant bg-white px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-[0.45em] text-primary placeholder-slate-300 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-600 dark:focus:border-tertiary dark:focus:ring-tertiary/25"
                        required
                    />
                    <InputError message={errors.otp} className="mt-1.5 text-[12.5px]" />
                </div>

                {/* Nouveau mot de passe */}
                <div>
                    <label
                        htmlFor="password"
                        className="mb-1.5 block text-[13px] font-semibold text-on-surface dark:text-slate-200"
                    >
                        {__('Nouveau mot de passe')}
                    </label>
                    <div className="relative">
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={data.password}
                            autoComplete="new-password"
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            className="block w-full rounded-md border border-outline-variant bg-white px-3.5 py-2.5 pr-11 text-sm text-on-surface placeholder-slate-400 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-tertiary dark:focus:ring-tertiary/25"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? __('Masquer le mot de passe') : __('Afficher le mot de passe')}
                            tabIndex={-1}
                            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-slate-500 transition-colors hover:text-primary focus:outline-none dark:text-slate-400 dark:hover:text-tertiary"
                        >
                            {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.7} /> : <Eye className="h-5 w-5" strokeWidth={1.7} />}
                        </button>
                    </div>
                    <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                        Minimum 8 caractères incluant au moins une lettre et un chiffre.
                    </p>
                    <InputError message={errors.password} className="mt-1 text-[12.5px]" />
                </div>

                {/* Confirmation */}
                <div>
                    <label
                        htmlFor="password_confirmation"
                        className="mb-1.5 block text-[13px] font-semibold text-on-surface dark:text-slate-200"
                    >
                        {__('Confirmer le mot de passe')}
                    </label>
                    <div className="relative">
                        <input
                            id="password_confirmation"
                            type={showConfirm ? 'text' : 'password'}
                            name="password_confirmation"
                            value={data.password_confirmation}
                            autoComplete="new-password"
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            placeholder="••••••••"
                            className="block w-full rounded-md border border-outline-variant bg-white px-3.5 py-2.5 pr-11 text-sm text-on-surface placeholder-slate-400 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-tertiary dark:focus:ring-tertiary/25"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirm((v) => !v)}
                            aria-label={showConfirm ? __('Masquer le mot de passe') : __('Afficher le mot de passe')}
                            tabIndex={-1}
                            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-slate-500 transition-colors hover:text-primary focus:outline-none dark:text-slate-400 dark:hover:text-tertiary"
                        >
                            {showConfirm ? <EyeOff className="h-5 w-5" strokeWidth={1.7} /> : <Eye className="h-5 w-5" strokeWidth={1.7} />}
                        </button>
                    </div>
                    <InputError message={errors.password_confirmation} className="mt-1.5 text-[12.5px]" />
                </div>

                {/* Submit */}
                <button
                    type="submit"
                    disabled={processing || data.otp.length !== 6}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-light focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:text-sidebar dark:hover:bg-slate-100 dark:focus-visible:ring-white/40"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {__('Validation…')}
                        </>
                    ) : (
                        <>
                            {__('Valider et réinitialiser')}
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
            </form>

            <div className="mt-6 text-center">
                <Link
                    href={route('login')}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-primary dark:text-slate-400 dark:hover:text-white"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {__('Retour à la connexion')}
                </Link>
            </div>
        </GuestLayout>
    );
}