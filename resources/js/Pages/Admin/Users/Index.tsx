import { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, User } from '@/types';
import {
    Search,
    X,
    UserPlus,
    Pencil,
    Power,
    Trash2,
    ShieldCheck,
    Users as UsersIcon,
    Lock,
    ChevronLeft,
    ChevronRight,
    AlertTriangle,
    CheckCircle,
    MapPin,
} from 'lucide-react';

interface Role {
    id: number;
    name: string;
}
interface Project {
    id: string;
    name: string;
}
interface Site {
    id: string;
    name: string;
}

type UserWithAuthorizedProjects = Omit<User, 'role'> & {
    role: User['role'] | 'dso' | 'coordinator';
    authorized_projects?: Project[];
    delegated_to?: { id: string; name: string } | null;
};

interface PaginatedUsers {
    data: UserWithAuthorizedProjects[];
    links: { url: string | null; label: string; active: boolean }[];
    from: number;
    to: number;
    total: number;
}

interface Filters {
    search?: string;
    role?: string;
    status?: string;
    project_id?: string;
    site_id?: string;
}

interface CustomPageProps extends PageProps {
    flash: {
        success?: string | null;
        error?: string | null;
    };
}

interface Props extends CustomPageProps {
    users: PaginatedUsers;
    filters: Filters;
    roles: Role[];
    projects: Project[];
    sites: Site[];
}

const APPROVER_ROLES = ['project_manager', 'finance', 'admin_manager', 'director', 'purchaser'];

