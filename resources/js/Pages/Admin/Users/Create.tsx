import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps } from '@/types';
import {
    UserPlus,
    Users,
    ShieldCheck,
    Lock,
    MapPin,
    FolderKanban,
    HeartHandshake,
} from 'lucide-react';

interface OptionItem {
    id: string;
    name: string;
}

type RoleItem = string | { id: number | string; name: string };

interface Props extends PageProps {
    projects?: OptionItem[];
    sites?: OptionItem[];
    roles?: RoleItem[];
}

export default function UsersCreate({
    projects = [],
    sites = [],
    roles = [],
}: Props) {
    const getRoleName = (r: RoleItem): string => {
        if (typeof r === 'string') return r;
        return r?.name ?? '';
    };

    const initialRole = roles.length > 0 ? getRoleName(roles[0]) : 'beneficiary';

    const form = useForm<{
        name: string;
        first_name: string;
        last_name: string;
        email: string;
        password: string;
        pin: string;
        role: string;
        status: 'active' | 'inactive';
        project_id: string;
        site_id: string;
        is_director_interim: boolean;
        authorized_project_ids: string[];
    }>({
        name: '',
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        pin: '1234',
        role: initialRole,
        status: 'active',
        project_id: '',
        site_id: '',
        is_director_interim: false,
        authorized_project_ids: [],
    });

    const isCoordinator = form.data.role === 'coordinator';
    const isProjectManager = form.data.role === 'project_manager';
    const isDso = form.data.role === 'dso';

    const handleRoleChange = (newRole: string) => {
        form.setData({
            ...form.data,
            role: newRole,
            project_id: newRole === 'coordinator' ? '' : form.data.project_id,
            site_id: newRole === 'project_manager' ? '' : form.data.site_id,
            is_director_interim: newRole === 'admin_manager' ? form.data.is_director_interim : false,
            authorized_project_ids: newRole === 'dso' ? form.data.authorized_project_ids : [],
        });
    };

    const handlePrimaryDsoProjectChange = (projectId: string) => {
        const current = [...form.data.authorized_project_ids];
        if (projectId && !current.includes(projectId)) {
            current.push(projectId);
        }
        form.setData({
            ...form.data,
            project_id: projectId,
            authorized_project_ids: current,
        });
    };

    const toggleAuthorizedProject = (id: string) => {
        if (id === form.data.project_id) return;
        const current = [...form.data.authorized_project_ids];
        const index = current.indexOf(id);
        if (index > -1) {
            current.splice(index, 1);
        } else {
            current.push(id);
        }
        form.setData('authorized_project_ids', current);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(route('admin.users.store'));
    };

    return (
        <AppLayout>
            <Head title="Nouvel Utilisateur" />

            <div className="max-w-3xl mx-auto space-y-6">
                <header className="flex items-center justify-between border-b pb-4">
                    <div>
                        <nav className="text-[10px] font-bold uppercase tracking-widest text-[#B2BED6] mb-1.5 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#04326D]" />
                            <span>Administration</span>
                            <span className="mx-1">/</span>
                            <span className="text-[#04326D]">Utilisateurs</span>
                        </nav>
                        <h1 className="text-xl font-bold text-[#0B192C]">
                            Création d&apos;un Compte & Affectations
                        </h1>
                    </div>
                    <Link
                        href={route('admin.users.index')}
                        className="px-3 py-1.5 border border-[#B2BED6] rounded text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
                    >
                        Retour
                    </Link>
                </header>

                <form onSubmit={handleSubmit} className="bg-white border border-[#B2BED6] rounded p-6 shadow-sm space-y-5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Prénom *</label>
                            <input
                                type="text"
                                autoComplete="given-name"
                                value={form.data.first_name}
                                onChange={(e) => form.setData('first_name', e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                required
                            />
                            {form.errors.first_name && <p className="text-[10px] text-red-600 mt-1">{form.errors.first_name}</p>}
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Nom *</label>
                            <input
                                type="text"
                                autoComplete="family-name"
                                value={form.data.last_name}
                                onChange={(e) => form.setData('last_name', e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                required
                            />
                            {form.errors.last_name && <p className="text-[10px] text-red-600 mt-1">{form.errors.last_name}</p>}
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Nom affiché *</label>
                            <input
                                type="text"
                                placeholder="Nom visible dans l’application"
                                autoComplete="name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                required
                            />
                            {form.errors.name && <p className="text-[10px] text-red-600 mt-1">{form.errors.name}</p>}
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Adresse Email Institutionnelle *</label>
                            <input
                                type="email"
                                placeholder="nom@bonpasteurkolwezi.org"
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                required
                            />
                            {form.errors.email && <p className="text-[10px] text-red-600 mt-1">{form.errors.email}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Mot de Passe Initial *</label>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="password"
                                    placeholder="Minimum 8 caractères"
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    className="w-full pl-8 pr-3 py-2 border border-[#B2BED6] rounded text-xs focus:outline-none focus:border-[#04326D]"
                                    required
                                />
                            </div>
                            {form.errors.password && <p className="text-[10px] text-red-600 mt-1">{form.errors.password}</p>}
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">PIN par défaut *</label>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    maxLength={6}
                                    value={form.data.pin}
                                    onChange={(e) => form.setData('pin', e.target.value.replace(/\D/g, ''))}
                                    className="w-full pl-8 pr-3 py-2 border border-[#B2BED6] rounded text-xs focus:outline-none focus:border-[#04326D]"
                                    required
                                />
                            </div>
                            <p className="text-[10px] text-gray-500 mt-1">PIN initial : 1234 (modifiable, 4 à 6 chiffres).</p>
                            {form.errors.pin && <p className="text-[10px] text-red-600 mt-1">{form.errors.pin}</p>}
                        </div>

                        <div>
                            <label className="block font-bold text-gray-700 mb-1">Rôle Système Unique *</label>
                            <select
                                value={form.data.role}
                                onChange={(e) => handleRoleChange(e.target.value)}
                                className="w-full border border-[#B2BED6] rounded p-2 text-xs font-bold text-[#0B192C] bg-white focus:outline-none focus:border-[#04326D]"
                                required
                            >
                                {roles.map((r, i) => {
                                    const rName = getRoleName(r);
                                    return (
                                        <option key={i} value={rName}>
                                            {rName.replace(/_/g, ' ').toUpperCase()}
                                        </option>
                                    );
                                })}
                            </select>
                            {form.errors.role && <p className="text-[10px] text-red-600 mt-1">{form.errors.role}</p>}
                        </div>
                    </div>

                    {/* BLOC D'AFFECTATION DYNAMIQUE SELON LE RÔLE */}
                    <div className="pt-3 border-t space-y-3">
                        {isCoordinator ? (
                            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-md space-y-3">
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-4 h-4 text-[#F58F20] shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-bold text-[#0B192C] text-xs">
                                            Affectation exclusive à un Site Opérationnel
                                        </h3>
                                        <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">
                                            Un coordinateur est rattaché uniquement à un <strong>site</strong>. Il aura automatiquement accès aux projets qui œuvrent sur ce site lors de la création de ses réquisitions.
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-800 mb-1">
                                        Site Opérationnel géré par le Coordinateur *
                                    </label>
                                    {sites.length === 0 ? (
                                        <div className="p-2.5 bg-red-50 border border-red-200 rounded text-[11px] text-red-700 font-semibold">
                                            Aucun site opérationnel n&apos;est enregistré. Veuillez d&apos;abord créer un site dans « Sites Opérationnels ».
                                        </div>
                                    ) : (
                                        <select
                                            value={form.data.site_id}
                                            onChange={(e) => form.setData('site_id', e.target.value)}
                                            className="w-full border border-amber-300 bg-white rounded p-2 text-xs font-semibold text-[#0B192C] focus:outline-none focus:border-[#04326D]"
                                            required
                                        >
                                            <option value="">— Sélectionner obligatoirement un site —</option>
                                            {sites.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    {form.errors.site_id && (
                                        <p className="text-[10px] text-red-600 font-semibold mt-1">{form.errors.site_id}</p>
                                    )}
                                </div>
                            </div>
                        ) : isDso ? (
                            <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-md space-y-4">
                                <div className="flex items-start gap-2">
                                    <HeartHandshake className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-bold text-[#0B192C] text-xs">
                                            Affectation DSO (Assistant Social — Multi-projets)
                                        </h3>
                                        <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">
                                            Le DSO est affecté à un <strong>projet principal</strong> (ex. HABIMA), mais il peut également créer des réquisitions pour d&apos;autres projets sociaux auxquels il est autorisé (ex. USIMAMIZI BORA, MAHUWA, USUMADA).
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-bold text-gray-800 mb-1">
                                            Projet Principal d&apos;Affectation *
                                        </label>
                                        <select
                                            value={form.data.project_id}
                                            onChange={(e) => handlePrimaryDsoProjectChange(e.target.value)}
                                            className="w-full border border-purple-300 bg-white rounded p-2 text-xs font-semibold text-[#0B192C] focus:outline-none focus:border-[#04326D]"
                                            required
                                        >
                                            <option value="">— Sélectionner le projet principal —</option>
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name}
                                                </option>
                                            ))}
                                        </select>
                                        {form.errors.project_id && (
                                            <p className="text-[10px] text-red-600 font-semibold mt-1">{form.errors.project_id}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block font-bold text-gray-800 mb-1">
                                            Site de Rattachement (Optionnel)
                                        </label>
                                        <select
                                            value={form.data.site_id}
                                            onChange={(e) => form.setData('site_id', e.target.value)}
                                            className="w-full border border-purple-200 bg-white rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                        >
                                            <option value="">Aucun site spécifique</option>
                                            {sites.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                        {form.errors.site_id && (
                                            <p className="text-[10px] text-red-600 mt-1">{form.errors.site_id}</p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-bold text-purple-900 uppercase tracking-wider text-[10.5px] mb-2">
                                        Projets autorisés pour ses réquisitions sociales
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {projects.map((proj) => {
                                            const isPrimary = proj.id === form.data.project_id;
                                            const checked = isPrimary || form.data.authorized_project_ids.includes(proj.id);
                                            return (
                                                <label
                                                    key={proj.id}
                                                    className={`flex items-center justify-between p-2 rounded border cursor-pointer transition ${
                                                        checked
                                                            ? 'bg-white border-purple-500 text-purple-900 font-bold shadow-xs'
                                                            : 'bg-white/60 border-gray-200 text-gray-700'
                                                    }`}
                                                >
                                                    <span className="flex items-center gap-2 truncate">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            disabled={isPrimary}
                                                            onChange={() => toggleAuthorizedProject(proj.id)}
                                                            className="rounded border-gray-300 text-purple-700 focus:ring-purple-700"
                                                        />
                                                        <span className="text-[11px] truncate">{proj.name}</span>
                                                    </span>
                                                    {isPrimary && (
                                                        <span className="text-[9px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded uppercase font-bold">
                                                            Principal
                                                        </span>
                                                    )}
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        ) : isProjectManager ? (
                            <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-md space-y-3">
                                <div className="flex items-start gap-2">
                                    <FolderKanban className="w-4 h-4 text-[#04326D] shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-bold text-[#0B192C] text-xs">
                                            Affectation à un Projet Institutionnel
                                        </h3>
                                        <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">
                                            Le Manager de Projet supervise l&apos;ensemble des réquisitions imputées sur son projet, quel que soit le site d&apos;origine.
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-800 mb-1">
                                        Projet de Rattachement *
                                    </label>
                                    <select
                                        value={form.data.project_id}
                                        onChange={(e) => form.setData('project_id', e.target.value)}
                                        className="w-full border border-blue-300 bg-white rounded p-2 text-xs font-semibold text-[#0B192C] focus:outline-none focus:border-[#04326D]"
                                        required
                                    >
                                        <option value="">— Sélectionner obligatoirement un projet —</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                    {form.errors.project_id && (
                                        <p className="text-[10px] text-red-600 font-semibold mt-1">{form.errors.project_id}</p>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Projet de Rattachement</label>
                                    <select
                                        value={form.data.project_id}
                                        onChange={(e) => form.setData('project_id', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                    >
                                        <option value="">Aucun projet spécifique (Non assigné)</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                    {form.errors.project_id && (
                                        <p className="text-[10px] text-red-600 mt-1">{form.errors.project_id}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-700 mb-1">Site Opérationnel</label>
                                    <select
                                        value={form.data.site_id}
                                        onChange={(e) => form.setData('site_id', e.target.value)}
                                        className="w-full border border-[#B2BED6] rounded p-2 text-xs focus:outline-none focus:border-[#04326D]"
                                    >
                                        <option value="">Aucun site spécifique</option>
                                        {sites.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                    {form.errors.site_id && (
                                        <p className="text-[10px] text-red-600 mt-1">{form.errors.site_id}</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {form.data.role === 'admin_manager' && (
                        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded space-y-1.5">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_director_interim}
                                    onChange={(e) => form.setData('is_director_interim', e.target.checked)}
                                    className="rounded border-emerald-600 text-emerald-700 focus:ring-emerald-700 w-4 h-4"
                                />
                                <span className="font-bold text-emerald-950 text-xs flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                                    Déléguer l&apos;Intérim de la Direction Générale (Pour Ordre / Intérim)
                                </span>
                            </label>
                            <p className="text-[11px] text-emerald-800 leading-snug pl-6">
                                En cochant cette option, le Manager Administratif (PAM) aura accès à la supervision de la Direction et pourra signer l&apos;approbation finale avec la mention officielle « Pour ordre / Intérim ».
                            </p>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-3 border-t">
                        <Link
                            href={route('admin.users.index')}
                            className="px-4 py-2 border border-[#B2BED6] rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 transition"
                        >
                            Annuler
                        </Link>
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#04326D] hover:bg-[#06428f] text-white rounded text-xs font-bold shadow transition disabled:opacity-50"
                        >
                            <UserPlus className="w-4 h-4" />
                            <span>Créer l&apos;Utilisateur</span>
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}