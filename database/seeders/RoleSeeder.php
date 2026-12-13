<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Support\PermissionRegistry;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'Super Admin', 'slug' => 'super_admin', 'label' => 'Super Admin', 'description' => 'Unrestricted access to every module, configuration and ledger.'],
            ['name' => 'Admin / Staff', 'slug' => 'admin_staff', 'label' => 'Admin / Staff', 'description' => 'Back-office operations staff with configurable permissions.'],
            ['name' => 'Finance Manager', 'slug' => 'finance_manager', 'label' => 'Finance Manager', 'description' => 'Wallets, commission approvals, payouts and financial reporting.'],
            ['name' => 'Relationship Manager', 'slug' => 'relationship_manager', 'label' => 'Relationship Manager', 'description' => 'Application review, document verification and disbursement capture.'],
            ['name' => 'Master Distributor', 'slug' => 'master_distributor', 'label' => 'Master Distributor', 'description' => 'Top of the partner network hierarchy.'],
            ['name' => 'Distributor', 'slug' => 'distributor', 'label' => 'Distributor', 'description' => 'Mid-level network operator.'],
            ['name' => 'Field Agent', 'slug' => 'field_agent', 'label' => 'Field Agent', 'description' => 'Onboards and supports retail partners on the ground.'],
            ['name' => 'Retail Partner', 'slug' => 'retail_partner', 'label' => 'Retail Partner', 'description' => 'CSC centre, banking point or retail service centre owner.'],
            ['name' => 'Customer', 'slug' => 'customer', 'label' => 'Customer', 'description' => 'Public customer with an application and a tracking account.'],
        ];

        foreach ($roles as $role) {
            Role::updateOrCreate(['slug' => $role['slug']], $role + ['is_system' => true]);
        }

        foreach (PermissionRegistry::flat() as $permission) {
            Permission::updateOrCreate(
                ['name' => $permission['name']],
                ['group' => $permission['group'], 'label' => $permission['label']],
            );
        }

        $defaults = PermissionRegistry::roleDefaults();
        $forbidden = PermissionRegistry::forbiddenFor();

        foreach ($defaults as $slug => $permissions) {
            $role = Role::where('slug', $slug)->first();

            if (! $role) {
                continue;
            }

            $ids = Permission::whereIn('name', $permissions)->pluck('id')->all();
            $role->permissions()->syncWithoutDetaching($ids);

            // The defaults only ever add permissions, so a role that was
            // granted extra permissions earlier keeps them. The forbidden
            // list is the corrective and is always enforced.
            $forbiddenIds = Permission::whereIn('name', $forbidden[$slug] ?? [])->pluck('id')->all();

            if ($forbiddenIds !== []) {
                $role->permissions()->detach($forbiddenIds);
            }
        }
    }
}
