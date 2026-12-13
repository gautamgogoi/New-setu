<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'uid', 'name', 'email', 'mobile', 'password', 'status', 'role_id',
        'state', 'district', 'avatar_path', 'email_verified_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'user_permissions');
    }

    public function partner(): ?Partner
    {
        return Partner::where('user_id', $this->id)->first();
    }

    public function fieldAgent(): ?FieldAgent
    {
        return FieldAgent::where('user_id', $this->id)->first();
    }

    public function employee(): ?Employee
    {
        return Employee::where('user_id', $this->id)->first();
    }

    public function relationshipManager(): ?RelationshipManager
    {
        return RelationshipManager::where('user_id', $this->id)->first();
    }

    public function hasRole(string ...$slugs): bool
    {
        $role = $this->role;

        if (! $role) {
            return false;
        }

        if ($role->slug === 'super_admin') {
            return true;
        }

        return in_array($role->slug, $slugs, true);
    }

    public function hasPermission(string $permission): bool
    {
        $role = $this->role;

        if ($role && $role->slug === 'super_admin') {
            return true;
        }

        if ($this->permissions()->where('name', $permission)->exists()) {
            return true;
        }

        if (! $role) {
            return false;
        }

        return $role->permissions()->where('name', $permission)->exists();
    }
}
