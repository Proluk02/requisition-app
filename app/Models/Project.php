<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'name',
        'full_name',
        'description',
    ];

    public function sites(): BelongsToMany
    {
        return $this->belongsToMany(Site::class, 'project_site');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function authorizedUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_user')->withTimestamps();
    }

    public function requisitions(): HasMany
    {
        return $this->hasMany(Requisition::class);
    }

    public function budgetLines(): HasMany
    {
        return $this->hasMany(BudgetLine::class);
    }

    /**
     * Indique si ce projet est géré directement par le PAM (double rôle PAM + Manager de Projet, ex : Oussama Mizibora).
     */
    public function isManagedByPam(): bool
    {
        return User::query()
            ->where('status', 'active')
            ->where('project_id', $this->id)
            ->where(function ($q) {
                $q->where('role', 'admin_manager')
                    ->orWhereHas('roles', fn ($r) => $r->where('name', 'admin_manager'));
            })
            ->exists();
    }
}