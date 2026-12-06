import InputError from '@/Components/InputError';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function ForgotPassword({ status }: { status?: string }) {
    const { __ } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <GuestLayout>
            <Head title={__('Mot de passe oublié — Bon Pasteur Kolwezi')} />

            <div className="mb-7 text-center">
                <h1 className="text-[22px] font-extrabold tracking-tight text-on-surface dark:text-white sm:text-2xl">
                    {__('Mot de passe oublié ?')}
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {__('Indiquez votre adresse e-mail pour recevoir automatiquement un code OTP à 6 chiffres valable 10 minutes.')}
                </p>
            </div>

            {status && (
                <div className="mb-5 flex items-start gap-2 rounded-md border border-success/30 bg-success-soft px-3.5 py-2.5 text-[13px] font-medium text-success-dark dark:border-success/30 dark:bg-success/10 dark:text-success">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{status}</span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-4">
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
                        autoComplete="email"
                        autoFocus
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder={__('exemple@bonpasteur-kolwezi.org')}
                        className="block w-full rounded-md border border-outline-variant bg-white px-3.5 py-2.5 text-sm text-on-surface placeholder-slate-400 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-tertiary dark:focus:ring-tertiary/25"
                        required
                    />
                    <InputError message={errors.email} className="mt-1.5 text-[12.5px]" />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-light focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:text-sidebar dark:hover:bg-slate-100 dark:focus-visible:ring-white/40"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {__('Envoi du code…')}
                        </>
                    ) : (
                        <>
                            {__('Envoyer le code OTP')}
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
            </form>

            <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-outline-soft dark:border-white/10" />
                </div>
                <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-[0.1em]">
                    <span className="bg-white px-3 text-slate-500 dark:bg-sidebar dark:text-slate-400">
                        {__('ou')}
                    </span>
                </div>
            </div>

            <div className="space-y-2.5">
                <Link
                    href={route('password.reset')}
                    className="flex w-full items-center justify-center gap-2 rounded-md border border-outline-variant bg-white px-4 py-2.5 text-sm font-semibold text-on-surface shadow-sm transition-colors hover:bg-slate-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]"
                >
                    <KeyRound className="h-4 w-4 text-primary dark:text-tertiary" />
                    {__('J’ai déjà reçu un code OTP')}
                </Link>

                <Link
                    href={route('login')}
                    className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-medium text-slate-600 hover:text-primary dark:text-slate-400 dark:hover:text-white"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {__('Retour à la connexion')}
                </Link>
            </div>
        </GuestLayout>
    );
}