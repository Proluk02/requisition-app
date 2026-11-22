<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Site;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Spatie\Permission\Models\Role;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $this->authorize('viewAny', User::class);

        $users = User::query()
            ->with(['project:id,name', 'authorizedProjects:id,name', 'site:id,name', 'roles:id,name', 'delegatedTo:id,name'])
            ->when($request->search, function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($request->role, fn ($query, $role) => $query->where('role', $role))
            ->when($request->status, fn ($query, $status) => $query->where('status', $status))
            ->when($request->project_id, function ($query, $projectId) {
                $query->where(function ($q) use ($projectId) {
                    $q->where('project_id', $projectId)
                        ->orWhereHas('authorizedProjects', fn ($sub) => $sub->where('projects.id', $projectId));
                });
            })
            ->when($request->site_id, fn ($query, $siteId) => $query->where('site_id', $siteId))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Admin/Users/Index', [
            'users' => $users,
            'filters' => $request->only(['search', 'role', 'status', 'project_id', 'site_id']),
            'roles' => Role::where('name', '!=', 'cashier')->orderBy('name')->get(['id', 'name']),
            'projects' => Project::orderBy('name')->get(['id', 'name']),
            'sites' => Site::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function create()
    {
        $this->authorize('create', User::class);

        return Inertia::render('Admin/Users/Create', [
            'projects' => Project::orderBy('name')->get(['id', 'name']),
            'sites' => Site::orderBy('name')->get(['id', 'name']),
            'roles' => Role::where('name', '!=', 'cashier')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorize('create', User::class);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'pin' => ['required', 'string', 'digits_between:4,6'],
            'role' => ['required', 'string', Rule::exists('roles', 'name')->where(fn ($q) => $q->where('name', '!=', 'cashier'))],
            'position_rank' => ['nullable', 'in:titulaire,adjoint'],
            'status' => ['required', 'in:active,inactive'],
            'project_id' => ['nullable', 'required_if:role,project_manager,dso', 'exists:projects,id'],
            'site_id' => ['nullable', 'required_if:role,coordinator', 'exists:sites,id'],
            'is_director_interim' => ['sometimes', 'boolean'],
            'authorized_project_ids' => ['nullable', 'array'],
            'authorized_project_ids.*' => ['exists:projects,id'],
        ], [
            'site_id.required_if' => 'Veuillez obligatoirement affecter un site opérationnel au coordinateur.',
            'project_id.required_if' => 'Veuillez obligatoirement affecter un projet principal à ce rôle.',
        ]);

        if ($data['role'] === 'coordinator') {
            $data['project_id'] = null;
        } elseif ($data['role'] === 'project_manager') {
            $data['site_id'] = null;
        }

        $isInterim = $data['role'] === 'admin_manager' && $request->boolean('is_director_interim');
        $positionRank = User::roleSupportsDelegation($data['role'])
            ? ($data['position_rank'] ?? 'titulaire')
            : 'titulaire';

        DB::transaction(function () use ($data, $isInterim, $positionRank) {
            $user = User::create([
                'name' => $data['name'],
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
                'signature_pin' => Hash::make($data['pin']),
                'pin_set_at' => now(),
                'role' => $data['role'],
                'position_rank' => $positionRank,
                'project_id' => $data['project_id'] ?? null,
                'site_id' => $data['site_id'] ?? null,
                'is_director_interim' => $isInterim,
                'status' => $data['status'],
            ]);

            $user->assignRole($data['role']);

            if ($data['role'] === 'dso') {
                $projectIds = collect($data['authorized_project_ids'] ?? [])
                    ->when(! empty($data['project_id']), fn ($c) => $c->push($data['project_id']))
                    ->unique()
                    ->values()
                    ->all();
                $user->authorizedProjects()->sync($projectIds);
            }
        });

        return redirect()->route('admin.users.index')
            ->with('success', 'Utilisateur créé avec succès.');
    }

    public function edit(User $user)
    {
        $this->authorize('update', $user);

        $user->load('authorizedProjects:id');

        return Inertia::render('Admin/Users/Edit', [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'position_rank' => $user->position_rank ?? 'titulaire',
                'status' => $user->status,
                'project_id' => $user->project_id,
                'site_id' => $user->site_id,
                'is_director_interim' => (bool) $user->is_director_interim,
                'authorized_project_ids' => $user->authorizedProjects->pluck('id')->all(),
            ],
            'projects' => Project::orderBy('name')->get(['id', 'name']),
            'sites' => Site::orderBy('name')->get(['id', 'name']),
            'roles' => Role::where('name', '!=', 'cashier')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, User $user)
    {
        $this->authorize('update', $user);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email,'.$user->id],
            'password' => ['nullable', 'string', 'min:8'],
            'role' => ['required', 'string', Rule::exists('roles', 'name')->where(fn ($q) => $q->where('name', '!=', 'cashier'))],
            'position_rank' => ['nullable', 'in:titulaire,adjoint'],
            'status' => ['required', 'in:active,inactive'],
            'project_id' => ['nullable', 'required_if:role,project_manager,dso', 'exists:projects,id'],
            'site_id' => ['nullable', 'required_if:role,coordinator', 'exists:sites,id'],
            'is_director_interim' => ['sometimes', 'boolean'],
            'authorized_project_ids' => ['nullable', 'array'],
            'authorized_project_ids.*' => ['exists:projects,id'],
        ], [
            'site_id.required_if' => 'Veuillez obligatoirement affecter un site opérationnel au coordinateur.',
            'project_id.required_if' => 'Veuillez obligatoirement affecter un projet principal à ce rôle.',
        ]);

        if ($data['role'] === 'coordinator') {
            $data['project_id'] = null;
        } elseif ($data['role'] === 'project_manager') {
            $data['site_id'] = null;
        }

        $isInterim = $data['role'] === 'admin_manager' && $request->boolean('is_director_interim');
        $positionRank = User::roleSupportsDelegation($data['role'])
            ? ($data['position_rank'] ?? 'titulaire')
            : 'titulaire';

        DB::transaction(function () use ($data, $user, $isInterim, $positionRank) {
            $updateData = [
                'name' => $data['name'],
                'email' => $data['email'],
                'role' => $data['role'],
                'position_rank' => $positionRank,
                'project_id' => $data['project_id'] ?? null,
                'site_id' => $data['site_id'] ?? null,
                'is_director_interim' => $isInterim,
                'status' => $data['status'],
            ];

            // Si changement de rôle ou passage à Adjoint, on réinitialise une éventuelle délégation sortante
            if ($user->role !== $data['role'] || $positionRank !== 'titulaire') {
                $updateData['delegated_to_user_id'] = null;
                $updateData['delegated_at'] = null;
                $updateData['delegation_note'] = null;
            }

            if (! empty($data['password'])) {
                $updateData['password'] = Hash::make($data['password']);
            }

            $user->update($updateData);
            $user->syncRoles([$data['role']]);

            if ($data['role'] === 'dso') {
                $projectIds = collect($data['authorized_project_ids'] ?? [])
                    ->when(! empty($data['project_id']), fn ($c) => $c->push($data['project_id']))
                    ->unique()
                    ->values()
                    ->all();
                $user->authorizedProjects()->sync($projectIds);
            } else {
                $user->authorizedProjects()->detach();
            }
        });

        return redirect()->route('admin.users.index')
            ->with('success', 'Utilisateur mis à jour avec succès.');
    }

    public function toggleStatus(User $user)
    {
        $this->authorize('toggleStatus', $user);

        $user->update([
            'status' => $user->status === 'active' ? 'inactive' : 'active',
        ]);

        return back()->with('success', $user->status === 'active'
            ? 'Utilisateur activé.'
            : 'Utilisateur désactivé.');
    }

    public function destroy(User $user)
    {
        $this->authorize('delete', $user);

        if ($user->requisitions()->exists() || $user->signatures()->exists()) {
            return back()->with('error', 'Suppression impossible : cet utilisateur possède un historique financier auditable.');
        }

        $user->authorizedProjects()->detach();
        $user->delete();

        return back()->with('success', 'Utilisateur supprimé avec succès.');
    }
}