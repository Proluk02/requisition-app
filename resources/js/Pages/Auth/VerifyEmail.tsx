import PrimaryButton from '@/Components/PrimaryButton';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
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
            <Head title={__('V?rification de l?adresse e-mail')} />

            <div className="mb-4 text-sm text-gray-600 dark:text-gray-400">
                {__('Merci de vous ?tre inscrit ! Avant de commencer, veuillez v?rifier votre adresse e-mail en cliquant sur le lien que nous venons de vous envoyer. Si vous ne l?avez pas re?u, nous vous en enverrons un autre avec plaisir.')}{' '}</div>

            {status === "verification-link-sent" && (
                <div className="mb-4 text-sm font-medium text-green-600 dark:text-green-400">
                    {__('Un nouveau lien de v?rification a ?t? envoy? ? l?adresse e-mail fournie lors de votre inscription.')}{' '}</div>
            )}

            <form onSubmit={submit}>
                <div className="mt-4 flex items-center justify-between">
                    <PrimaryButton disabled={processing}>
                        {__('Renvoyer l?e-mail de v?rification')}{' '}</PrimaryButton>

                    <Link
                        href={route("logout")}
                        method="post"
                        as="button"
                        className="rounded-md text-sm text-gray-600 underline hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:text-gray-400 dark:hover:text-gray-100 dark:focus:ring-offset-gray-800"
                    >
                        {__('D?connexion')}{' '}</Link>
                </div>
            </form>
        </GuestLayout>
    );
}
