<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            ServiceCatalogSeeder::class,
            MarketplaceSeeder::class,
            PlatformSeeder::class,
            BlogContentSeeder::class,
            LegalPolicySeeder::class,
            OnboardingSeeder::class,
            DemoUserSeeder::class,
            ApplicationActionPolicySeeder::class,
            PartnerActivitySeeder::class,
        ]);
    }
}
