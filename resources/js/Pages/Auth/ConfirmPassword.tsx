import InputError from '@/Components/InputError';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function ConfirmPassword() {
    const { __ } = useTranslation();
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        password: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.confirm'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <GuestLayout>
            <Head title={__('Confirmer le mot de passe — Bon Pasteur Kolwezi')} />

            <div className="mb-7 text-center">
                <h1 className="text-[22px] font-extrabold tracking-tight text-on-surface dark:text-white sm:text-2xl">
                    {__('Confirmer le mot de passe')}
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {__('Cette zone de l’application est sécurisée. Veuillez confirmer votre mot de passe avant de continuer.')}
                </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label
                        htmlFor="password"
                        className="mb-1.5 block text-[13px] font-semibold text-on-surface dark:text-slate-200"
                    >
                        {__('Mot de passe')}
                    </label>
                    <div className="relative">
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={data.password}
                            autoFocus
                            autoComplete="current-password"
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
                    <InputError message={errors.password} className="mt-1.5 text-[12.5px]" />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-light focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:text-sidebar dark:hover:bg-slate-100 dark:focus-visible:ring-white/40"
                >
                    {processing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {__('Vérification…')}
                        </>
                    ) : (
                        <>
                            {__('Confirmer')}
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
            </form>
        </GuestLayout>
    );
}