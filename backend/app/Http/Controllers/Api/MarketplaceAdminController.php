<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\MarketplaceSection;
use App\Models\MarketplaceSectionItem;
use App\Models\MarketplaceTag;
use App\Models\MarketplaceTagAssignment;
use App\Models\PromotionalBanner;
use App\Models\ReferralCommissionRule;
use App\Models\Service;
use App\Models\ServiceProvider;
use App\Models\ServiceReferralSetting;
use App\Services\ReferralService;
use App\Services\TagService;
use App\Support\CodeGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Super Admin control of the Service Marketplace.
 *
 * Everything the Partner marketplace renders — badges, sections, banners,
 * providers and referral configuration — is managed from here. There is no
 * hardcoded catalogue anywhere in the system.
 */
class MarketplaceAdminController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly TagService $tagService,
        private readonly ReferralService $referralService,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Promotional tags
    |--------------------------------------------------------------------------
    */

    public function tags(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.view');

        $query = MarketplaceTag::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')->orWhere('code', 'like', '%'.$search.'%'));
        }

        if ($request->has('is_active') && $request->input('is_active') !== null && $request->input('is_active') !== '') {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $tags = $query->orderBy('display_priority')->orderBy('id')->get();

        return $this->ok($tags->map(fn (MarketplaceTag $tag) => $this->presentTag($tag)));
    }

    public function storeTag(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.edit');

        $data = $request->validate($this->tagRules());

        $tag = DB::transaction(function () use ($data, $request) {
            $tag = MarketplaceTag::create([
                'name' => $data['name'],
                'code' => $data['code'],
                'description' => $data['description'] ?? null,
                'icon' => $data['icon'] ?? null,
                'tag_colour' => $data['tag_colour'] ?? null,
                'background_colour' => $data['background_colour'] ?? null,
                'text_colour' => $data['text_colour'] ?? null,
                'border_colour' => $data['border_colour'] ?? null,
                'display_style' => $data['display_style'] ?? 'small_badge',
                'display_priority' => $data['display_priority'] ?? 100,
                'start_date' => $data['start_date'] ?? null,
                'expiry_date' => $data['expiry_date'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'show_on_cards' => $data['show_on_cards'] ?? true,
                'show_on_details' => $data['show_on_details'] ?? true,
                'show_on_dashboard' => $data['show_on_dashboard'] ?? false,
                'show_in_search' => $data['show_in_search'] ?? true,
                'show_on_mobile' => $data['show_on_mobile'] ?? true,
                'show_in_featured' => $data['show_in_featured'] ?? true,
                'auto_new_days' => $data['auto_new_days'] ?? null,
                'manual_override' => $data['manual_override'] ?? false,
                'manual_enabled' => $data['manual_enabled'] ?? false,
                'commission_threshold_percent' => $data['commission_threshold_percent'] ?? null,
                'created_by' => $request->user()?->id,
            ]);

            $this->audit($request, 'marketplace.tag.create', MarketplaceTag::class, $tag->id, 'Tag created: '.$tag->name, [], $tag->toArray());

            return $tag;
        });

        return $this->ok($this->presentTag($tag), 201);
    }

    public function updateTag(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.edit');

        $tag = MarketplaceTag::findOrFail($id);
        $data = $request->validate($this->tagRules(false));

        $before = $tag->toArray();

        $tag->fill($data)->save();

        $this->audit($request, 'marketplace.tag.update', MarketplaceTag::class, $tag->id, 'Tag updated: '.$tag->name, $before, $tag->fresh()->toArray());

        return $this->ok($this->presentTag($tag->fresh()));
    }

    public function destroyTag(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.edit');

        $tag = MarketplaceTag::findOrFail($id);

        $assignments = MarketplaceTagAssignment::where('marketplace_tag_id', $tag->id)->count();

        if ($assignments > 0) {
            return $this->fail(
                'This tag is still assigned to '.$assignments.' item(s). Remove the assignments first.',
                422,
                ['tag' => ['This tag is still in use and cannot be deleted.']]
            );
        }

        DB::transaction(function () use ($tag, $request) {
            $this->audit($request, 'marketplace.tag.delete', MarketplaceTag::class, $tag->id, 'Tag deleted: '.$tag->name, $tag->toArray(), []);

            $tag->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $tag->id]);
    }

    /**
     * Assign a tag to a category, service or product.
     */
    public function assignTag(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.edit');

        $tag = MarketplaceTag::findOrFail($id);

        $data = $request->validate([
            'taggable_type' => ['required', 'in:category,service,product'],
            'taggable_id' => ['required', 'integer', 'min:1'],
            'is_manual' => ['nullable', 'boolean'],
        ]);

        $this->assertTaggableExists($data['taggable_type'], (int) $data['taggable_id']);

        $assignment = DB::transaction(function () use ($tag, $data, $request) {
            $assignment = $this->tagService->assign(
                $tag,
                $data['taggable_type'],
                (int) $data['taggable_id'],
                $request->user()?->id,
                $data['is_manual'] ?? true,
            );

            $this->audit($request, 'marketplace.tag.assign', MarketplaceTag::class, $tag->id, 'Tag assigned: '.$tag->name, [], [
                'taggable_type' => $data['taggable_type'],
                'taggable_id' => $data['taggable_id'],
            ]);

            return $assignment;
        });

        return $this->ok([
            'id' => $assignment->id,
            'marketplace_tag_id' => $assignment->marketplace_tag_id,
            'taggable_type' => $assignment->taggable_type,
            'taggable_id' => $assignment->taggable_id,
            'is_manual' => $assignment->is_manual,
        ], 201);
    }

    public function unassignTag(Request $request, int $assignmentId): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.edit');

        $assignment = MarketplaceTagAssignment::findOrFail($assignmentId);

        DB::transaction(function () use ($assignment, $request) {
            $this->audit($request, 'marketplace.tag.unassign', MarketplaceTagAssignment::class, $assignment->id, 'Tag assignment removed', $assignment->toArray(), []);

            $assignment->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $assignmentId]);
    }

    /**
     * The tags currently applied to one catalogue item.
     */
    public function tagAssignments(Request $request, string $type, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.tags.view');

        $this->assertTaggableExists($type, $id);

        $assignments = MarketplaceTagAssignment::with('tag')
            ->where('taggable_type', $type)
            ->where('taggable_id', $id)
            ->get()
            ->map(fn (MarketplaceTagAssignment $assignment) => [
                'id' => $assignment->id,
                'is_manual' => $assignment->is_manual,
                'tag' => $assignment->tag ? $this->presentTag($assignment->tag) : null,
            ])
            ->values();

        return $this->ok($assignments);
    }

    /*
    |--------------------------------------------------------------------------
    | Marketplace sections
    |--------------------------------------------------------------------------
    */

    public function sections(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.view');

        $sections = MarketplaceSection::with('items')->orderBy('display_order')->orderBy('id')->get();

        return $this->ok($sections->map(fn (MarketplaceSection $section) => $this->presentSection($section)));
    }

    public function storeSection(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.edit');

        $data = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'section_key' => ['required', 'string', 'max:60', 'unique:marketplace_sections,section_key'],
            'slug' => ['nullable', 'string', 'max:190'],
            'description' => ['nullable', 'string', 'max:1000'],
            'display_style' => ['nullable', 'string', 'max:40'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $section = DB::transaction(function () use ($data, $request) {
            $section = MarketplaceSection::create([
                'title' => $data['title'],
                'section_key' => $data['section_key'],
                'slug' => ! empty($data['slug'])
                    ? CodeGenerator::uniqueSlug('marketplace_sections', 'slug', $data['slug'])
                    : CodeGenerator::uniqueSlug('marketplace_sections', 'slug', $data['title']),
                'description' => $data['description'] ?? null,
                'display_style' => $data['display_style'] ?? 'grid',
                'display_order' => $data['display_order'] ?? 0,
                'is_active' => $data['is_active'] ?? true,
            ]);

            $this->audit($request, 'marketplace.section.create', MarketplaceSection::class, $section->id, 'Section created: '.$section->title, [], $section->toArray());

            return $section;
        });

        return $this->ok($this->presentSection($section), 201);
    }

    public function updateSection(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.edit');

        $section = MarketplaceSection::findOrFail($id);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:190'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'display_style' => ['sometimes', 'string', 'max:40'],
            'display_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $before = $section->toArray();
        $section->fill($data)->save();

        $this->audit($request, 'marketplace.section.update', MarketplaceSection::class, $section->id, 'Section updated: '.$section->title, $before, $section->fresh()->toArray());

        return $this->ok($this->presentSection($section->fresh()));
    }

    public function destroySection(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.edit');

        $section = MarketplaceSection::findOrFail($id);

        DB::transaction(function () use ($section, $request) {
            $this->audit($request, 'marketplace.section.delete', MarketplaceSection::class, $section->id, 'Section deleted: '.$section->title, $section->toArray(), []);

            $section->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $section->id]);
    }

    /**
     * Add a service (optionally a specific product) to a section.
     */
    public function storeSectionItem(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.edit');

        $section = MarketplaceSection::findOrFail($id);

        $data = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $item = DB::transaction(function () use ($section, $data, $request) {
            $item = MarketplaceSectionItem::updateOrCreate(
                [
                    'marketplace_section_id' => $section->id,
                    'service_id' => $data['service_id'],
                    'product_id' => $data['product_id'] ?? null,
                ],
                [
                    'display_order' => $data['display_order'] ?? 0,
                    'is_active' => $data['is_active'] ?? true,
                ]
            );

            $this->audit($request, 'marketplace.section.item.create', MarketplaceSectionItem::class, $item->id, 'Section item added', [], $item->toArray());

            return $item;
        });

        return $this->ok($item, 201);
    }

    public function destroySectionItem(Request $request, int $sectionId, int $itemId): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.sections.edit');

        MarketplaceSection::findOrFail($sectionId);

        $item = MarketplaceSectionItem::where('marketplace_section_id', $sectionId)->findOrFail($itemId);

        DB::transaction(function () use ($item, $request) {
            $this->audit($request, 'marketplace.section.item.delete', MarketplaceSectionItem::class, $item->id, 'Section item removed', $item->toArray(), []);

            $item->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $itemId]);
    }

    /*
    |--------------------------------------------------------------------------
    | Promotional banners
    |--------------------------------------------------------------------------
    */

    public function banners(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.banners.view');

        $banners = PromotionalBanner::orderBy('display_order')->orderBy('id')->get();

        return $this->ok($banners);
    }

    public function storeBanner(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.banners.edit');

        $data = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'link_type' => ['nullable', 'in:internal,external,none'],
            'background_colour' => ['nullable', 'string', 'max:40'],
            'text_colour' => ['nullable', 'string', 'max:40'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'start_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $banner = DB::transaction(function () use ($data, $request) {
            $banner = PromotionalBanner::create([
                'title' => $data['title'],
                'subtitle' => $data['subtitle'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'link_url' => $data['link_url'] ?? null,
                'link_type' => $data['link_type'] ?? 'internal',
                'background_colour' => $data['background_colour'] ?? null,
                'text_colour' => $data['text_colour'] ?? null,
                'display_order' => $data['display_order'] ?? 0,
                'start_date' => $data['start_date'] ?? null,
                'expiry_date' => $data['expiry_date'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            $this->audit($request, 'marketplace.banner.create', PromotionalBanner::class, $banner->id, 'Banner created: '.$banner->title, [], $banner->toArray());

            return $banner;
        });

        return $this->ok($banner, 201);
    }

    public function updateBanner(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.banners.edit');

        $banner = PromotionalBanner::findOrFail($id);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:190'],
            'subtitle' => ['sometimes', 'nullable', 'string', 'max:255'],
            'image_path' => ['sometimes', 'nullable', 'string', 'max:255'],
            'link_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'link_type' => ['sometimes', 'in:internal,external,none'],
            'background_colour' => ['sometimes', 'nullable', 'string', 'max:40'],
            'text_colour' => ['sometimes', 'nullable', 'string', 'max:40'],
            'display_order' => ['sometimes', 'integer', 'min:0'],
            'start_date' => ['sometimes', 'nullable', 'date'],
            'expiry_date' => ['sometimes', 'nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $before = $banner->toArray();
        $banner->fill($data)->save();

        $this->audit($request, 'marketplace.banner.update', PromotionalBanner::class, $banner->id, 'Banner updated: '.$banner->title, $before, $banner->fresh()->toArray());

        return $this->ok($banner->fresh());
    }

    public function destroyBanner(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.banners.edit');

        $banner = PromotionalBanner::findOrFail($id);

        DB::transaction(function () use ($banner, $request) {
            $this->audit($request, 'marketplace.banner.delete', PromotionalBanner::class, $banner->id, 'Banner deleted: '.$banner->title, $banner->toArray(), []);

            $banner->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /*
    |--------------------------------------------------------------------------
    | Service providers
    |--------------------------------------------------------------------------
    */

    public function providers(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.providers.view');

        return $this->ok(ServiceProvider::orderBy('sort_order')->orderBy('id')->get());
    }

    public function storeProvider(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.providers.edit');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:190'],
            'website' => ['nullable', 'string', 'max:255'],
            'logo_path' => ['nullable', 'string', 'max:255'],
            'contact_email' => ['nullable', 'email', 'max:180'],
            'contact_phone' => ['nullable', 'string', 'max:20'],
            'terms' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $provider = DB::transaction(function () use ($data, $request) {
            $provider = ServiceProvider::create([
                'name' => $data['name'],
                'slug' => CodeGenerator::uniqueSlug('service_providers', 'slug', $data['name']),
                'website' => $data['website'] ?? null,
                'logo_path' => $data['logo_path'] ?? null,
                'contact_email' => $data['contact_email'] ?? null,
                'contact_phone' => $data['contact_phone'] ?? null,
                'terms' => $data['terms'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'sort_order' => $data['sort_order'] ?? 0,
            ]);

            $this->audit($request, 'marketplace.provider.create', ServiceProvider::class, $provider->id, 'Provider created: '.$provider->name, [], $provider->toArray());

            return $provider;
        });

        return $this->ok($provider, 201);
    }

    public function updateProvider(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.providers.edit');

        $provider = ServiceProvider::findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:190'],
            'website' => ['sometimes', 'nullable', 'string', 'max:255'],
            'logo_path' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contact_email' => ['sometimes', 'nullable', 'email', 'max:180'],
            'contact_phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'terms' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $before = $provider->toArray();
        $provider->fill($data)->save();

        $this->audit($request, 'marketplace.provider.update', ServiceProvider::class, $provider->id, 'Provider updated: '.$provider->name, $before, $provider->fresh()->toArray());

        return $this->ok($provider->fresh());
    }

    public function destroyProvider(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.providers.edit');

        $provider = ServiceProvider::findOrFail($id);

        if (Service::where('service_provider_id', $provider->id)->exists()) {
            return $this->fail(
                'This provider is linked to services and cannot be deleted. Deactivate it instead.',
                422,
                ['provider' => ['This provider is linked to services and cannot be deleted.']]
            );
        }

        DB::transaction(function () use ($provider, $request) {
            $this->audit($request, 'marketplace.provider.delete', ServiceProvider::class, $provider->id, 'Provider deleted: '.$provider->name, $provider->toArray(), []);

            $provider->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /*
    |--------------------------------------------------------------------------
    | Referral configuration
    |--------------------------------------------------------------------------
    */

    public function referralSettings(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.view');

        $query = ServiceReferralSetting::with(['service', 'product', 'provider', 'commissionRules']);

        if ($request->filled('service_id')) {
            $query->where('service_id', (int) $request->input('service_id'));
        }

        if ($request->has('is_active') && $request->input('is_active') !== null && $request->input('is_active') !== '') {
            $query->where('is_active', $request->boolean('is_active'));
        }

        return $this->ok($query->orderBy('id')->get());
    }

    public function storeReferralSetting(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $data = $request->validate($this->referralSettingRules());

        $setting = DB::transaction(function () use ($data, $request) {
            $setting = ServiceReferralSetting::create([
                'service_id' => $data['service_id'],
                'product_id' => $data['product_id'] ?? null,
                'service_provider_id' => $data['service_provider_id'] ?? null,
                'provider_name' => $data['provider_name'],
                'provider_website' => $data['provider_website'] ?? null,
                'common_url' => $data['common_url'] ?? null,
                'partner_url_template' => $data['partner_url_template'] ?? null,
                'referral_code' => $data['referral_code'] ?? null,
                'coupon_code' => $data['coupon_code'] ?? null,
                'affiliate_id' => $data['affiliate_id'] ?? null,
                'campaign_id' => $data['campaign_id'] ?? null,
                'tracking_id' => $data['tracking_id'] ?? null,
                'link_type' => $data['link_type'] ?? 'common_url',
                'instructions' => $data['instructions'] ?? null,
                'provider_terms' => $data['provider_terms'] ?? null,
                'expiry_date' => $data['expiry_date'] ?? null,
                'supports_conversion_api' => $data['supports_conversion_api'] ?? false,
                'is_active' => $data['is_active'] ?? true,
            ]);

            $this->audit($request, 'marketplace.referral.setting.create', ServiceReferralSetting::class, $setting->id, 'Referral setting created: '.$setting->provider_name, [], $setting->toArray());

            return $setting;
        });

        return $this->ok($setting, 201);
    }

    public function updateReferralSetting(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $setting = ServiceReferralSetting::findOrFail($id);
        $data = $request->validate($this->referralSettingRules(false));

        $before = $setting->toArray();
        $setting->fill($data)->save();

        $this->audit($request, 'marketplace.referral.setting.update', ServiceReferralSetting::class, $setting->id, 'Referral setting updated: '.$setting->provider_name, $before, $setting->fresh()->toArray());

        return $this->ok($setting->fresh());
    }

    public function destroyReferralSetting(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $setting = ServiceReferralSetting::findOrFail($id);

        DB::transaction(function () use ($setting, $request) {
            $this->audit($request, 'marketplace.referral.setting.delete', ServiceReferralSetting::class, $setting->id, 'Referral setting deleted: '.$setting->provider_name, $setting->toArray(), []);

            $setting->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /*
    |--------------------------------------------------------------------------
    | Referral commission rules
    |--------------------------------------------------------------------------
    */

    public function referralRules(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.view');

        $query = ReferralCommissionRule::with('setting.service');

        if ($request->filled('service_referral_setting_id')) {
            $query->where('service_referral_setting_id', (int) $request->input('service_referral_setting_id'));
        }

        return $this->ok($query->orderByDesc('id')->get());
    }

    public function storeReferralRule(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $data = $request->validate($this->referralRuleRules());

        $rule = DB::transaction(function () use ($data, $request) {
            $rule = ReferralCommissionRule::create([
                'service_referral_setting_id' => $data['service_referral_setting_id'],
                'name' => $data['name'],
                'commission_type' => $data['commission_type'] ?? 'per_verified_referral',
                'amount' => $this->money($data['amount'] ?? 0),
                'rate' => $data['rate'] ?? 0,
                'cap_amount' => array_key_exists('cap_amount', $data) && $data['cap_amount'] !== null
                    ? $this->money($data['cap_amount'])
                    : null,
                'minimum_eligible_amount' => $this->money($data['minimum_eligible_amount'] ?? 0),
                'requires_approval' => $data['requires_approval'] ?? true,
                'effective_from' => $data['effective_from'] ?? null,
                'effective_to' => $data['effective_to'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            $this->audit($request, 'marketplace.referral.rule.create', ReferralCommissionRule::class, $rule->id, 'Referral commission rule created: '.$rule->name, [], $rule->toArray());

            return $rule;
        });

        return $this->ok($rule, 201);
    }

    public function updateReferralRule(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $rule = ReferralCommissionRule::findOrFail($id);
        $data = $request->validate($this->referralRuleRules(false));

        $before = $rule->toArray();

        foreach (['amount', 'cap_amount', 'minimum_eligible_amount'] as $moneyField) {
            if (array_key_exists($moneyField, $data) && $data[$moneyField] !== null) {
                $data[$moneyField] = $this->money($data[$moneyField]);
            }
        }

        $rule->fill($data)->save();

        $this->audit($request, 'marketplace.referral.rule.update', ReferralCommissionRule::class, $rule->id, 'Referral commission rule updated: '.$rule->name, $before, $rule->fresh()->toArray());

        return $this->ok($rule->fresh());
    }

    public function destroyReferralRule(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.edit');

        $rule = ReferralCommissionRule::findOrFail($id);

        DB::transaction(function () use ($rule, $request) {
            $this->audit($request, 'marketplace.referral.rule.delete', ReferralCommissionRule::class, $rule->id, 'Referral commission rule deleted: '.$rule->name, $rule->toArray(), []);

            $rule->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /**
     * @return array<string, mixed>
     */
    protected function referralRuleRules(bool $creating = true): array
    {
        $required = $creating ? 'required' : 'sometimes';

        return [
            'service_referral_setting_id' => [$required, 'integer', 'exists:service_referral_settings,id'],
            'name' => [$required, 'string', 'max:120'],
            'commission_type' => ['nullable', 'in:fixed,percentage,per_application,per_approved_application,per_completed_application,per_verified_referral,per_successful_transaction,per_disbursed_loan_amount'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'cap_amount' => ['nullable', 'numeric', 'min:0'],
            'minimum_eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'requires_approval' => ['nullable', 'boolean'],
            'effective_from' => ['nullable', 'date'],
            'effective_to' => ['nullable', 'date', 'after_or_equal:effective_from'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function tagRules(bool $creating = true): array
    {
        $required = $creating ? 'required' : 'sometimes';

        return [
            'name' => [$required, 'string', 'max:120'],
            'code' => [$required, 'string', 'max:60', 'regex:/^[A-Z0-9_\-]+$/'],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:60'],
            'tag_colour' => ['nullable', 'string', 'max:40'],
            'background_colour' => ['nullable', 'string', 'max:40'],
            'text_colour' => ['nullable', 'string', 'max:40'],
            'border_colour' => ['nullable', 'string', 'max:40'],
            'display_style' => ['nullable', 'in:small_badge,ribbon,corner_label,banner,text_label,promo_card'],
            'display_priority' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'start_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'is_active' => ['nullable', 'boolean'],
            'show_on_cards' => ['nullable', 'boolean'],
            'show_on_details' => ['nullable', 'boolean'],
            'show_on_dashboard' => ['nullable', 'boolean'],
            'show_in_search' => ['nullable', 'boolean'],
            'show_on_mobile' => ['nullable', 'boolean'],
            'show_in_featured' => ['nullable', 'boolean'],
            'auto_new_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'manual_override' => ['nullable', 'boolean'],
            'manual_enabled' => ['nullable', 'boolean'],
            'commission_threshold_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function referralSettingRules(bool $creating = true): array
    {
        $required = $creating ? 'required' : 'sometimes';

        return [
            'service_id' => [$required, 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'service_provider_id' => ['nullable', 'integer', 'exists:service_providers,id'],
            'provider_name' => [$required, 'string', 'max:190'],
            'provider_website' => ['nullable', 'string', 'max:255'],
            'common_url' => ['nullable', 'string', 'max:1024'],
            'partner_url_template' => ['nullable', 'string', 'max:1024'],
            'referral_code' => ['nullable', 'string', 'max:120'],
            'coupon_code' => ['nullable', 'string', 'max:120'],
            'affiliate_id' => ['nullable', 'string', 'max:120'],
            'campaign_id' => ['nullable', 'string', 'max:120'],
            'tracking_id' => ['nullable', 'string', 'max:120'],
            'link_type' => ['nullable', 'in:common_url,partner_url,unique_code,affiliate_link,coupon_code,campaign_link'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'provider_terms' => ['nullable', 'string', 'max:5000'],
            'expiry_date' => ['nullable', 'date'],
            'supports_conversion_api' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    protected function assertTaggableExists(string $type, int $id): void
    {
        $exists = match ($type) {
            'category' => \App\Models\ServiceCategory::where('id', $id)->exists(),
            'service' => Service::where('id', $id)->exists(),
            'product' => \App\Models\Product::where('id', $id)->exists(),
            default => false,
        };

        abort_if(! $exists, 404, 'The item you are tagging could not be found.');
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentTag(MarketplaceTag $tag): array
    {
        return [
            'id' => $tag->id,
            'name' => $tag->name,
            'code' => $tag->code,
            'description' => $tag->description,
            'icon' => $tag->icon,
            'tag_colour' => $tag->tag_colour,
            'background_colour' => $tag->background_colour,
            'text_colour' => $tag->text_colour,
            'border_colour' => $tag->border_colour,
            'display_style' => $tag->display_style,
            'display_priority' => $tag->display_priority,
            'start_date' => $tag->start_date?->toDateString(),
            'expiry_date' => $tag->expiry_date?->toDateString(),
            'is_active' => $tag->is_active,
            'is_effective' => $tag->isEffectiveOn(),
            'show_on_cards' => $tag->show_on_cards,
            'show_on_details' => $tag->show_on_details,
            'show_on_dashboard' => $tag->show_on_dashboard,
            'show_in_search' => $tag->show_in_search,
            'show_on_mobile' => $tag->show_on_mobile,
            'show_in_featured' => $tag->show_in_featured,
            'auto_new_days' => $tag->auto_new_days,
            'manual_override' => $tag->manual_override,
            'manual_enabled' => $tag->manual_enabled,
            'commission_threshold_percent' => $tag->commission_threshold_percent,
            'created_at' => $tag->created_at?->toIso8601String(),
            'updated_at' => $tag->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentSection(MarketplaceSection $section): array
    {
        return [
            'id' => $section->id,
            'title' => $section->title,
            'slug' => $section->slug,
            'section_key' => $section->section_key,
            'description' => $section->description,
            'display_style' => $section->display_style,
            'display_order' => $section->display_order,
            'is_active' => $section->is_active,
            'items' => $section->items
                ->sortBy('display_order')
                ->map(fn (MarketplaceSectionItem $item) => [
                    'id' => $item->id,
                    'service_id' => $item->service_id,
                    'product_id' => $item->product_id,
                    'display_order' => $item->display_order,
                    'is_active' => $item->is_active,
                    'service_name' => $item->service?->name,
                ])
                ->values()
                ->all(),
        ];
    }
}
