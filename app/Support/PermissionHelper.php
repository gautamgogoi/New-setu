<?php

namespace App\Support;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PermissionHelper
{
    /**
     * Resolve a role by slug, creating it on the fly when it does not exist yet.
     */
    public static function resolveRole(string $slug, ?string $label = null): Role
    {
        $role = Role::where('slug', $slug)->first();

        if ($role) {
            return $role;
        }

        $defaults = PermissionRegistry::roleDefaults()[$slug] ?? [];

        return Role::create([
            'name' => Str::of($slug)->replace('_', ' ')->title()->value(),
            'slug' => $slug,
            'label' => $label ?? Str::of($slug)->replace('_', ' ')->title()->value(),
            'default_permissions' => $defaults ? json_encode($defaults) : null,
            'is_system' => true,
        ]);
    }

    /**
     * Sync a list of permission names onto a user (user_permissions).
     *
     * @param  array<int, string>  $names
     */
    public static function syncUserPermissions(User $user, array $names): void
    {
        $names = array_values(array_unique(array_filter($names)));

        if ($names === []) {
            return;
        }

        $ids = Permission::whereIn('name', $names)->pluck('id')->all();

        DB::table('user_permissions')->where('user_id', $user->id)->delete();

        foreach ($ids as $permissionId) {
            DB::table('user_permissions')->insert([
                'user_id' => $user->id,
                'permission_id' => $permissionId,
            ]);
        }
    }

    /**
     * @return array<int, string>
     */
    public static function namesForUser(User $user): array
    {
        return $user->permissions()->pluck('name')->all();
    }
}
