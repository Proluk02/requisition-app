import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { PageProps } from '@/types';
import { Transition } from '@headlessui/react';
import { Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { User, CheckCircle2, AlertCircle } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function UpdateProfileInformation({
    mustVerifyEmail,
    status,
    className = '',
}: {
    mustVerifyEmail: boolean;
    status?: string;
    className?: string;
}) {
    const { __ } = useTranslation();
    const user = usePage<PageProps>().props.auth.user;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: user.name,
        email: user.email,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        patch(route('profile.update'));
    };

    return (
        <section className={className}>
            <header className="flex items-start gap-3 mb-5 border-b border-slate-100 pb-4">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-[#04326D]" />
                </div>
                <div>
                    <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                        {__('Informations personnelles')}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {__('Mettez à jour les informations de votre compte et votre adresse email.')}
                    </p>
                </div>
            </header>

            <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <InputLabel htmlFor="name" value="Nom complet" />
                        <TextInput
                            id="name"
                            className="mt-1 block w-full border-slate-300 text-xs rounded-md"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            required
                            isFocused
                            autoComplete="name"
                        />
                        <InputError className="mt-1.5" message={errors.name} />
                    </div>

                    <div>
                        <InputLabel htmlFor="email" value="Adresse email" />
                        <TextInput
                            id="email"
                            type="email"
                            className="mt-1 block w-full border-slate-300 text-xs rounded-md"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            required
                            autoComplete="username"
                        />
                        <InputError className="mt-1.5" message={errors.email} />
                    </div>
                </div>

                {mustVerifyEmail && user.email_verified_at === null && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs">
                        <p className="flex items-start gap-2 text-slate-800">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                                {__("Votre adresse email n'est pas encore vérifiée.")}{' '}
                                <Link
                                    href={route('verification.send')}
                                    method="post"
                                    as="button"
                                    className="text-[#04326D] font-semibold underline hover:no-underline"
                                >
                                    {__("Cliquez ici pour renvoyer l'email de vérification.")}
                                </Link>
                            </span>
                        </p>

                        {status === 'verification-link-sent' && (
                            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{__('Un nouveau lien de vérification a été envoyé à votre adresse email.')}</span>
                            </div>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-4 pt-2">
                    <PrimaryButton
                        disabled={processing}
                        className="bg-[#04326D] hover:bg-[#06428f] text-white text-xs font-semibold h-9 px-4 rounded-md shadow-sm transition-all disabled:opacity-60"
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