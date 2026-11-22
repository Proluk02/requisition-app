import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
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
            <Head title={__('Mot de passe oubli?')} />

            <div className="mb-4 text-sm text-gray-600 dark:text-gray-400">
                {__('Vous avez oubli? votre mot de passe ? Aucun probl?me. Indiquez-nous votre adresse e-mail et nous vous enverrons un lien de r?initialisation qui vous permettra d?en choisir un nouveau.')}{' '}</div>

            {status && (
                <div className="mb-4 text-sm font-medium text-green-600 dark:text-green-400">
                    {status}
                </div>
            )}

            <form onSubmit={submit}>
                <TextInput
                    id="email"
                    type="email"
                    name="email"
                    value={data.email}
                    className="mt-1 block w-full"
                    isFocused={true}
                    onChange={(e) => setData("email", e.target.value)}
                />

                <InputError message={errors.email} className="mt-2" />

                <div className="mt-4 flex items-center justify-end">
                    <PrimaryButton className="ms-4" disabled={processing}>
                        {__('Envoyer le lien de r?initialisation du mot de passe')}{' '}</PrimaryButton>
                </div>
            </form>
        </GuestLayout>
    );
}