export default function Index({ users, filters, roles, projects, sites }: Props) {
    const { auth, flash } = usePage<CustomPageProps>().props;
    const [search, setSearch] = useState(filters.search || '');
    const [role, setRole] = useState(filters.role || '');
    const [status, setStatus] = useState(filters.status || '');
    const [projectId, setProjectId] = useState(filters.project_id || '');
    const [siteId, setSiteId] = useState(filters.site_id || '');

    const [userToDelete, setUserToDelete] = useState<UserWithAuthorizedProjects | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const isFirstRender = useRef(true);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            router.get(
                route('admin.users.index'),
                {
                    search: search || undefined,
                    role: role || undefined,
                    status: status || undefined,
                    project_id: projectId || undefined,
                    site_id: siteId || undefined,
                },
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }, 350);

        return () => clearTimeout(debounceRef.current);
    }, [search, role, status, projectId, siteId]);

    const resetFilters = () => {
        setSearch('');
        setRole('');
        setStatus('');
        setProjectId('');
        setSiteId('');
    };

    const handleToggleStatus = (user: UserWithAuthorizedProjects) => {
        router.patch(route('admin.users.toggle-status', user.id), {}, { preserveScroll: true });
    };

    const confirmDelete = () => {
        if (!userToDelete) return;
        setIsDeleting(true);

        router.delete(route('admin.users.destroy', userToDelete.id), {
            preserveScroll: true,
            onSuccess: () => {
                setUserToDelete(null);
                setIsDeleting(false);
            },
            onError: () => {
                setIsDeleting(false);
            },
            onFinish: () => {
                setIsDeleting(false);
            },
        });
    };

    const hasActiveFilters = search || role || status || projectId || siteId;

    const formatRole = (r?: string) =>
        r ? r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—';

    return (
        <AppLayout>
            <Head title="Gestion des Utilisateurs" />

            <div className="flex flex-col gap-5 relative">
                {flash?.error && (
                    <div className="p-3.5 bg-red-50 text-red-800 rounded-md border border-red-200 flex items-center gap-2.5 text-xs font-medium">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                        <p>{flash.error}</p>
                    </div>
                )}

                {flash?.success && (
                    <div className="p-3.5 bg-emerald-50 text-emerald-800 rounded-md border border-emerald-200 flex items-center gap-2.5 text-xs font-medium">
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <p>{flash.success}</p>
                    </div>
                )}

                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center border-b border-slate-200 pb-4">
                    <div>
                        <h1>Gestion des Utilisateurs</h1>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {users.total} compte{users.total > 1 ? 's' : ''} enregistré
                            {users.total > 1 ? 's' : ''} au sein de l&apos;organisation
                        </p>
                    </div>
                    <Link href={route('admin.users.create')} className="erp-btn-primary">
                        <UserPlus className="w-4 h-4" />
                        <span>Nouvel Utilisateur</span>
                    </Link>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 space-y-4">
                        <div className="erp-card overflow-hidden">
                            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3.5 bg-slate-50/70">
                                <div className="relative min-w-[180px] flex-1">
                                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder="Rechercher nom, email…"
                                        className="erp-input pl-8"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>

                                <select className="erp-input w-auto" value={role} onChange={(e) => setRole(e.target.value)}>
                                    <option value="">Tous les rôles</option>
                                    {roles.map((r) => (
                                        <option key={r.id} value={r.name}>
                                            {formatRole(r.name)}
                                        </option>
                                    ))}
                                </select>

                                <select className="erp-input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">Tous les statuts</option>
                                    <option value="active">Actif</option>
                                    <option value="inactive">Bloqué / Inactif</option>
                                </select>

                                <select className="erp-input w-auto" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                                    <option value="">Tous les projets</option>
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                </select>

                                <select className="erp-input w-auto" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
                                    <option value="">Tous les sites</option>
                                    {sites.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>

                                {hasActiveFilters && (
                                    <button
                                        onClick={resetFilters}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded transition-colors"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        Effacer
                                    </button>
                                )}
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr>
                                            <th className="erp-table-th">Utilisateur</th>
                                            <th className="erp-table-th">Rôle &amp; Rang</th>
                                            <th className="erp-table-th">Affectation</th>
                                            <th className="erp-table-th">Statut</th>
                                            <th className="erp-table-th text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 text-slate-700">
                                        {users.data.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-12 text-center">
                                                    <UsersIcon className="w-9 h-9 mx-auto text-slate-300 mb-2" strokeWidth={1.5} />
                                                    <p className="text-slate-500 text-sm font-medium">Aucun utilisateur trouvé</p>
                                                </td>
                                            </tr>
                                        ) : (
                                            users.data.map((u) => (
                                                <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <div className="flex items-center gap-3">
                                                            {u.avatar ? (
                                                                <img
                                                                    src={u.avatar}
                                                                    alt={u.name}
                                                                    className="h-8 w-8 rounded-full object-cover border border-slate-200"
                                                                />
                                                            ) : (
                                                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[11px] font-semibold uppercase text-white">
                                                                    {u.name.substring(0, 2)}
                                                                </div>
                                                            )}
                                                            <div className="min-w-0">
                                                                <div className="font-semibold text-slate-900 truncate">{u.name}</div>
                                                                <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="rounded bg-primary-soft border border-primary/15 px-2 py-0.5 text-[10.5px] font-medium text-primary">
                                                                    {formatRole(u.role)}
                                                                </span>
                                                                {APPROVER_ROLES.includes(u.role) && (
                                                                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                                                                        u.position_rank === 'adjoint'
                                                                            ? 'bg-slate-100 text-slate-700 border-slate-200'
                                                                            : 'bg-blue-50 text-blue-800 border-blue-200'
                                                                    }`}>
                                                                        {u.position_rank === 'adjoint' ? 'Adjoint' : 'Titulaire'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {u.delegated_to && (
                                                                <span className="text-[10px] text-amber-700 font-medium">
                                                                    Délégué &rarr; {u.delegated_to.name}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-slate-600">
                                                        {u.role === 'coordinator' ? (
                                                            u.site ? (
                                                                <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
                                                                    <MapPin className="w-3 h-3" />
                                                                    Site {u.site.name}
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10.5px] text-red-600 font-medium">Sans site</span>
                                                            )
                                                        ) : u.role === 'dso' ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {u.project?.name && (
                                                                    <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10.5px] font-medium text-slate-800">
                                                                        {u.project.name} (Principal)
                                                                    </span>
                                                                )}
                                                                {(u.authorized_projects ?? [])
                                                                    .filter((p) => p.id !== u.project?.id)
                                                                    .map((p) => (
                                                                        <span
                                                                            key={p.id}
                                                                            className="rounded bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700"
                                                                        >
                                                                            {p.name}
                                                                        </span>
                                                                    ))}
                                                            </div>
                                                        ) : u.project?.name ? (
                                                            <span className="font-medium text-slate-900">{u.project.name}</span>
                                                        ) : u.site ? (
                                                            <span>Site {u.site.name}</span>
                                                        ) : (
                                                            '—'
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                                                                u.status === 'active'
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                    : 'bg-red-50 text-red-700 border border-red-200'
                                                            }`}
                                                        >
                                                            <span className={`h-1.5 w-1.5 rounded-full ${u.status === 'active' ? 'bg-emerald-600' : 'bg-red-600'}`} />
                                                            {u.status === 'active' ? 'Actif' : 'Bloqué'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <Link
                                                                href={route('admin.users.edit', u.id)}
                                                                className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                                title="Éditer"
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </Link>
                                                            {u.id !== auth.user.id && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleToggleStatus(u)}
                                                                        className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded transition-colors"
                                                                        title={u.status === 'active' ? 'Désactiver' : 'Activer'}
                                                                    >
                                                                        <Power className="w-3.5 h-3.5" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setUserToDelete(u)}
                                                                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                        title="Supprimer"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {users.data.length > 0 && (
                                <div className="flex items-center justify-between border-t border-slate-200 p-3 text-xs text-slate-500 bg-slate-50/50">
                                    <span className="tabular-nums">
                                        Affichage de <strong className="text-slate-800">{users.from}</strong> à{' '}
                                        <strong className="text-slate-800">{users.to}</strong> sur{' '}
                                        <strong className="text-slate-800">{users.total}</strong>
                                    </span>
                                    <div className="flex gap-1">
                                        {users.links.map((link, i) => {
                                            const isPrev = link.label.includes('Previous') || link.label.includes('Précédent');
                                            const isNext = link.label.includes('Next') || link.label.includes('Suivant');
                                            return (
                                                <Link
                                                    key={i}
                                                    href={link.url || '#'}
                                                    preserveScroll
                                                    className={`inline-flex items-center justify-center rounded px-2.5 py-1 min-w-[30px] transition ${
                                                        link.active
                                                            ? 'bg-primary text-white font-semibold'
                                                            : link.url
                                                              ? 'hover:bg-slate-200 text-slate-700'
                                                              : 'cursor-not-allowed text-slate-300'
                                                    }`}
                                                >
                                                    {isPrev ? (
                                                        <ChevronLeft className="w-3.5 h-3.5" />
                                                    ) : isNext ? (
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    ) : (
                                                        <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="xl:col-span-4 space-y-4">
                        <div className="erp-card p-5 space-y-3">
                            <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2.5">
                                <Lock className="w-4 h-4 text-primary" />
                                <span>Contrôle d&apos;Accès</span>
                            </h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Chaque poste d&apos;approbateur peut disposer d&apos;un <strong>Titulaire</strong> et d&apos;un ou plusieurs <strong>Adjoints</strong> pour les délégations d&apos;intérim.
                            </p>
                            <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs space-y-1">
                                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    Règle de sécurité active
                                </p>
                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    Pas d&apos;auto-enregistrement public. Seuls les emails inscrits ici sont autorisés.
                                </p>
                            </div>
                        </div>

                        <div className="erp-card p-5 space-y-3">
                            <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
                                Ordre du Circuit
                            </h2>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">1. Staff / Cordo / DSO</span>
                                    <span className="font-medium text-slate-900 text-[11px]">Initiateur</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">2. Manager de Projet</span>
                                    <span className="font-medium text-primary text-[11px]">Visa MP &amp; PR Service</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">3. Manager Finances</span>
                                    <span className="font-medium text-primary text-[11px]">Visa FM &amp; Contrôle</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">4. Manager Admin (PAM)</span>
                                    <span className="font-medium text-primary text-[11px]">Visa PAM</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">5. Direction Générale</span>
                                    <span className="font-medium text-slate-900 text-[11px]">Approbation Finale</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600">6. Achats / PM</span>
                                    <span className="font-medium text-emerald-700 text-[11px]">Payment Request</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {userToDelete && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-md shadow-modal max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-6 text-center space-y-3">
                            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-50">
                                <AlertTriangle className="h-5 w-5 text-red-600" />
                            </div>
                            <h3 className="text-base font-semibold text-slate-900">Supprimer l&apos;utilisateur</h3>
                            <p className="text-xs text-slate-600">
                                Êtes-vous sûr de vouloir supprimer définitivement le compte de <strong className="text-slate-900">{userToDelete.name}</strong> ?
                            </p>
                        </div>
                        <div className="bg-slate-50 px-6 py-3.5 flex items-center justify-end gap-2 border-t border-slate-200">
                            <button type="button" onClick={() => setUserToDelete(null)} disabled={isDeleting} className="erp-btn-secondary">
                                Annuler
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors"
                            >
                                {isDeleting ? 'Suppression...' : 'Supprimer le compte'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}