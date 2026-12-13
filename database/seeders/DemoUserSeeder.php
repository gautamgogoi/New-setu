<?php

namespace Database\Seeders;

use App\Models\Employee;
use App\Models\Partner;
use App\Models\RelationshipManager;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class DemoUserSeeder extends Seeder
{
    private ?\App\Models\FieldAgent $agent = null;

    private ?\App\Models\MasterDistributor $master = null;

    public function run(): void
    {
        // Demo identities use published credentials and must never be seeded on a live server.
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $roles = Role::whereIn('slug', ['super_admin', 'admin_staff', 'finance_manager', 'relationship_manager', 'field_agent', 'retail_partner', 'master_distributor'])->pluck('id', 'slug');

        $users = [
            ['uid' => 'SS-USR-000001', 'name' => 'Super Admin', 'email' => 'admin@setuserve.in', 'mobile' => '9000000001', 'role' => 'super_admin'],
            ['uid' => 'SS-USR-000002', 'name' => 'Back Office Staff', 'email' => 'staff@setuserve.in', 'mobile' => '9000000002', 'role' => 'admin_staff'],
            ['uid' => 'SS-USR-000003', 'name' => 'Finance Manager', 'email' => 'finance@setuserve.in', 'mobile' => '9000000003', 'role' => 'finance_manager'],
            ['uid' => 'SS-USR-000004', 'name' => 'Relationship Manager', 'email' => 'rm@setuserve.in', 'mobile' => '9000000004', 'role' => 'relationship_manager'],
            ['uid' => 'SS-USR-000005', 'name' => 'Field Agent', 'email' => 'agent@setuserve.in', 'mobile' => '9000000005', 'role' => 'field_agent'],
            ['uid' => 'SS-USR-000006', 'name' => 'Retail Partner', 'email' => 'partner@setuserve.in', 'mobile' => '9000000006', 'role' => 'retail_partner'],
            ['uid' => 'SS-USR-000007', 'name' => 'Master Distributor', 'email' => 'master@setuserve.in', 'mobile' => '9000000007', 'role' => 'master_distributor'],
        ];

        foreach ($users as $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'uid' => $data['uid'],
                    'name' => $data['name'],
                    'mobile' => $data['mobile'],
                    'password' => 'SetuServe@2026',
                    'status' => 'active',
                    'role_id' => $roles[$data['role']] ?? null,
                    'email_verified_at' => now(),
                ],
            );

            if ($data['role'] === 'admin_staff') {
                Employee::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'employee_code' => 'SS-EMP-2026-00001',
                        'department' => 'Operations',
                        'designation' => 'Operations Executive',
                        'status' => 'active',
                        'joining_date' => now()->subMonths(6)->toDateString(),
                    ],
                );
            }

            if ($data['role'] === 'relationship_manager') {
                RelationshipManager::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'rm_code' => 'SS-RM-2026-00001',
                        'workload_limit' => 50,
                        'status' => 'active',
                    ],
                );
            }

            if ($data['role'] === 'field_agent') {
                $agent = \App\Models\FieldAgent::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'agent_code' => 'SS-AGT-2026-00001',
                        'assigned_area' => 'Nagpur Urban',
                        'state' => 'Maharashtra',
                        'district' => 'Nagpur',
                        'email' => 'agent@setuserve.in',
                        'mobile' => '9000000005',
                        'joining_date' => now()->subMonths(8)->toDateString(),
                        'kyc_status' => 'verified',
                        'status' => 'active',
                    ],
                );

                $this->agent = $agent;
            }

            if ($data['role'] === 'retail_partner') {
                $partner = Partner::updateOrCreate(
                    ['partner_code' => 'SS-PTR-2026-00001'],
                    [
                        'user_id' => $user->id,
                        'centre_code' => 'SS-CTR-2026-00001',
                        'business_name' => 'Sai Digital Seva Kendra',
                        'owner_name' => 'Retail Partner',
                        'mobile' => '9000000006',
                        'email' => 'partner@setuserve.in',
                        'centre_type' => 'Digital Seva Kendra',
                        'state' => 'Maharashtra',
                        'district' => 'Nagpur',
                        'pincode' => '440001',
                        'address' => 'Main Road, Nagpur',
                        'bank_name' => 'Demo Bank',
                        'bank_account_number' => '000123456789',
                        'bank_account_name' => 'Sai Digital Seva Kendra',
                        'bank_ifsc' => 'DEMO0000123',
                        'kyc_status' => 'verified',
                        'bank_status' => 'verified',
                        'status' => 'approved',
                        'approved_at' => now(),
                    ],
                );

                \App\Models\Centre::updateOrCreate(
                    ['partner_id' => $partner->id, 'name' => 'Sai Digital Seva Kendra'],
                    [
                        'type' => 'Digital Seva Kendra',
                        'state' => 'Maharashtra',
                        'district' => 'Nagpur',
                        'pincode' => '440001',
                        'address' => 'Main Road, Nagpur',
                        'is_primary' => true,
                    ],
                );
            }

            if ($data['role'] === 'master_distributor') {
                $master = \App\Models\MasterDistributor::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'name' => 'Master Distributor',
                        'mobile' => '9000000007',
                        'email' => 'master@setuserve.in',
                        'state' => 'Maharashtra',
                        'district' => 'Nagpur',
                        'status' => 'approved',
                    ],
                );

                $this->master = $master;
            }
        }

        $this->wireNetwork();
    }

    /**
     * Wires the demo network: Master Distributor -> Distributor -> Field Agent
     * -> Retail Partner, so commission distribution has a complete chain.
     */
    private function wireNetwork(): void
    {
        $master = $this->master ?? \App\Models\MasterDistributor::first();

        if (! $master) {
            return;
        }

        $distributor = \App\Models\Distributor::updateOrCreate(
            ['name' => 'Sakshi Distributors'],
            [
                'master_distributor_id' => $master->id,
                'mobile' => '9000000008',
                'email' => 'distributor@setuserve.in',
                'state' => 'Maharashtra',
                'district' => 'Nagpur',
                'status' => 'approved',
            ],
        );

        $agent = $this->agent ?? \App\Models\FieldAgent::first();

        if ($agent) {
            $agent->forceFill([
                'distributor_id' => $distributor->id,
                'master_distributor_id' => $master->id,
            ])->save();
        }

        $partner = \App\Models\Partner::first();

        if ($partner) {
            $partner->forceFill([
                'distributor_id' => $distributor->id,
                'master_distributor_id' => $master->id,
                'field_agent_id' => $agent?->id,
            ])->save();
        }
    }
}
