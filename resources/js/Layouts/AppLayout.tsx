import { PropsWithChildren, useState, useRef, useEffect, useMemo, ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { PageProps, User } from '@/types';
import { useTranslation } from '@/lib/i18n';
import {
    LayoutDashboard,
    FileCheck2,
    FileSpreadsheet,
    FolderKanban,
    Building2,
    AlertOctagon,
    FileText,
    CheckSquare,
    ShieldCheck,
    Wallet,
    Users,
    LogOut,
    HelpCircle,
    Bell,
    ChevronDown,
    Menu,
    X,
    Plus,
    PieChart,
    MapPin,
    BarChart3,
    Search,
    Check,
    CheckCheck,
    AlertTriangle,
    AlertCircle,
    CheckCircle2,
    Coins,
    UserCheck,
    ShoppingCart,
    UserCog,
} from 'lucide-react';

interface NotificationItem {
    id: string;
    titre: string;
    message: string;
    date: string;
    lu: boolean;
    urgent?: boolean;
}

interface DelegationUser {
    id: string;
    name: string;
    email?: string;
    role?: string;
    position_rank?: string;
    delegated_at?: string;
    delegation_note?: string | null;
}

interface DelegationInfo {
    is_titulaire: boolean;
    is_adjoint: boolean;
    can_act_currently: boolean;
    current_delegate: DelegationUser | null;
    delegated_at?: string | null;
    delegation_note?: string | null;
    delegated_from: DelegationUser[];
    available_delegates: DelegationUser[];
}

interface AppLayoutProps extends PropsWithChildren {
    header?: ReactNode;
}

export default function AppLayout({ header, children }: AppLayoutProps) {
    const { auth, notifications: sharedNotifications, flash, delegationInfo } = usePage<
        PageProps & {
            notifications?: NotificationItem[];
            flash?: { success?: string; error?: string };
            delegationInfo?: DelegationInfo | null;
        }
    >().props;
    const { __, locale, switchLocale } = useTranslation();

    const user = auth.user as User & {
        roles?: { name: string }[];
        permissions?: string[];
        project?: { name: string; full_name?: string };
        site?: { name: string };
        is_director_interim?: boolean;
    };

    const hasRole = (roleName: string): boolean => {
        if (!user) return false;
        if (user.role === roleName) return true;
        if (user.roles && user.roles.some((r) => r.name === roleName)) return true;
        return false;
    };

    const isStaff = hasRole('beneficiary') || hasRole('coordinator') || hasRole('dso');
    const isMP = hasRole('project_manager');
    const isFinance = hasRole('finance');
    const isAdminManager = hasRole('admin_manager');
    const isDirector = hasRole('director');
    const isPurchaser = hasRole('purchaser');
    const isAdmin = hasRole('admin');

    const isDirectorInterim = isAdminManager && Boolean(user.is_director_interim);
    const canAccessDirector = isDirector || isDirectorInterim;
    const isDualPamManager = isAdminManager && Boolean(user.project?.name);

    const projetAffecte =
        user.project?.name || (user.site ? `${__('Site')} ${user.site.name}` : '');

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showHelpModal, setShowHelpModal] = useState(false);
    const [showDelegationModal, setShowDelegationModal] = useState(false);
    const [selectedDelegateId, setSelectedDelegateId] = useState('');
    const [delegationNote, setDelegationNote] = useState('');
    const [delegationSaving, setDelegationSaving] = useState(false);
    const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);

    const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
        (sharedNotifications ?? []).filter((n) => !n.lu)
    );
    const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);
    const [flashToast, setFlashToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [notifSearch, setNotifSearch] = useState('');
    const [notifTab, setNotifTab] = useState<'all' | 'urgent'>('all');

    const notifRef = useRef<HTMLDivElement>(null);
    const profileRef = useRef<HTMLDivElement>(null);
    const seenIdsRef = useRef<Set<string>>(new Set((sharedNotifications ?? []).map((n) => n.id)));
    const isInitializedRef = useRef(false);
    const lastFlashRef = useRef<string | null>(null);

    useEffect(() => {
        const unread = (sharedNotifications ?? []).filter((n) => !n.lu);
        const newNotification = isInitializedRef.current
            ? unread.find((n) => !seenIdsRef.current.has(n.id))
            : null;
        if (newNotification) setLiveToast(newNotification);
        setNotifications(unread);
        unread.forEach((n) => seenIdsRef.current.add(n.id));
        isInitializedRef.current = true;
    }, [sharedNotifications]);

    useEffect(() => {
        const message = flash?.success || flash?.error;
        if (!message) {
            lastFlashRef.current = null;
            return;
        }

        const type = flash?.success ? 'success' : 'error';
        const key = `${type}:${message}`;
        if (lastFlashRef.current === key) return;

        lastFlashRef.current = key;
        setFlashToast({ type, message });
    }, [flash?.success, flash?.error]);

    useEffect(() => {
        if (!flashToast) return;
        const timer = window.setTimeout(() => setFlashToast(null), 5000);
        return () => window.clearTimeout(timer);
    }, [flashToast]);

    // Poll unread notifications without reloading the current page.
    useEffect(() => {
        let active = true;
        let isFetching = false;

        const fetchUnread = async () => {
            if (
                isFetching
                || (typeof document !== 'undefined' && document.visibilityState !== 'visible')
            ) {
                return;
            }

            isFetching = true;
            try {
                const res = await fetch(route('notifications.unread'), {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                });
                if (!res.ok) throw new Error(`Notification polling failed (${res.status})`);
                if (!active) return;

                const data = await res.json();
                const incoming: NotificationItem[] = Array.isArray(data.notifications) ? data.notifications : [];

                if (isInitializedRef.current) {
                    const brandNew = incoming.find((item) => !seenIdsRef.current.has(item.id));
                    if (brandNew) {
                        setLiveToast(brandNew);
                    }
                }

                incoming.forEach((item) => seenIdsRef.current.add(item.id));
                isInitializedRef.current = true;
                setNotifications(incoming);
            } catch (error) {
                if (active) console.error('Unable to refresh notifications.', error);
            } finally {
                isFetching = false;
            }
        };

        void fetchUnread();
        const intervalId = window.setInterval(() => void fetchUnread(), 5000);

        const handleFocusOrVisibility = () => {
            if (document.visibilityState === 'visible') {
                void fetchUnread();
            }
        };

        document.addEventListener('visibilitychange', handleFocusOrVisibility);
        window.addEventListener('focus', handleFocusOrVisibility);

        return () => {
            active = false;
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleFocusOrVisibility);
            window.removeEventListener('focus', handleFocusOrVisibility);
        };
    }, []);

    useEffect(() => {
        if (!liveToast) return;
        const timer = window.setTimeout(() => setLiveToast(null), 6000);
        return () => window.clearTimeout(timer);
    }, [liveToast]);

    const silentSync = (url: string) => {
        if (typeof window !== 'undefined' && (window as any).axios) {
            (window as any).axios.post(url).catch(() => {});
            return;
        }

        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(token ? { 'X-CSRF-TOKEN': token } : {}),
            },
        }).catch(() => {});
    };

    const handleMarkAllAsRead = () => {
        setNotifications([]);
        silentSync(route('notifications.mark-all-read'));
    };

    const handleMarkSingleAsRead = (id: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        silentSync(`/notifications/${id}/mark-read`);
    };

    const handleViewNotification = (notif: NotificationItem) => {
        setSelectedNotif(notif);
        setLiveToast(null);
        handleMarkSingleAsRead(notif.id);
    };

    const handleDelegateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDelegateId) return;
        setDelegationSaving(true);
        router.post(
            route('delegation.delegate'),
            { delegate_id: selectedDelegateId, note: delegationNote.trim() || null },
            {
                preserveScroll: true,
                onFinish: () => setDelegationSaving(false),
                onSuccess: () => {
                    setShowDelegationModal(false);
                    setSelectedDelegateId('');
                    setDelegationNote('');
                },
            }
        );
    };

    const handleRevokeDelegation = () => {
        setDelegationSaving(true);
        router.post(
            route('delegation.revoke'),
            {},
            {
                preserveScroll: true,
                onFinish: () => setDelegationSaving(false),
                onSuccess: () => setShowDelegationModal(false),
            }
        );
    };

    const getIsUrgent = (n: NotificationItem) => Boolean(n.urgent || (n as any).is_urgent || (n as any).isUrgent);

    const filteredNotifications = useMemo(() => {
        const result = notifications.filter((n) => {
            const isUrg = getIsUrgent(n);
            if (notifTab === 'urgent' && !isUrg) return false;
            if (notifSearch.trim()) {
                const q = notifSearch.toLowerCase().trim();
                const matchTitre = n.titre.toLowerCase().includes(q);
                const matchMsg = n.message.toLowerCase().includes(q);
                if (!matchTitre && !matchMsg) return false;
            }
            return true;
        });

        result.sort((a, b) => (getIsUrgent(b) ? 1 : 0) - (getIsUrgent(a) ? 1 : 0));

        return result;
    }, [notifications, notifTab, notifSearch]);

    const urgentCount = notifications.filter(getIsUrgent).length;
    const unreadCount = notifications.length;

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
                setShowNotifications(false);
            }
            if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
                setShowProfileMenu(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isRouteActive = (pattern: string): boolean => {
        try {
            return route().current(pattern);
        } catch {
            return false;
        }
    };

    const getInitials = (name?: string) => {
        if (!name) return 'BP';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const roleLabel = user.role?.replace('_', ' ');
    const showDelegationButton = Boolean(
        delegationInfo && (delegationInfo.is_titulaire || (delegationInfo.delegated_from && delegationInfo.delegated_from.length > 0))
    );

    return (
        <div className="flex min-h-screen bg-surface font-sans antialiased text-slate-900">
            {/* SIDEBAR OFFICIELLE */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar flex flex-col justify-between text-white border-r border-slate-800 lg:translate-x-0 transition-transform duration-200 ${
                    mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="flex flex-col flex-1 overflow-y-auto">
                    <div className="h-16 flex items-center justify-between px-5 border-b border-white/10 shrink-0">
                        <Link href={route('dashboard')} className="flex items-center gap-3">
                            <img
                                src="/assets/images/logo.png"
                                alt="Logo Bon Pasteur"
                                className="w-8 h-8 rounded-full object-contain bg-white p-0.5 shrink-0"
                            />
                            <div className="flex flex-col">
                                <span className="font-semibold text-sm leading-tight tracking-tight">
                                    Bon Pasteur
                                </span>
                                <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                                    Kolwezi ASBL
                                </span>
                            </div>
                        </Link>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            className="lg:hidden text-slate-400 hover:text-white"
                            aria-label={__('Fermer le menu')}
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {projetAffecte && (
                        <div className="px-4 pt-4 pb-2 shrink-0">
                            <div className="bg-primary/80 p-3 rounded border border-white/10">
                                <span className="text-[9.5px] uppercase tracking-wider text-slate-300 font-medium block">
                                    {__('Projet')}
                                </span>
                                <span
                                    className="text-xs font-semibold text-white block mt-0.5 truncate"
                                    title={projetAffecte}
                                >
                                    {projetAffecte}
                                </span>
                                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                    {roleLabel && (
                                        <span className="inline-block px-2 py-0.5 bg-amber-600 text-white rounded text-[9.5px] font-medium uppercase tracking-wider">
                                            {roleLabel}
                                        </span>
                                    )}
                                    {isDirectorInterim && (
                                        <span className="inline-block px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[9px] font-medium uppercase">
                                            {__('Intérim DG')}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {(isStaff || isMP || isAdmin || isDualPamManager) && (
                        <div className="px-4 py-2 shrink-0">
                            <Link
                                href={route('requisitions.create')}
                                className="w-full bg-amber-600 hover:bg-amber-700 text-white py-2 px-3 rounded font-medium text-xs flex items-center justify-center gap-2 transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{__('Nouvelle Réquisition')}</span>
                            </Link>
                        </div>
                    )}

                    <nav className="px-3 py-2 space-y-4 text-xs font-medium flex-1">
                        {!isMP && (
                            <div className="space-y-1">
                                <Link
                                    href={route('dashboard')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('dashboard')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    {isPurchaser ? <ShoppingCart className="w-4 h-4 text-amber-400" /> : <LayoutDashboard className="w-4 h-4" />}
                                    <span>{isPurchaser ? __('Achats & Payment Requests') : __('Dashboard')}</span>
                                </Link>
                            </div>
                        )}

                        {(isMP || isPurchaser || isFinance || canAccessDirector || isAdminManager || isAdmin) && (
                            <div className="space-y-1">
                                <Link
                                    href={route('payment-requests.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('payment-requests.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileCheck2 className="w-4 h-4 text-amber-400" />
                                    <span>{__('Suivi Payment Requests')}</span>
                                </Link>
                            </div>
                        )}

                        {canAccessDirector && (
                            <div className="space-y-1">
                                <div className="flex items-center justify-between px-3 mb-1">
                                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                                        {__('Direction Générale')}
                                    </span>
                                    {isDirectorInterim && (
                                        <span className="text-[9px] font-semibold uppercase bg-emerald-500/20 text-emerald-300 px-1.5 rounded border border-emerald-500/30">
                                            P.O.
                                        </span>
                                    )}
                                </div>

                                <Link
                                    href={route('director.dashboard')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('director.dashboard')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileCheck2 className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Approbations Finales')}</span>
                                </Link>

                                <Link
                                    href={route('director.projects')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('director.projects')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FolderKanban className="w-4 h-4 text-blue-300" />
                                    <span>{__('Synthèse des Projets')}</span>
                                </Link>

                                <Link
                                    href={route('director.urgences')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('director.urgences')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <AlertOctagon className="w-4 h-4 text-red-400" />
                                    <span>{__('Dérogations Urgentes')}</span>
                                </Link>
                            </div>
                        )}

                        {isStaff && !isMP && (
                            <div className="space-y-1">
                                <Link
                                    href={route('requisitions.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('requisitions.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileText className="w-4 h-4" />
                                    <span>{__('Mes Réquisitions')}</span>
                                </Link>
                            </div>
                        )}

                        {isMP && (
                            <div className="space-y-1">
                                <Link
                                    href={route('dashboard')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('dashboard')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <CheckSquare className="w-4 h-4" />
                                    <span>{__('Validations Équipe')}</span>
                                </Link>

                                <Link
                                    href={route('pm.reporting.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('pm.reporting.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Rapports & Synthèse')}</span>
                                </Link>

                                <Link
                                    href={route('requisitions.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('requisitions.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileText className="w-4 h-4" />
                                    <span>{__('Mes Réquisitions Projet')}</span>
                                </Link>
                            </div>
                        )}

                        {isDualPamManager && !isMP && (
                            <div className="space-y-1">
                                <span className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                                    {__('Projet')} {user.project?.name}
                                </span>

                                <Link
                                    href={route('pm.reporting.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('pm.reporting.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Rapports & Synthèse')}</span>
                                </Link>

                                <Link
                                    href={route('requisitions.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('requisitions.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileText className="w-4 h-4" />
                                    <span>{__('Mes Réquisitions')}</span>
                                </Link>
                            </div>
                        )}

                        {isFinance && (
                            <div className="space-y-1">
                                <span className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                                    {__('Direction Financière')}
                                </span>

                                <Link
                                    href={route('finance.dashboard')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.dashboard')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <ShieldCheck className="w-4 h-4 text-blue-300" />
                                    <span>{__('Contrôle & Visas Réquisitions')}</span>
                                </Link>

                                <Link
                                    href={route('finance.budgets.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.budgets.index')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <PieChart className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Budgets & Donateurs')}</span>
                                </Link>

                                <Link
                                    href={route('finance.budgets.import-form')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.budgets.import-form')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Importer lignes budgétaires')}</span>
                                </Link>

                                <Link
                                    href={route('finance.exchange-rates.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.exchange-rates.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <Coins className="w-4 h-4 text-emerald-400" />
                                    <span>{__('Taux de Change Journaliers')}</span>
                                </Link>

                                <Link
                                    href={route('finance.suppliers.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.suppliers.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <Building2 className="w-4 h-4 text-amber-400" />
                                    <span>{__('Fournisseurs & Contrats')}</span>
                                </Link>

                                <Link
                                    href={route('finance.bank-accounts.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.bank-accounts.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <Wallet className="w-4 h-4 text-blue-300" />
                                    <span>{__('Comptes Bancaires')}</span>
                                </Link>

                                <Link
                                    href={route('finance.cash-registers.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.cash-registers.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FolderKanban className="w-4 h-4 text-amber-300" />
                                    <span>{__('Caisses (Sans Solde)')}</span>
                                </Link>

                                <Link
                                    href={route('finance.staff-members.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('finance.staff-members.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <UserCheck className="w-4 h-4 text-slate-300" />
                                    <span>{__('Staff & Matricules')}</span>
                                </Link>
                            </div>
                        )}

                        {isAdmin && (
                            <div className="space-y-1">
                                <span className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                                    {__('Administration')}
                                </span>

                                <Link
                                    href={route('admin.users.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('admin.users.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <Users className="w-4 h-4" />
                                    <span>{__('Gestion Utilisateurs')}</span>
                                </Link>

                                <Link
                                    href={route('admin.projects.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('admin.projects.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <FolderKanban className="w-4 h-4 text-blue-300" />
                                    <span>{__('Projets Institutionnels')}</span>
                                </Link>

                                <Link
                                    href={route('admin.sites.index')}
                                    className={`flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                                        isRouteActive('admin.sites.*')
                                            ? 'bg-white/10 text-white font-semibold'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <MapPin className="w-4 h-4 text-emerald-300" />
                                    <span>{__('Sites Opérationnels')}</span>
                                </Link>
                            </div>
                        )}
                    </nav>

                    <div className="p-4 border-t border-white/10 shrink-0 space-y-3">
                        <div className="flex items-center gap-3">
                            {user.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt={user.name}
                                    className="w-8 h-8 rounded-full object-cover border border-primary shrink-0"
                                />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-semibold text-xs shrink-0">
                                    {getInitials(user.name)}
                                </div>
                            )}
                            <div className="truncate">
                                <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                                <p className="text-[10.5px] text-slate-400 capitalize truncate">
                                    {roleLabel} {isDirectorInterim && `(${__('Intérim DG')})`}
                                </p>
                            </div>
                        </div>

                        <Link
                            href={route('logout')}
                            method="post"
                            as="button"
                            className="flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-red-400 w-full transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>{__('Déconnexion')}</span>
                        </Link>
                    </div>
                </div>
            </aside>

            {mobileMenuOpen && (
                <div
                    onClick={() => setMobileMenuOpen(false)}
                    className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
                />
            )}

            <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
                <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 sticky top-0 z-30">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
                            aria-label={__('Ouvrir le menu')}
                        >
                            <Menu className="w-5 h-5" />
                        </button>

                        {projetAffecte && (
                            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
                                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                <span>{__('Projet')} :</span>
                                <strong className="text-slate-900 font-semibold">{projetAffecte}</strong>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        {showDelegationButton && delegationInfo && (
                            <button
                                type="button"
                                onClick={() => setShowDelegationModal(true)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold transition-colors ${
                                    delegationInfo.current_delegate
                                        ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                                        : delegationInfo.delegated_from.length > 0
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                }`}
                                title="Gérer la délégation de validation vers l'adjoint"
                            >
                                <UserCog className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">
                                    {delegationInfo.current_delegate
                                        ? `Délégué à ${delegationInfo.current_delegate.name}`
                                        : delegationInfo.delegated_from.length > 0
                                          ? 'Délégation active'
                                          : __('Déléguer')}
                                </span>
                            </button>
                        )}

                        {/* Sélecteur langue instantané */}
                        <div className="flex border border-slate-300 rounded overflow-hidden text-[10.5px] font-semibold">
                            <button
                                type="button"
                                onClick={() => switchLocale('fr')}
                                className={`px-2 py-1 transition-colors ${
                                    locale === 'fr'
                                        ? 'bg-primary text-white'
                                        : 'bg-white text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                FR
                            </button>
                            <button
                                type="button"
                                onClick={() => switchLocale('en')}
                                className={`px-2 py-1 transition-colors ${
                                    locale === 'en'
                                        ? 'bg-primary text-white'
                                        : 'bg-white text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowHelpModal(true)}
                            className="p-1.5 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-full transition-colors"
                            title={__('Procédures financières')}
                        >
                            <HelpCircle className="w-5 h-5" />
                        </button>

                        <div className="relative" ref={notifRef}>
                            <button
                                type="button"
                                onClick={() => setShowNotifications(!showNotifications)}
                                className="relative p-1.5 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-full transition-colors"
                                aria-label={__('Notifications')}
                            >
                                <Bell className="w-5 h-5" />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-amber-600 text-white text-[9.5px] font-semibold rounded-full flex items-center justify-center tabular-nums">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>

                            {showNotifications && (
                                <div className="absolute right-0 mt-2 w-88 sm:w-96 bg-white border border-slate-200 rounded-md shadow-dropdown z-50 text-xs overflow-hidden">
                                    <div className="p-3 bg-sidebar text-white flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold">{__('Notifications')}</span>
                                            {unreadCount > 0 && (
                                                <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-semibold tabular-nums">
                                                    {unreadCount}
                                                </span>
                                            )}
                                        </div>

                                        {unreadCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={handleMarkAllAsRead}
                                                className="inline-flex items-center gap-1 text-[10.5px] text-amber-400 hover:underline font-medium"
                                            >
                                                <CheckCheck className="w-3.5 h-3.5" />
                                                <span>{__('Tout marquer comme lu')}</span>
                                            </button>
                                        )}
                                    </div>

                                    <div className="p-2.5 bg-slate-50 border-b border-slate-200 space-y-2">
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                type="text"
                                                placeholder={__('Filtrer les alertes...')}
                                                value={notifSearch}
                                                onChange={(e) => setNotifSearch(e.target.value)}
                                                className="erp-input pl-8 pr-7 py-1 text-[11px]"
                                            />
                                            {notifSearch && (
                                                <button
                                                    type="button"
                                                    onClick={() => setNotifSearch('')}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setNotifTab('all')}
                                                className={`px-2.5 py-0.5 rounded text-[10.5px] font-medium transition-colors ${
                                                    notifTab === 'all'
                                                        ? 'bg-primary text-white'
                                                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                                }`}
                                            >
                                                {__('Toutes')} ({notifications.length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setNotifTab('urgent')}
                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10.5px] font-medium transition-colors ${
                                                    notifTab === 'urgent'
                                                        ? 'bg-red-600 text-white'
                                                        : 'bg-red-50 text-red-700 hover:bg-red-100'
                                                }`}
                                            >
                                                <AlertTriangle className="w-3 h-3" />
                                                <span>{__('Urgentes')} ({urgentCount})</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                                        {filteredNotifications.length === 0 ? (
                                            <div className="p-6 text-center text-slate-400">
                                                <Bell className="w-6 h-6 mx-auto text-slate-300 mb-1" />
                                                <p className="text-[11px]">
                                                    {notifications.length === 0
                                                        ? __('Aucune notification en attente.')
                                                        : __('Aucune notification ne correspond à ce filtre.')}
                                                </p>
                                            </div>
                                        ) : (
                                            filteredNotifications.map((n) => (
                                                <div
                                                    key={n.id}
                                                    onClick={() => handleViewNotification(n)}
                                                    className="p-3 hover:bg-slate-50 bg-white transition-colors cursor-pointer flex items-start justify-between gap-2.5"
                                                >
                                                    <div className="space-y-0.5 flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-1">
                                                            <div className="flex items-center gap-1.5 truncate">
                                                                {getIsUrgent(n) && (
                                                                    <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
                                                                )}
                                                                <span
                                                                    className={`font-semibold truncate text-[11px] ${
                                                                        getIsUrgent(n) ? 'text-red-700' : 'text-primary'
                                                                    }`}
                                                                >
                                                                    {n.titre}
                                                                </span>
                                                            </div>
                                                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                                                {n.date}
                                                            </span>
                                                        </div>
                                                        <p className="text-slate-600 text-[11px] leading-snug line-clamp-2">
                                                            {n.message}
                                                        </p>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleMarkSingleAsRead(n.id, e)}
                                                        className="p-1 rounded text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 transition-colors shrink-0"
                                                        title={__('Marquer comme lu')}
                                                    >
                                                        <Check className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="relative" ref={profileRef}>
                            <button
                                type="button"
                                onClick={() => setShowProfileMenu(!showProfileMenu)}
                                className="flex items-center gap-2.5 border-l border-slate-200 pl-3 text-left hover:opacity-90"
                            >
                                {user.avatar ? (
                                    <img
                                        src={user.avatar}
                                        alt={user.name}
                                        className="w-8 h-8 rounded-full object-cover border border-slate-300"
                                    />
                                ) : (
                                    <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-semibold text-xs">
                                        {getInitials(user.name)}
                                    </div>
                                )}
                                <div className="hidden md:block">
                                    <p className="text-xs font-semibold text-slate-900 leading-tight">{user.name}</p>
                                    <p className="text-[10.5px] text-slate-500 capitalize">
                                        {roleLabel} {isDirectorInterim && `(${__('Intérim')})`}
                                    </p>
                                </div>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            </button>

                            {showProfileMenu && (
                                <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-md shadow-dropdown z-50 text-xs py-1">
                                    <div className="px-4 py-2 border-b border-slate-100 bg-slate-50">
                                        <p className="font-semibold text-slate-900">{user.name}</p>
                                        <p className="text-[10.5px] text-slate-500 truncate">{user.email}</p>
                                    </div>
                                    <Link
                                        href={route('profile.edit')}
                                        className="block px-4 py-2 text-slate-700 hover:bg-slate-50"
                                    >
                                        {__('Mon Profil')}
                                    </Link>
                                    {showDelegationButton && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowProfileMenu(false);
                                                setShowDelegationModal(true);
                                            }}
                                            className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50"
                                        >
                                            Délégation de signature
                                        </button>
                                    )}
                                    <Link
                                        href={route('logout')}
                                        method="post"
                                        as="button"
                                        className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50"
                                    >
                                        {__('Déconnexion')}
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <main className="p-4 sm:p-7 space-y-5 flex-1 max-w-[1440px]">
                    {header && <div className="mb-2">{header}</div>}
                    {children}
                </main>
            </div>

            {flashToast && (
                <div
                    role={flashToast.type === 'error' ? 'alert' : 'status'}
                    aria-live={flashToast.type === 'error' ? 'assertive' : 'polite'}
                    className={`fixed top-20 right-5 z-[95] max-w-sm w-full rounded-md border bg-white p-3.5 shadow-dropdown flex items-start gap-2.5 text-xs ${
                        flashToast.type === 'error'
                            ? 'border-red-200 text-red-900'
                            : 'border-emerald-200 text-emerald-900'
                    }`}
                >
                    {flashToast.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span className="flex-1 font-semibold">{flashToast.message}</span>
                    <button
                        type="button"
                        onClick={() => setFlashToast(null)}
                        className="text-slate-400 hover:text-slate-600"
                        aria-label={__('Fermer le message')}
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Toast discret de notification temps réel */}
            {liveToast && (
                <div
                    onClick={() => handleViewNotification(liveToast)}
                    className="fixed bottom-5 right-5 z-[90] max-w-sm w-full bg-white border border-slate-300 border-l-4 border-l-primary rounded-md shadow-dropdown p-3.5 cursor-pointer flex items-start gap-3"
                >
                    <Bell className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 text-xs">
                        <p className="font-semibold text-slate-900 truncate">{liveToast.titre}</p>
                        <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{liveToast.message}</p>
                    </div>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setLiveToast(null);
                        }}
                        className="text-slate-400 hover:text-slate-600"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* MODALE DÉLÉGATION TITULAIRE -> ADJOINT */}
            {showDelegationModal && delegationInfo && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-md w-full p-6 space-y-4 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                <UserCog className="w-4 h-4 text-primary" />
                                <span>Délégation de pouvoir de validation</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowDelegationModal(false)}
                                className="text-slate-400 hover:text-slate-600"
                                aria-label={__('Fermer')}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {delegationInfo.delegated_from.length > 0 && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded space-y-1">
                                <strong className="text-emerald-900 block">Mandats reçus (actif) :</strong>
                                {delegationInfo.delegated_from.map((src) => (
                                    <p key={src.id} className="text-[11px] text-emerald-800">
                                        • Par intérim de <strong>{src.name}</strong> ({src.role})
                                        {src.delegation_note ? ` — « ${src.delegation_note} »` : ''}
                                    </p>
                                ))}
                            </div>
                        )}

                        {delegationInfo.is_titulaire && (
                            <>
                                {delegationInfo.current_delegate ? (
                                    <div className="space-y-3">
                                        <div className="p-3 bg-amber-50 border border-amber-200 rounded space-y-1">
                                            <strong className="text-amber-900 block">Délégation actuellement active</strong>
                                            <p className="text-[11px] text-amber-800">
                                                Votre pouvoir de validation est transféré à <strong>{delegationInfo.current_delegate.name}</strong> ({delegationInfo.current_delegate.email}).
                                            </p>
                                            {delegationInfo.delegated_at && (
                                                <p className="text-[10.5px] text-amber-700">Depuis le {delegationInfo.delegated_at}</p>
                                            )}
                                            {delegationInfo.delegation_note && (
                                                <p className="text-[11px] italic text-amber-900">Motif : {delegationInfo.delegation_note}</p>
                                            )}
                                        </div>

                                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setShowDelegationModal(false)}
                                                className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                                            >
                                                {__('Fermer')}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={delegationSaving}
                                                onClick={handleRevokeDelegation}
                                                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded font-semibold disabled:opacity-50"
                                            >
                                                {delegationSaving ? 'Révocation...' : 'Reprendre mes droits (Révoquer)'}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <form onSubmit={handleDelegateSubmit} className="space-y-3">
                                        <p className="text-[11px] text-slate-600">
                                            En cas d’absence, vous pouvez autoriser votre adjoint à viser et valider les réquisitions à votre place (avec mention P.O. / Intérim).
                                        </p>

                                        {delegationInfo.available_delegates.length === 0 ? (
                                            <div className="p-3 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600">
                                                Aucun adjoint actif n’est rattaché à votre poste pour le moment. Contactez l’administrateur pour configurer un utilisateur au rang « Adjoint ».
                                            </div>
                                        ) : (
                                            <>
                                                <div>
                                                    <label className="block font-semibold text-slate-700 mb-1">
                                                        Adjoint délégataire *
                                                    </label>
                                                    <select
                                                        value={selectedDelegateId}
                                                        onChange={(e) => setSelectedDelegateId(e.target.value)}
                                                        className="erp-input w-full"
                                                        required
                                                    >
                                                        <option value="">— Sélectionner un adjoint —</option>
                                                        {delegationInfo.available_delegates.map((d) => (
                                                            <option key={d.id} value={d.id}>
                                                                {d.name} ({d.email})
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block font-semibold text-slate-700 mb-1">
                                                        Motif / Note (Optionnel)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        placeholder="Ex: Mission de terrain du 24 au 28..."
                                                        value={delegationNote}
                                                        onChange={(e) => setDelegationNote(e.target.value)}
                                                        className="erp-input w-full"
                                                    />
                                                </div>
                                            </>
                                        )}

                                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setShowDelegationModal(false)}
                                                className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                                            >
                                                {__('Annuler')}
                                            </button>
                                            {delegationInfo.available_delegates.length > 0 && (
                                                <button
                                                    type="submit"
                                                    disabled={delegationSaving || !selectedDelegateId}
                                                    className="erp-btn-primary disabled:opacity-50"
                                                >
                                                    {delegationSaving ? 'Enregistrement...' : 'Autoriser l’adjoint'}
                                                </button>
                                            )}
                                        </div>
                                    </form>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            {selectedNotif && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-sm w-full p-5 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <h3
                                className={`text-xs font-semibold uppercase ${
                                    getIsUrgent(selectedNotif) ? 'text-red-700' : 'text-primary'
                                }`}
                            >
                                {selectedNotif.titre}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setSelectedNotif(null)}
                                className="text-slate-400 hover:text-slate-600"
                                aria-label={__('Fermer')}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{selectedNotif.message}</p>
                        <p className="text-[10.5px] text-slate-400 tabular-nums">
                            {__('Reçue le :')} {selectedNotif.date}
                        </p>
                        <div className="flex justify-end pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setSelectedNotif(null)}
                                className="erp-btn-primary"
                            >
                                {__('Fermer')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showHelpModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md border border-slate-200 shadow-modal max-w-lg w-full p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                <HelpCircle className="w-4 h-4 text-primary" />
                                <span>{__('Règles Financières & Procédures')}</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowHelpModal(false)}
                                className="text-slate-400 hover:text-slate-600"
                                aria-label={__('Fermer')}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs text-slate-700">
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                                <strong className="text-primary block mb-1">
                                    {__('1. Fenêtre de Soumission (du 20 au 25)')}
                                </strong>
                                <p className="text-[11px] text-slate-600">
                                    {__('Les demandes sont soumises entre le 20 et le 25 de chaque mois. En dehors de cette période, le Manager de Projet doit solliciter l’ouverture d’une session spéciale.')}
                                </p>
                            </div>

                            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                                <strong className="text-slate-900 block mb-1">
                                    {__('2. Ordre de validation & Délégation')}
                                </strong>
                                <p className="text-[11px] text-slate-600">
                                    {__('Initiateur → Manager de Projet → Manager Finances → PAM → Direction Générale. Chaque Titulaire peut déléguer son pouvoir à son Adjoint en cas d’absence.')}
                                </p>
                            </div>

                            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                                <strong className="text-slate-900 block mb-1">
                                    {__('3. Payment Request Physique')}
                                </strong>
                                <p className="text-[11px] text-slate-600">
                                    {__('Après approbation finale de la Directrice, le Payment Request est généré par le Manager de Projet (Services) ou le Responsable des Achats (Achats) pour signature physique.')}
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-slate-200">
                            <button type="button" onClick={() => setShowHelpModal(false)} className="erp-btn-primary">
                                {__('Compris')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
