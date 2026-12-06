import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { ArrowRight, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function VerifyEmail({ status }: { status?: string }) {
    const { __ } = useTranslation();
    const { post, processing } = useForm({});

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <GuestLayout>
            <Head title={__('Vérification e-mail — Bon Pasteur Kolwezi')} />

            <div className="mb-7 text-center">
                <h1 className="text-[22px] font-extrabold tracking-tight text-on-surface dark:text-white sm:text-2xl">
                    {__('Vérifiez votre e-mail')}
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {__('Avant de commencer, veuillez vérifier votre adresse e-mail en cliquant sur le lien que nous venons de vous envoyer.')}
                </p>
            </div>

            {status === 'verification-link-sent' && (
                <div className="mb-5 flex items-start gap-2 rounded-md border border-success/30 bg-success-soft px-3.5 py-2.5 text-[13px] font-medium text-success-dark dark:border-success/30 dark:bg-success/10 dark:text-success">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                        {__('Un nouveau lien de vérification vient d’être envoyé à votre adresse e-mail.')}
                    </span>
                </div>
            )}

            <form onSubmit={submit} className="space-y-3">
                <button
                    type="submit"
                    disabled={processing}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-light focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:text-sidebar dark:hover:bg-slate-100 dark:focus-visible:ring-white/40"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {__('Envoi en cours…')}
                        </>
                    ) : (
                        <>
                            {__('Renvoyer l’e-mail de vérification')}
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>

                <Link
                    href={route('logout')}
                    method="post"
                    as="button"
                    className="flex w-full items-center justify-center gap-2 rounded-md border border-outline-variant bg-white px-4 py-2.5 text-sm font-semibold text-on-surface shadow-sm transition-colors hover:bg-slate-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]"
                >
                    <LogOut className="h-4 w-4" />
                    {__('Se déconnecter')}
                </Link>
            </form>
        </GuestLayout>
    );
}