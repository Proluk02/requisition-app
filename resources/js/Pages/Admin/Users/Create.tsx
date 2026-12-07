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
    UserCheck,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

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

const APPROVER_ROLES = ['project_manager', 'finance', 'admin_manager', 'director', 'purchaser'];

export default function UsersCreate({
    projects = [],
    sites = [],
    roles = [],
}: Props) {
    const { __ } = useTranslation();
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
        position_rank: 'titulaire' | 'adjoint';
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
        position_rank: 'titulaire',
        status: 'active',
        project_id: '',
        site_id: '',
        is_director_interim: false,
        authorized_project_ids: [],
    });

    const isCoordinator = form.data.role === 'coordinator';
    const isProjectManager = form.data.role === 'project_manager';
    const isAdminManager = form.data.role === 'admin_manager';
    const isDso = form.data.role === 'dso';
    const supportsDelegation = APPROVER_ROLES.includes(form.data.role);

    const handleRoleChange = (newRole: string) => {
        form.setData({
            ...form.data,
            role: newRole,
            position_rank: APPROVER_ROLES.includes(newRole) ? form.data.position_rank : 'titulaire',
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
            <Head title={__('Nouvel Utilisateur')} />

            <div className="max-w-3xl mx-auto space-y-5">
                <header className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <div>
                        <nav className="text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-primary" />
                            <span>{__('Administration')}</span>
                            <span>/</span>
                            <span className="text-slate-900 font-semibold">{__('Utilisateurs')}</span>
                        </nav>
                        <h1>{__("Création d'un Compte & Affectations")}</h1>
                    </div>
                    <Link href={route('admin.users.index')} className="erp-btn-secondary">
                        {__('Retour')}
                    </Link>
                </header>

                <form onSubmit={handleSubmit} className="erp-card p-6 space-y-5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="erp-label">{__('Prénom *')}</label>
                            <input
                                type="text"
                                autoComplete="given-name"
                                value={form.data.first_name}
                                onChange={(e) => form.setData('first_name', e.target.value)}
                                className="erp-input"
                                required
                            />
                            {form.errors.first_name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.first_name}</p>}
                        </div>

                        <div>
                            <label className="erp-label">{__('Nom *')}</label>
                            <input
                                type="text"
                                autoComplete="family-name"
                                value={form.data.last_name}
                                onChange={(e) => form.setData('last_name', e.target.value)}
                                className="erp-input"
                                required
                            />
                            {form.errors.last_name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.last_name}</p>}
                        </div>

                        <div>
                            <label className="erp-label">{__('Nom affiché *')}</label>
                            <input
                                type="text"
                                placeholder={__('Nom visible dans l’application')}
                                autoComplete="name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                className="erp-input"
                                required
                            />
                            {form.errors.name && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.name}</p>}
                        </div>

                        <div>
                            <label className="erp-label">{__('Adresse Email Institutionnelle *')}</label>
                            <input
                                type="email"
                                placeholder={__('nom@bonpasteurkolwezi.org')}
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                className="erp-input"
                                required
                            />
                            {form.errors.email && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.email}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="erp-label">{__('Mot de Passe Initial *')}</label>
                            <div className="relative">
                                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="password"
                                    placeholder={__('Minimum 8 caractères')}
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    className="erp-input pl-8"
                                    required
                                />
                            </div>
                            {form.errors.password && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.password}</p>}
                        </div>

                        <div>
                            <label className="erp-label">{__('PIN par défaut *')}</label>
                            <div className="relative">
                                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    maxLength={6}
                                    value={form.data.pin}
                                    onChange={(e) => form.setData('pin', e.target.value.replace(/\D/g, ''))}
                                    className="erp-input pl-8"
                                    required
                                />
                            </div>
                            <p className="text-[10px] text-slate-500 mt-1">{__('PIN initial : 1234 (4 à 6 chiffres).')}</p>
                            {form.errors.pin && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.pin}</p>}
                        </div>

                        <div>
                            <label className="erp-label">{__('Rôle Système *')}</label>
                            <select
                                value={form.data.role}
                                onChange={(e) => handleRoleChange(e.target.value)}
                                className="erp-input font-semibold"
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
                            {form.errors.role && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.role}</p>}
                        </div>
                    </div>

                    {/* RANG HIÉRARCHIQUE DU POSTE (TITULAIRE / ADJOINT) POUR LES APPROBATEURS */}
                    {supportsDelegation && (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
                            <div className="flex items-center gap-2">
                                <UserCheck className="w-4 h-4 text-primary" />
                                <span className="font-semibold text-slate-900 text-xs">
                                    {__("Niveau dans le poste d'approbation (Délégation de signature)")}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label
                                    className={`p-3 rounded border cursor-pointer transition-colors flex items-start gap-2.5 ${
                                        form.data.position_rank === 'titulaire'
                                            ? 'bg-white border-primary ring-1 ring-primary/20'
                                            : 'bg-white/60 border-slate-200 hover:bg-white'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="position_rank"
                                        value="titulaire"
                                        checked={form.data.position_rank === 'titulaire'}
                                        onChange={() => form.setData('position_rank', 'titulaire')}
                                        className="mt-0.5 text-primary"
                                    />
                                    <div>
                                        <span className="font-semibold text-slate-900 block">{__('Titulaire')}</span>
                                        <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                            {__("Reçoit les réquisitions par défaut et peut déléguer sa signature à un adjoint en cas d'absence.")}
                                        </span>
                                    </div>
                                </label>

                                <label
                                    className={`p-3 rounded border cursor-pointer transition-colors flex items-start gap-2.5 ${
                                        form.data.position_rank === 'adjoint'
                                            ? 'bg-white border-primary ring-1 ring-primary/20'
                                            : 'bg-white/60 border-slate-200 hover:bg-white'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="position_rank"
                                        value="adjoint"
                                        checked={form.data.position_rank === 'adjoint'}
                                        onChange={() => form.setData('position_rank', 'adjoint')}
                                        className="mt-0.5 text-primary"
                                    />
                                    <div>
                                        <span className="font-semibold text-slate-900 block">{__('Adjoint / Assistant')}</span>
                                        <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                            {__("N'approuve les réquisitions que lorsque le Titulaire lui a activé une délégation de signature.")}
                                        </span>
                                    </div>
                                </label>
                            </div>
                        </div>
                    )}

                    {/* BLOC D'AFFECTATION DYNAMIQUE SELON LE RÔLE */}
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                        {isCoordinator ? (
                            <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-md space-y-3">
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-semibold text-slate-900 text-xs">
                                            {__('Affectation exclusive à un Site Opérationnel')}
                                        </h3>
                                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                                            {__('Un coordinateur est rattaché uniquement à un site et accède aux projets associés.')}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <label className="erp-label">{__('Site Opérationnel géré par le Coordinateur *')}</label>
                                    {sites.length === 0 ? (
                                        <div className="p-2.5 bg-red-50 border border-red-200 rounded text-[11px] text-red-700 font-medium">
                                            {__('Aucun site opérationnel enregistré.')}
                                        </div>
                                    ) : (
                                        <select
                                            value={form.data.site_id}
                                            onChange={(e) => form.setData('site_id', e.target.value)}
                                            className="erp-input font-medium"
                                            required
                                        >
                                            <option value="">{__('— Sélectionner un site —')}</option>
                                            {sites.map((s) => (
                                                <option key={s.id} value={s.id}>{s.name}</option>
                                            ))}
                                        </select>
                                    )}
                                    {form.errors.site_id && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.site_id}</p>}
                                </div>
                            </div>
                        ) : isDso ? (
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-4">
                                <div className="flex items-start gap-2">
                                    <HeartHandshake className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-semibold text-slate-900 text-xs">
                                            {__('Affectation DSO (Assistant Social — Multi-projets)')}
                                        </h3>
                                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                                            {__("Affecté à un projet principal, avec possibilité de soumettre des réquisitions sur d'autres projets sociaux autorisés.")}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="erp-label">{__("Projet Principal d'Affectation *")}</label>
                                        <select
                                            value={form.data.project_id}
                                            onChange={(e) => handlePrimaryDsoProjectChange(e.target.value)}
                                            className="erp-input font-medium"
                                            required
                                        >
                                            <option value="">{__('— Sélectionner le projet principal —')}</option>
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>{p.name}</option>
                                            ))}
                                        </select>
                                        {form.errors.project_id && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.project_id}</p>}
                                    </div>

                                    <div>
                                        <label className="erp-label">{__('Site de Rattachement (Optionnel)')}</label>
                                        <select
                                            value={form.data.site_id}
                                            onChange={(e) => form.setData('site_id', e.target.value)}
                                            className="erp-input"
                                        >
                                            <option value="">{__('Aucun site spécifique')}</option>
                                            {sites.map((s) => (
                                                <option key={s.id} value={s.id}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="erp-label">{__('Projets autorisés pour ses réquisitions sociales')}</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {projects.map((proj) => {
                                            const isPrimary = proj.id === form.data.project_id;
                                            const checked = isPrimary || form.data.authorized_project_ids.includes(proj.id);
                                            return (
                                                <label
                                                    key={proj.id}
                                                    className={`flex items-center justify-between p-2 rounded border cursor-pointer transition-colors ${
                                                        checked ? 'bg-white border-primary text-primary font-medium' : 'bg-white/60 border-slate-200 text-slate-700'
                                                    }`}
                                                >
                                                    <span className="flex items-center gap-2 truncate">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            disabled={isPrimary}
                                                            onChange={() => toggleAuthorizedProject(proj.id)}
                                                            className="rounded border-slate-300 text-primary"
                                                        />
                                                        <span className="text-[11px] truncate">{proj.name}</span>
                                                    </span>
                                                    {isPrimary && (
                                                        <span className="text-[9.5px] bg-primary-soft text-primary px-1.5 py-0.5 rounded font-medium">
                                                            {__('Principal')}
                                                        </span>
                                                    )}
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        ) : isProjectManager ? (
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                                <div className="flex items-start gap-2">
                                    <FolderKanban className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-semibold text-slate-900 text-xs">
                                            {__('Affectation à un Projet Institutionnel')}
                                        </h3>
                                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                                            {__('Le Manager de Projet (Titulaire ou Adjoint) supervise les réquisitions de son projet.')}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <label className="erp-label">{__('Projet de Rattachement *')}</label>
                                    <select
                                        value={form.data.project_id}
                                        onChange={(e) => form.setData('project_id', e.target.value)}
                                        className="erp-input font-medium"
                                        required
                                    >
                                        <option value="">{__('— Sélectionner un projet —')}</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>{p.name}</option>
                                        ))}
                                    </select>
                                    {form.errors.project_id && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.project_id}</p>}
                                </div>
                            </div>
                        ) : isAdminManager ? (
                            <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-md space-y-3">
                                <div className="flex items-start gap-2">
                                    <FolderKanban className="w-4 h-4 text-[#04326D] shrink-0 mt-0.5" />
                                    <div>
                                        <h3 className="font-semibold text-slate-900 text-xs">
                                            Double rôle PAM + Manager de Projet (Optionnel — ex : Oussama Mizibora)
                                        </h3>
                                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                                            Si vous sélectionnez un projet ici, la PAM assurera également le rôle de Manager de ce projet (validation conjointe MP + PAM puis envoi aux Finances, et création des Payment Requests Service).
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="erp-label">Projet géré en double rôle (MP + PAM)</label>
                                        <select
                                            value={form.data.project_id}
                                            onChange={(e) => form.setData('project_id', e.target.value)}
                                            className="erp-input font-medium"
                                        >
                                            <option value="">— Aucun projet spécifique (PAM uniquement) —</option>
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>{p.name}</option>
                                            ))}
                                        </select>
                                        {form.errors.project_id && <p className="text-[10.5px] text-red-600 mt-1">{form.errors.project_id}</p>}
                                    </div>

                                    <div>
                                        <label className="erp-label">{__('Site Opérationnel (Optionnel)')}</label>
                                        <select
                                            value={form.data.site_id}
                                            onChange={(e) => form.setData('site_id', e.target.value)}
                                            className="erp-input"
                                        >
                                            <option value="">{__('Aucun site spécifique')}</option>
                                            {sites.map((s) => (
                                                <option key={s.id} value={s.id}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="erp-label">{__('Projet de Rattachement')}</label>
                                    <select
                                        value={form.data.project_id}
                                        onChange={(e) => form.setData('project_id', e.target.value)}
                                        className="erp-input"
                                    >
                                        <option value="">{__('Aucun projet spécifique')}</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>{p.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="erp-label">{__('Site Opérationnel')}</label>
                                    <select
                                        value={form.data.site_id}
                                        onChange={(e) => form.setData('site_id', e.target.value)}
                                        className="erp-input"
                                    >
                                        <option value="">{__('Aucun site spécifique')}</option>
                                        {sites.map((s) => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>

                    {isAdminManager && (
                        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded space-y-1.5">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_director_interim}
                                    onChange={(e) => form.setData('is_director_interim', e.target.checked)}
                                    className="rounded border-emerald-600 text-emerald-700 w-4 h-4"
                                />
                                <span className="font-semibold text-emerald-950 text-xs flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                                    {__('Habiliter comme Intérimaire permanent de la Direction Générale (P.O.)')}
                                </span>
                            </label>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                        <Link href={route('admin.users.index')} className="erp-btn-secondary">
                            {__('Annuler')}
                        </Link>
                        <button type="submit" disabled={form.processing} className="erp-btn-primary">
                            <UserPlus className="w-4 h-4" />
                            <span>{__("Créer l'Utilisateur")}</span>
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}