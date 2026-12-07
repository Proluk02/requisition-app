<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasFactory, HasRoles, HasUuids, Notifiable;

    public $incrementing = false;

    protected $keyType = 'string';

    public const UNASSIGNED_ROLES = ['admin', 'director', 'finance', 'admin_manager', 'purchaser'];

    public const SITE_ASSIGNED_ROLES = ['coordinator'];

    public const APPROVER_ROLES = ['project_manager', 'finance', 'admin_manager', 'director', 'purchaser'];

    protected $fillable = [
        'name',
        'first_name',
        'last_name',
        'email',
        'password',
        'signature_pin',
        'pin_set_at',
        'is_director_interim',
        'position_rank',
        'delegated_to_user_id',
        'delegated_at',
        'delegation_note',
        'project_id',
        'site_id',
        'role',
        'status',
        'google_id',
        'avatar',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'signature_pin',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'signature_pin' => 'hashed',
            'pin_set_at' => 'datetime',
            'last_login_at' => 'datetime',
            'delegated_at' => 'datetime',
            'is_director_interim' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function authorizedProjects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'project_user')->withTimestamps();
    }

    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }

    public function delegatedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'delegated_to_user_id');
    }

    public function delegatedFrom(): HasMany
    {
        return $this->hasMany(User::class, 'delegated_to_user_id');
    }

    public function requisitions(): HasMany
    {
        return $this->hasMany(Requisition::class);
    }

    public function signatures(): HasMany
    {
        return $this->hasMany(RequisitionSignature::class);
    }

    public function accessibleProjects(): Collection
    {
        if ($this->hasRole('coordinator')) {
            return $this->site_id && $this->site
                ? $this->site->projects()->orderBy('name')->get(['projects.id', 'name', 'full_name'])
                : collect();
        }

        if ($this->hasRole('dso')) {
            $projects = $this->authorizedProjects()
                ->orderBy('name')
                ->get(['projects.id', 'name', 'full_name']);

            if ($this->project_id && $this->project) {
                $projects->prepend($this->project);
            }

            return $projects->unique('id')->sortBy('name')->values();
        }

        if ($this->hasRole('project_manager')) {
            return $this->project_id
                ? Project::where('id', $this->project_id)->get(['id', 'name', 'full_name'])
                : collect();
        }

        if ($pamProjectId = $this->managedPamProjectId()) {
            return Project::where('id', $pamProjectId)->get(['id', 'name', 'full_name']);
        }

        return Project::orderBy('name')->get(['id', 'name', 'full_name']);
    }

    public function accessibleProjectIds(): array
    {
        return $this->accessibleProjects()
            ->pluck('id')
            ->map(fn ($id) => (string) $id)
            ->all();
    }

    public static function roleRequiresSite(?string $role): bool
    {
        return in_array($role, self::SITE_ASSIGNED_ROLES, true);
    }

    public static function roleRequiresProject(?string $role): bool
    {
        return ! in_array($role, [...self::UNASSIGNED_ROLES, ...self::SITE_ASSIGNED_ROLES], true);
    }

    public static function roleSupportsDelegation(?string $role): bool
    {
        return in_array($role, self::APPROVER_ROLES, true);
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    public function hasSignaturePin(): bool
    {
        return ! empty($this->signature_pin);
    }

    public function isTitulaire(): bool
    {
        return ($this->position_rank ?? 'titulaire') === 'titulaire';
    }

    public function isAdjoint(): bool
    {
        return $this->position_rank === 'adjoint';
    }

    /**
     * Retourne l'ID du projet géré en tant que double rôle PAM + Project Manager (ex : Oussama Mizibora),
     * soit directement par le titulaire PAM, soit par son adjoint en cas de délégation active.
     */
    public function managedPamProjectId(): ?string
    {
        if (! $this->isActive()) {
            return null;
        }

        $isPamRole = $this->hasRole('admin_manager') || $this->role === 'admin_manager';

        if ($isPamRole && $this->isTitulaire() && empty($this->delegated_to_user_id) && ! empty($this->project_id)) {
            return (string) $this->project_id;
        }

        $pamSource = $this->delegationSourceForRole('admin_manager');
        if ($pamSource && ! empty($pamSource->project_id)) {
            return (string) $pamSource->project_id;
        }

        return null;
    }

    public function canActAsRole(string $role, ?string $projectId = null): bool
    {
        if (! $this->isActive()) {
            return false;
        }

        // Un PAM affecté à un projet spécifique (ex: Oussama Mizibora) agit également comme Manager de ce projet
        if ($role === 'project_manager' && $projectId !== null && $this->managedPamProjectId() === (string) $projectId) {
            return true;
        }

        $hasTargetRole = $this->hasRole($role) || $this->role === $role;

        if ($hasTargetRole) {
            if ($role === 'project_manager' && $projectId !== null && (string) $this->project_id !== (string) $projectId) {
                return false;
            }

            if ($this->isTitulaire()) {
                return empty($this->delegated_to_user_id);
            }

            return self::query()
                ->where('status', 'active')
                ->where('position_rank', 'titulaire')
                ->where('delegated_to_user_id', $this->id)
                ->where(function ($q) use ($role) {
                    $q->where('role', $role)->orWhereHas('roles', fn ($r) => $r->where('name', $role));
                })
                ->when($role === 'project_manager' && $projectId !== null, fn ($q) => $q->where('project_id', $projectId))
                ->exists();
        }

        if ($role === 'director') {
            return self::query()
                ->where('status', 'active')
                ->where('position_rank', 'titulaire')
                ->where('delegated_to_user_id', $this->id)
                ->where(function ($q) {
                    $q->where('role', 'director')->orWhereHas('roles', fn ($r) => $r->where('name', 'director'));
                })
                ->exists();
        }

        return false;
    }

    public function delegationSourceForRole(string $role, ?string $projectId = null): ?User
    {
        $source = self::query()
            ->where('status', 'active')
            ->where('position_rank', 'titulaire')
            ->where('delegated_to_user_id', $this->id)
            ->where(function ($q) use ($role) {
                $q->where('role', $role)->orWhereHas('roles', fn ($r) => $r->where('name', $role));
            })
            ->when($role === 'project_manager' && $projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->first();

        if ($source || $role !== 'project_manager' || $projectId === null) {
            return $source;
        }

        return self::query()
            ->where('status', 'active')
            ->where('position_rank', 'titulaire')
            ->where('delegated_to_user_id', $this->id)
            ->where('project_id', $projectId)
            ->where(function ($q) {
                $q->where('role', 'admin_manager')->orWhereHas('roles', fn ($r) => $r->where('name', 'admin_manager'));
            })
            ->first();
    }

    public function canApproveAsDirector(): bool
    {
        if ($this->canActAsRole('director')) {
            return true;
        }

        if (($this->hasRole('admin_manager') || $this->role === 'admin_manager') && (bool) $this->is_director_interim) {
            return true;
        }

        return false;
    }

    public static function activeValidatorsFor(string $role, ?string $projectId = null): Collection
    {
        $titulaires = self::role($role)
            ->where('status', 'active')
            ->where(function ($q) {
                $q->where('position_rank', 'titulaire')->orWhereNull('position_rank');
            })
            ->when($projectId !== null && $role === 'project_manager', fn ($q) => $q->where('project_id', $projectId))
            ->with('delegatedTo')
            ->get();

        if ($role === 'project_manager' && $projectId !== null) {
            $pamManagers = self::role('admin_manager')
                ->where('status', 'active')
                ->where('project_id', $projectId)
                ->where(function ($q) {
                    $q->where('position_rank', 'titulaire')->orWhereNull('position_rank');
                })
                ->with('delegatedTo')
                ->get();

            $titulaires = $titulaires->merge($pamManagers);
        }

        $active = collect();

        foreach ($titulaires as $titulaire) {
            if ($titulaire->delegated_to_user_id && $titulaire->delegatedTo && $titulaire->delegatedTo->isActive()) {
                $active->push($titulaire->delegatedTo);
            } else {
                $active->push($titulaire);
            }
        }

        if ($active->isEmpty() && $role === 'project_manager' && $projectId !== null) {
            return self::role('project_manager')->where('status', 'active')->get();
        }

        return $active->unique('id')->values();
    }

    public function availableDelegates(): Collection
    {
        if (! $this->isTitulaire() || ! self::roleSupportsDelegation($this->role)) {
            return collect();
        }

        $role = $this->role;

        return self::query()
            ->where('status', 'active')
            ->where('id', '!=', $this->id)
            ->where(function ($q) use ($role) {
                $q->where(function ($sub) use ($role) {
                    $sub->where('position_rank', 'adjoint')
                        ->where(function ($r) use ($role) {
                            $r->where('role', $role)->orWhereHas('roles', fn ($sp) => $sp->where('name', $role));
                        });
                });

                if ($role === 'director') {
                    $q->orWhere(function ($sub) {
                        $sub->where('is_director_interim', true)
                            ->where(function ($r) {
                                $r->where('role', 'admin_manager')->orWhereHas('roles', fn ($sp) => $sp->where('name', 'admin_manager'));
                            });
                    });
                }
            })
            ->when($role === 'project_manager', fn ($q) => $q->where('project_id', $this->project_id))
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'position_rank']);
    }
}