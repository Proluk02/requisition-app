import { PropsWithChildren } from 'react';
import { Link } from '@inertiajs/react';
import { useTranslation } from '@/lib/i18n';

export default function GuestLayout({ children }: PropsWithChildren) {
    const { __ } = useTranslation();

    return (
        <div className="flex min-h-screen bg-white antialiased dark:bg-sidebar">
            {/* ============================================================
                PANNEAU GAUCHE — VISUEL INSTITUTIONNEL
               ============================================================ */}
            <aside className="relative hidden lg:block lg:w-1/2">
                <img
                    src="/assets/images/login-bg.jpg"
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-sidebar/75 via-sidebar/60 to-sidebar/80" />

                {/* Logo + nom */}
                <Link
                    href="/"
                    className="absolute left-10 top-10 z-10 flex items-center gap-3"
                >
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white shadow-lg overflow-hidden">
                        <img
                            src="/assets/images/logo.png"
                            alt={__('Bon Pasteur Kolwezi')}
                            className="h-10 w-10 object-contain p-0.5"
                        />
                    </div>
                    <div className="flex flex-col leading-tight">
                        <span className="text-sm font-bold text-white">
                            {__('Bon Pasteur Kolwezi')}
                        </span>
                        <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#B2BED6]">
                            {__('Système de Gestion des Réquisitions')}
                        </span>
                    </div>
                </Link>

                {/* Mention bas */}
                <div className="absolute bottom-10 left-10 right-10 z-10">
                    <p className="text-[12.5px] font-medium text-white/70">
                        © {new Date().getFullYear()} {__('Bon Pasteur Kolwezi — Tous droits réservés.')}
                    </p>
                </div>
            </aside>

            {/* ============================================================
                PANNEAU DROIT — FORMULAIRE
               ============================================================ */}
            <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10 lg:w-1/2">
                <div className="w-full max-w-sm">
                    {/* Logo centré (identique à Login.tsx) */}
                    <div className="mb-6 flex flex-col items-center text-center">
                        <Link href="/">
                            <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-outline-soft bg-white shadow-sm dark:border-white/10 lg:hidden overflow-hidden">
                                <img
                                    src="/assets/images/logo.png"
                                    alt={__('Bon Pasteur Kolwezi')}
                                    className="h-10 w-10 object-contain p-0.5"
                                />
                            </div>
                            <div className="hidden h-16 w-16 items-center justify-center rounded-lg border border-outline-soft bg-white shadow-sm dark:border-white/10 lg:flex overflow-hidden">
                                <img
                                    src="/assets/images/logo.png"
                                    alt={__('Bon Pasteur Kolwezi')}
                                    className="h-12 w-12 object-contain p-0.5"
                                />
                            </div>
                        </Link>
                    </div>

                    {children}

                    <p className="mt-8 text-center text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {__("Accès réservé aux comptes autorisés par l'administration de Bon Pasteur Kolwezi.")}
                    </p>
                </div>
            </main>
        </div>
    );
}