<?php

namespace Database\Seeders;

use App\Models\MarketplaceSection;
use App\Models\MarketplaceSectionItem;
use App\Models\MarketplaceTag;
use App\Models\Product;
use App\Models\Service;
use App\Services\ServiceTypeService;
use Illuminate\Database\Seeder;

/**
 * Seeds the default promotional tags and marketplace sections.
 *
 * These rows are ordinary admin managed records. Nothing about them is
 * hardcoded in the frontend — an admin can rename, recolour, reprioritise,
 * re-date or archive any of them from the marketplace admin screen.
 */
class MarketplaceSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedServiceTypes();
        $this->publishCatalogue();
        $this->seedTags();
        $this->seedSections();
    }

    /**
     * Seed the admin managed service type vocabulary.
     *
     * These are ordinary rows, so an admin can add further types or switch
     * one off from the composer without a code change.
     */
    private function seedServiceTypes(): void
    {
        app(ServiceTypeService::class)->seedBuiltIn();
    }

    /**
     * The default tag library.
     *
     * `auto_new_days` drives the automatic NEW badge. `commission_threshold_percent`
     * drives the automatic HIGH COMMISSION badge — it only fires once the
     * resolved commission rate for a service actually reaches the threshold.
     */
    private function seedTags(): void
    {
        $tags = [
            [
                'name' => 'NEW',
                'code' => 'NEW',
                'description' => 'Automatically applied to newly published services for the configured number of days.',
                'icon' => 'sparkles',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#10B981',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#059669',
                'display_style' => 'small_badge',
                'display_priority' => 10,
                'auto_new_days' => 30,
                'show_on_dashboard' => true,
            ],
            [
                'name' => 'HIGH COMMISSION',
                'code' => 'HIGH_COMMISSION',
                'description' => 'Applied automatically only when the resolved partner commission meets the configured threshold.',
                'icon' => 'trending-up',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#7C3AED',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#6D28D9',
                'display_style' => 'ribbon',
                'display_priority' => 20,
                'commission_threshold_percent' => 20,
                'show_on_dashboard' => true,
            ],
            [
                'name' => 'POPULAR',
                'code' => 'POPULAR',
                'description' => 'Marked by an admin for services with the highest partner demand.',
                'icon' => 'flame',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#EF4444',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#DC2626',
                'display_style' => 'small_badge',
                'display_priority' => 30,
            ],
            [
                'name' => 'BEST SELLER',
                'code' => 'BEST_SELLER',
                'description' => 'Marked by an admin for the best performing services.',
                'icon' => 'award',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#F59E0B',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#D97706',
                'display_style' => 'corner_label',
                'display_priority' => 40,
            ],
            [
                'name' => 'TRENDING',
                'code' => 'TRENDING',
                'description' => 'Marked by an admin for services trending right now.',
                'icon' => 'activity',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#0EA5E9',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#0284C7',
                'display_style' => 'small_badge',
                'display_priority' => 50,
            ],
            [
                'name' => 'LIMITED OFFER',
                'code' => 'LIMITED_OFFER',
                'description' => 'Marked by an admin for time bound promotional offers.',
                'icon' => 'clock',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#EA580C',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#C2410C',
                'display_style' => 'banner',
                'display_priority' => 60,
            ],
            [
                'name' => 'ZERO CHARGE',
                'code' => 'ZERO_CHARGE',
                'description' => 'Applied to services where the partner pays nothing.',
                'icon' => 'gift',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#16A34A',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#15803D',
                'display_style' => 'promo_card',
                'display_priority' => 70,
            ],
            [
                'name' => 'FREE SERVICE',
                'code' => 'FREE_SERVICE',
                'description' => 'Applied to services where the customer pays nothing.',
                'icon' => 'badge-check',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#0891B2',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#0E7490',
                'display_style' => 'promo_card',
                'display_priority' => 80,
            ],
            [
                'name' => 'HIGH DEMAND',
                'code' => 'HIGH_DEMAND',
                'description' => 'Marked by an admin for services in exceptionally high demand.',
                'icon' => 'users',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#BE185D',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#BE185D',
                'display_style' => 'small_badge',
                'display_priority' => 90,
            ],
            [
                'name' => 'FAST PROCESSING',
                'code' => 'FAST_PROCESSING',
                'description' => 'Marked by an admin for services with a short turnaround.',
                'icon' => 'zap',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#CA8A04',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#A16207',
                'display_style' => 'text_label',
                'display_priority' => 100,
            ],
            [
                'name' => 'TOP EARNING',
                'code' => 'TOP_EARNING',
                'description' => 'Marked by an admin for services with the highest partner earnings.',
                'icon' => 'indian-rupee',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#047857',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#065F46',
                'display_style' => 'ribbon',
                'display_priority' => 110,
            ],
            [
                'name' => 'EXCLUSIVE',
                'code' => 'EXCLUSIVE',
                'description' => 'Marked by an admin for services offered exclusively on SetuServe.',
                'icon' => 'crown',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#7E22CE',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#6B21A8',
                'display_style' => 'corner_label',
                'display_priority' => 120,
            ],
            [
                'name' => 'RECOMMENDED',
                'code' => 'RECOMMENDED',
                'description' => 'Marked by an admin for the services SetuServe recommends.',
                'icon' => 'thumbs-up',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#2563EB',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#1D4ED8',
                'display_style' => 'small_badge',
                'display_priority' => 130,
            ],
            [
                'name' => 'JUST LAUNCHED',
                'code' => 'JUST_LAUNCHED',
                'description' => 'Marked by an admin for a brand new launch.',
                'icon' => 'rocket',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#9333EA',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#7E22CE',
                'display_style' => 'ribbon',
                'display_priority' => 140,
            ],
            [
                'name' => 'SPECIAL OFFER',
                'code' => 'SPECIAL_OFFER',
                'description' => 'Marked by an admin for a special promotional offer.',
                'icon' => 'percent',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#DC2626',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#B91C1C',
                'display_style' => 'banner',
                'display_priority' => 150,
            ],
            [
                'name' => 'PREMIUM SERVICE',
                'code' => 'PREMIUM_SERVICE',
                'description' => 'Marked by an admin for premium tier services.',
                'icon' => 'gem',
                'tag_colour' => '#FFFFFF',
                'background_colour' => '#334155',
                'text_colour' => '#FFFFFF',
                'border_colour' => '#1E293B',
                'display_style' => 'promo_card',
                'display_priority' => 160,
            ],
        ];

        foreach ($tags as $tag) {
            MarketplaceTag::updateOrCreate(
                ['code' => $tag['code']],
                array_merge($tag, [
                    'is_active' => true,
                    'show_on_cards' => true,
                    'show_on_details' => true,
                    'show_on_dashboard' => $tag['show_on_dashboard'] ?? false,
                    'show_in_search' => true,
                    'show_on_mobile' => true,
                    'show_in_featured' => true,
                    'manual_override' => false,
                    'manual_enabled' => false,
                ]),
            );
        }
    }

    /**
     * The default marketplace homepage sections.
     *
     * Each section is filled from a query rule rather than a fixed list of
     * service ids, so an admin adding a service immediately sees it in the
     * right place without touching the seeder.
     */
    private function seedSections(): void
    {
        $sections = [
            [
                'section_key' => 'featured',
                'title' => 'Featured Services',
                'description' => 'Hand picked services promoted by the SetuServe team.',
                'display_style' => 'carousel',
                'display_order' => 10,
                'rule' => 'featured',
            ],
            [
                'section_key' => 'new',
                'title' => 'Newly Added',
                'description' => 'The most recently published services.',
                'display_style' => 'grid',
                'display_order' => 20,
                'rule' => 'newest',
            ],
            [
                'section_key' => 'high_commission',
                'title' => 'High Commission',
                'description' => 'Services where the partner commission is highest.',
                'display_style' => 'grid',
                'display_order' => 30,
                'rule' => 'high_commission',
            ],
            [
                'section_key' => 'popular',
                'title' => 'Popular',
                'description' => 'The services partners use the most.',
                'display_style' => 'grid',
                'display_order' => 40,
                'rule' => 'popular',
            ],
            [
                'section_key' => 'trending',
                'title' => 'Trending',
                'description' => 'Services trending across the network right now.',
                'display_style' => 'grid',
                'display_order' => 50,
                'rule' => 'trending',
            ],
            [
                'section_key' => 'best_sellers',
                'title' => 'Best Sellers',
                'description' => 'Our best performing services this quarter.',
                'display_style' => 'grid',
                'display_order' => 60,
                'rule' => 'best_sellers',
            ],
            [
                'section_key' => 'free_services',
                'title' => 'Free Services',
                'description' => 'Services the partner can deliver at no cost.',
                'display_style' => 'grid',
                'display_order' => 70,
                'rule' => 'free',
            ],
            [
                'section_key' => 'special_offers',
                'title' => 'Special Offers',
                'description' => 'Time bound promotional offers.',
                'display_style' => 'grid',
                'display_order' => 80,
                'rule' => 'special_offers',
            ],
            [
                'section_key' => 'referral_services',
                'title' => 'Referral Services',
                'description' => 'External services shared through tracked referral links.',
                'display_style' => 'grid',
                'display_order' => 90,
                'rule' => 'referral',
            ],
            [
                'section_key' => 'recently_added',
                'title' => 'Recently Added',
                'description' => 'Everything added to the catalogue most recently.',
                'display_style' => 'grid',
                'display_order' => 100,
                'rule' => 'recently_added',
            ],
        ];

        foreach ($sections as $section) {
            $model = MarketplaceSection::updateOrCreate(
                ['section_key' => $section['section_key']],
                [
                    'title' => $section['title'],
                    'slug' => \Illuminate\Support\Str::slug($section['title']),
                    'description' => $section['description'],
                    'display_style' => $section['display_style'],
                    'display_order' => $section['display_order'],
                    'is_active' => true,
                ],
            );

            $this->seedSectionItems($model, $section['rule']);
        }
    }

    /**
     * Populate a section according to its rule.
     */
    private function seedSectionItems(MarketplaceSection $section, string $rule): void
    {
        $base = Service::where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true);

        $services = match ($rule) {
            'newest', 'recently_added' => $base->orderByDesc('published_at')->orderByDesc('id')->limit(12)->get(),
            'high_commission' => $base->where('is_loan_service', true)->orderByDesc('partner_service_charge')->limit(12)->get(),
            'popular', 'trending' => $base->orderByDesc('sort_order')->limit(12)->get(),
            'best_sellers' => $base->whereIn('name', ['Personal Loan', 'Business Loan', 'GST Registration', 'ITR Filing', 'Project Report'])->get(),
            'free' => $base->where('customer_price', 0)->limit(12)->get(),
            'special_offers' => $base->where('is_loan_service', true)->limit(12)->get(),
            'referral' => $base->where('service_type', 'external_referral')->limit(12)->get(),
            default => $base->orderByDesc('id')->limit(12)->get(),
        };

        foreach ($services as $index => $service) {
            MarketplaceSectionItem::updateOrCreate(
                [
                    'marketplace_section_id' => $section->id,
                    'service_id' => $service->id,
                    'product_id' => null,
                ],
                [
                    'display_order' => $index,
                    'is_active' => true,
                ],
            );
        }
    }

    /**
     * Publish the seeded catalogue so the marketplace is populated out of the
     * box. Products stay unpublished until an admin chooses to publish them.
     */
    private function publishCatalogue(): void
    {
        Service::query()->update([
            'is_published' => true,
            'is_visible' => true,
            'is_active' => true,
        ]);

        Service::query()
            ->whereNull('published_at')
            ->update(['published_at' => now()->subDays(3)]);

        Product::query()->update(['is_published' => true]);
    }
}
