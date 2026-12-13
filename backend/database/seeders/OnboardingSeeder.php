<?php

namespace Database\Seeders;

use App\Models\CentreCategory;
use App\Models\FieldAgentIncentiveConfig;
use App\Support\CodeGenerator;
use Illuminate\Database\Seeder;

/**
 * Reference data for the field agent / centre onboarding module.
 *
 * These are development and demonstration records only. The production
 * categories and incentive rates are administered from the Super Admin
 * control panel, never hard coded.
 */
class OnboardingSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'CSC / Common Service Centre', 'description' => 'Common service centre offering assisted government and banking services.', 'icon' => 'building-2', 'sort_order' => 10],
            ['name' => 'Retail Service Centre', 'description' => 'Neighbourhood retail service centre.', 'icon' => 'store', 'sort_order' => 20],
            ['name' => 'Banking Correspondent', 'description' => 'Banking correspondent outlet.', 'icon' => 'landmark', 'sort_order' => 30],
            ['name' => 'Micro ATM / AePS Agent', 'description' => 'Micro ATM and AePS banking correspondent.', 'icon' => 'credit-card', 'sort_order' => 40],
            ['name' => 'Insurance Agent', 'description' => 'Insurance point of sale.', 'icon' => 'shield-check', 'sort_order' => 50],
            ['name' => 'Loan / Credit Point', 'description' => 'Loan disbursement and credit point.', 'icon' => 'hand-coins', 'sort_order' => 60],
            ['name' => 'Telecom / Recharge Point', 'description' => 'Telecom and bill payment point.', 'icon' => 'smartphone', 'sort_order' => 70],
            ['name' => 'e-Governance / Aadhaar Centre', 'description' => 'Aadhaar and e-Governance service centre.', 'icon' => 'fingerprint', 'sort_order' => 80],
            ['name' => 'Payment / BBPS Point', 'description' => 'Bill payment and BBPS collection point.', 'icon' => 'qr-code', 'sort_order' => 90],
            ['name' => 'Other Centre', 'description' => 'Any other retail centre approved by the platform.', 'icon' => 'more-horizontal', 'sort_order' => 99],
        ];

        foreach ($categories as $category) {
            CentreCategory::updateOrCreate(
                ['name' => $category['name']],
                [
                    'slug' => CodeGenerator::uniqueSlug('centre_categories', 'slug', $category['name']),
                    'description' => $category['description'],
                    'icon' => $category['icon'],
                    'is_active' => true,
                    'sort_order' => $category['sort_order'],
                ],
            );
        }

        $incentives = [
            [
                'incentive_type' => 'ONBOARDING_BONUS',
                'label' => 'Centre onboarding bonus (per approved centre)',
                'amount' => '250.00',
                'state' => null,
                'district' => null,
            ],
            [
                'incentive_type' => 'ONBOARDING_BONUS_TIER_2',
                'label' => 'Higher onboarding bonus for tier 2 states',
                'amount' => '350.00',
                'state' => 'Bihar',
                'district' => null,
            ],
        ];

        foreach ($incentives as $incentive) {
            FieldAgentIncentiveConfig::updateOrCreate(
                ['incentive_type' => $incentive['incentive_type'], 'state' => $incentive['state'], 'district' => $incentive['district']],
                [
                    'label' => $incentive['label'],
                    'amount' => $incentive['amount'],
                    'is_active' => true,
                ],
            );
        }
    }
}
