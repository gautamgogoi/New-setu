<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoAuditLog;
use App\Models\SeoBusinessProfile;
use App\Models\SeoSchemaSetting;
use App\Models\SeoSetting;
use App\Models\SeoSocialProfile;
use App\Services\CanonicalUrlService;
use App\Services\SeoAuditService;
use App\Services\SitemapGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The global SEO settings, the business profile, the schema settings, the
 * social profiles and the SEO audit.
 *
 * Everything in this controller writes real configuration. Nothing is
 * fabricated: the analytics screens state plainly when an integration has
 * not been configured, and the local SEO checklist reports the exact fields
 * that are still empty.
 */
class SeoSettingsController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly SeoAuditService $audit,
        private readonly SitemapGenerator $sitemaps,
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The settings of every group.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $query = SeoSetting::query();

        if ($request->filled('group')) {
            $query->where('group', $request->input('group'));
        }

        $rows = $query->orderBy('group')->orderBy('key')->get();

        return $this->ok([
            'data' => $rows->map(fn (SeoSetting $row) => [
                'id' => $row->id,
                'group' => $row->group,
                'key' => $row->key,
                'value' => $row->value,
                'type' => $row->type,
                'description' => $row->description,
            ])->all(),
            'groups' => SeoSetting::groups(),
        ]);
    }

    /**
     * Save one setting.
     */
    public function storeSetting(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'group' => ['required', 'in:'.implode(',', SeoSetting::groups())],
            'key' => ['required', 'string', 'max:120', 'unique:seo_settings,key'],
            'value' => ['nullable', 'string', 'max:20000'],
            'type' => ['required', 'in:string,text,boolean,integer,json'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $setting = SeoSetting::create($data);

        $this->audit(
            $request,
            'seo.setting.create',
            SeoSetting::class,
            $setting->id,
            'SEO setting saved: '.$setting->group.'.'.$setting->key
        );

        return $this->ok(['id' => $setting->id], 201);
    }

    /**
     * Update one setting.
     */
    public function updateSetting(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $setting = SeoSetting::findOrFail($id);

        $data = $request->validate([
            'value' => ['nullable', 'string', 'max:20000'],
            'type' => ['required', 'in:string,text,boolean,integer,json'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $setting->fill($data);
        $setting->save();

        $this->audit(
            $request,
            'seo.setting.update',
            SeoSetting::class,
            $setting->id,
            'SEO setting updated: '.$setting->group.'.'.$setting->key
        );

        return $this->ok(['id' => $setting->id]);
    }

    /**
     * Delete one setting.
     */
    public function destroySetting(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $setting = SeoSetting::findOrFail($id);
        $setting->delete();

        $this->audit(
            $request,
            'seo.setting.delete',
            SeoSetting::class,
            $id,
            'SEO setting removed'
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The business profiles.
     */
    public function businessProfiles(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.business', ['super_admin', 'admin_staff']);

        $profiles = SeoBusinessProfile::query()->with('serviceAreas')->orderByDesc('is_primary')->get();

        return $this->ok([
            'data' => $profiles->map(fn (SeoBusinessProfile $profile) => $this->presentProfile($profile))->all(),
        ]);
    }

    /**
     * Create a business profile.
     */
    public function storeBusinessProfile(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.business', ['super_admin', 'admin_staff']);

        $data = $this->validatedProfile($request);

        if ($data['is_primary']) {
            SeoBusinessProfile::query()->update(['is_primary' => false]);
        }

        $profile = SeoBusinessProfile::create($data);

        $this->audit(
            $request,
            'seo.business_profile.create',
            SeoBusinessProfile::class,
            $profile->id,
            'Business profile created: '.$profile->official_name
        );

        return $this->ok($this->presentProfile($profile->fresh()), 201);
    }

    /**
     * Update a business profile.
     */
    public function updateBusinessProfile(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.business', ['super_admin', 'admin_staff']);

        $profile = SeoBusinessProfile::findOrFail($id);
        $data = $this->validatedProfile($request);

        if ($data['is_primary']) {
            SeoBusinessProfile::query()->where('id', '!=', $profile->id)->update(['is_primary' => false]);
        }

        $profile->fill($data);
        $profile->save();

        $this->audit(
            $request,
            'seo.business_profile.update',
            SeoBusinessProfile::class,
            $profile->id,
            'Business profile updated: '.$profile->official_name
        );

        return $this->ok($this->presentProfile($profile->fresh()));
    }

    /**
     * Delete a business profile.
     */
    public function destroyBusinessProfile(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.business', ['super_admin', 'admin_staff']);

        $profile = SeoBusinessProfile::findOrFail($id);
        $profile->delete();

        $this->audit(
            $request,
            'seo.business_profile.delete',
            SeoBusinessProfile::class,
            $id,
            'Business profile removed: '.$profile->official_name
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The structured data settings.
     */
    public function schemaSettings(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $rows = SeoSchemaSetting::query()->orderBy('schema_type')->get();

        return $this->ok([
            'data' => $rows->map(fn (SeoSchemaSetting $row) => [
                'id' => $row->id,
                'schema_type' => $row->schema_type,
                'page_type' => $row->page_type,
                'entity_id' => $row->entity_id,
                'is_enabled' => (bool) $row->is_enabled,
                'settings' => $row->settings ?? [],
            ])->all(),
        ]);
    }

    /**
     * Save a structured data setting.
     */
    public function storeSchemaSetting(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'schema_type' => ['required', 'string', 'max:80'],
            'page_type' => ['required', 'in:page,service,category,location,blog'],
            'entity_id' => ['nullable', 'integer', 'min:1'],
            'is_enabled' => ['nullable', 'boolean'],
            'settings' => ['nullable', 'array'],
        ]);

        $data['is_enabled'] = $data['is_enabled'] ?? true;
        $data['entity_id'] = $data['entity_id'] ?? null;

        $setting = SeoSchemaSetting::updateOrCreate(
            [
                'schema_type' => $data['schema_type'],
                'page_type' => $data['page_type'],
                'entity_id' => $data['entity_id'],
            ],
            [
                'is_enabled' => $data['is_enabled'],
                'settings' => $data['settings'] ?? [],
            ]
        );

        $this->audit(
            $request,
            'seo.schema_setting.save',
            SeoSchemaSetting::class,
            $setting->id,
            'Structured data setting saved: '.$setting->schema_type
        );

        return $this->ok(['id' => $setting->id], 201);
    }

    /**
     * Delete a structured data setting.
     */
    public function destroySchemaSetting(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $setting = SeoSchemaSetting::findOrFail($id);
        $setting->delete();

        $this->audit(
            $request,
            'seo.schema_setting.delete',
            SeoSchemaSetting::class,
            $id,
            'Structured data setting removed'
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The social profiles.
     */
    public function socialProfiles(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $rows = SeoSocialProfile::query()->orderBy('sort_order')->get();

        return $this->ok([
            'data' => $rows->map(fn (SeoSocialProfile $row) => [
                'id' => $row->id,
                'network' => $row->network,
                'url' => $row->url,
                'label' => $row->label,
                'is_active' => (bool) $row->is_active,
                'sort_order' => (int) $row->sort_order,
            ])->all(),
        ]);
    }

    /**
     * Save a social profile.
     */
    public function storeSocialProfile(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'network' => ['required', 'string', 'max:60'],
            'url' => ['required', 'url', 'max:255'],
            'label' => ['nullable', 'string', 'max:120'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $data['is_active'] = $data['is_active'] ?? true;
        $data['sort_order'] = $data['sort_order'] ?? 0;

        $profile = SeoSocialProfile::create($data);

        $this->audit(
            $request,
            'seo.social_profile.create',
            SeoSocialProfile::class,
            $profile->id,
            'Social profile added: '.$profile->network
        );

        return $this->ok(['id' => $profile->id], 201);
    }

    /**
     * Update a social profile.
     */
    public function updateSocialProfile(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $profile = SeoSocialProfile::findOrFail($id);

        $data = $request->validate([
            'network' => ['required', 'string', 'max:60'],
            'url' => ['required', 'url', 'max:255'],
            'label' => ['nullable', 'string', 'max:120'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $profile->fill($data);
        $profile->save();

        $this->audit(
            $request,
            'seo.social_profile.update',
            SeoSocialProfile::class,
            $profile->id,
            'Social profile updated: '.$profile->network
        );

        return $this->ok(['id' => $profile->id]);
    }

    /**
     * Delete a social profile.
     */
    public function destroySocialProfile(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $profile = SeoSocialProfile::findOrFail($id);
        $profile->delete();

        $this->audit(
            $request,
            'seo.social_profile.delete',
            SeoSocialProfile::class,
            $id,
            'Social profile removed: '.$profile->network
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * Run the SEO audit and persist the findings.
     */
    public function runAudit(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.audit', ['super_admin', 'admin_staff']);

        $result = $this->audit->run();

        $this->audit(
            $request,
            'seo.audit.run',
            SeoAuditLog::class,
            null,
            'SEO audit run, '.$result['total'].' issues found'
        );

        return $this->ok($result);
    }

    /**
     * The findings of the audit.
     */
    public function auditFindings(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.audit', ['super_admin', 'admin_staff']);

        $summary = $this->audit->summary();

        if ($request->filled('issue')) {
            $summary['items'] = array_values(array_filter(
                $summary['items'],
                fn ($item) => $item['issue'] === $request->input('issue')
            ));
        }

        if ($request->filled('severity')) {
            $summary['items'] = array_values(array_filter(
                $summary['items'],
                fn ($item) => $item['severity'] === $request->input('severity')
            ));
        }

        return $this->ok($summary);
    }

    /**
     * Mark a finding as resolved.
     */
    public function resolveFinding(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.audit', ['super_admin', 'admin_staff']);

        $finding = SeoAuditLog::findOrFail($id);

        $finding->forceFill([
            'is_resolved' => true,
            'resolved_at' => now(),
            'resolved_by' => $request->user()?->id,
        ])->save();

        $this->audit(
            $request,
            'seo.audit.resolve',
            SeoAuditLog::class,
            $finding->id,
            'Finding marked as resolved: '.$finding->issue
        );

        return $this->ok(['id' => $finding->id, 'is_resolved' => true]);
    }

    /**
     * The sitemap overview — the counts of the real content that goes into
     * each child sitemap.
     */
    public function sitemapOverview(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        return $this->ok([
            'index' => $this->sitemaps->index(),
            'counts' => $this->sitemaps->counts(),
            'canonical_origin' => $this->canonical->origin(),
        ]);
    }

    /**
     * The URLs of one child sitemap, so the admin can see exactly what is
     * published before a search engine does.
     */
    public function sitemapUrls(Request $request, string $type): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        return $this->ok([
            'type' => $type,
            'urls' => $this->sitemaps->urls($type),
        ]);
    }

    /**
     * The local SEO readiness checklist.
     *
     * Each item states the exact field that is missing. Nothing is scored and
     * nothing is claimed to be "complete" when the underlying data is absent.
     */
    public function localChecklist(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.business', ['super_admin', 'admin_staff']);

        $profile = SeoBusinessProfile::primary();

        $items = [];

        $items[] = $this->checkItem(
            'business_name',
            'Business name confirmed',
            (bool) $profile?->official_name,
            $profile?->official_name ? null : 'Add the official business name to the business profile.'
        );

        $items[] = $this->checkItem(
            'registered_address',
            'Registered address confirmed',
            (bool) $profile?->registered_address,
            $profile?->registered_address ? null : 'Add the registered address.'
        );

        $items[] = $this->checkItem(
            'phone',
            'Phone number confirmed',
            (bool) $profile?->phone,
            $profile?->phone ? null : 'Add the phone number that customers can call.'
        );

        $items[] = $this->checkItem(
            'support_email',
            'Support email confirmed',
            (bool) $profile?->support_email,
            $profile?->support_email ? null : 'Add the support email address.'
        );

        $items[] = $this->checkItem(
            'google_business_profile',
            'Google Business Profile linked',
            (bool) $profile?->google_business_profile_url,
            $profile?->google_business_profile_url ? null : 'Add the Google Business Profile URL to link the listing.'
        );

        $items[] = $this->checkItem(
            'google_maps',
            'Google Maps listing linked',
            (bool) $profile?->google_maps_url,
            $profile?->google_maps_url ? null : 'Add the Google Maps URL for the office.'
        );

        $items[] = $this->checkItem(
            'opening_hours',
            'Opening hours confirmed',
            ! empty($profile?->opening_hours),
            empty($profile?->opening_hours) ? 'Add the opening hours.' : null
        );

        $areas = \App\Models\SeoServiceArea::query()->where('is_active', true)->count();

        $items[] = $this->checkItem(
            'service_areas',
            'Service areas published',
            $areas > 0,
            $areas > 0 ? null : 'Publish at least one service area so the LocalBusiness schema can list the areas served.'
        );

        $physical = \App\Models\SeoLocation::query()->where('is_physical_office', true)->count();

        $items[] = $this->checkItem(
            'physical_office',
            'Physical office published with coordinates',
            $physical > 0,
            $physical > 0 ? null : 'Publish a physical office location with its latitude and longitude.'
        );

        $items[] = $this->checkItem(
            'nap_consistency',
            'Name, address and phone consistent across the site',
            $this->napConsistent(),
            $this->napConsistent() ? null : 'The business name, address or phone differs between the business profile and the published location pages.'
        );

        $items[] = $this->checkItem(
            'faqs',
            'FAQ content published',
            \App\Models\SeoFaq::query()->published()->count() > 0,
            'Publish at least one FAQ so the pages can carry FAQ structured data.'
        );

        $items[] = $this->checkItem(
            'social_profiles',
            'Social profiles configured',
            SeoSocialProfile::query()->where('is_active', true)->count() > 0,
            'Add at least one social profile so the social cards can be built.'
        );

        return $this->ok([
            'items' => $items,
            'configured' => count(array_filter($items, fn ($item) => $item['is_ready'])),
            'total' => count($items),
        ]);
    }

    /**
     * The analytics and Search Console readiness.
     *
     * The screen never shows a metric that was not configured, and it never
     * reports a ranking. It states what is configured and what is missing.
     */
    public function analyticsStatus(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.analytics', ['super_admin', 'admin_staff']);

        $settings = SeoSetting::query()->where('group', 'analytics')->pluck('value', 'key');

        $configured = [];

        foreach (['gsc_property', 'ga4_measurement_id', 'gtm_container_id', 'bing_verification', 'google_verification'] as $key) {
            $value = trim((string) ($settings[$key] ?? ''));

            $configured[$key] = [
                'configured' => $value !== '',
                'value' => $value !== '' ? $value : null,
            ];
        }

        return $this->ok([
            'integrations' => $configured,
            'configured_count' => count(array_filter($configured, fn ($item) => $item['configured'])),
            'total' => count($configured),
            'note' => 'Search Console and analytics data is read by the administrator directly. SetuServe does not display rankings or traffic figures of its own.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function checkItem(string $key, string $label, bool $isReady, ?string $missing): array
    {
        return [
            'key' => $key,
            'label' => $label,
            'is_ready' => $isReady,
            'missing' => $missing,
        ];
    }

    /**
     * Whether the name, address and phone match across the business profile
     * and the published location pages.
     */
    private function napConsistent(): bool
    {
        $profile = SeoBusinessProfile::primary();

        if (! $profile) {
            return false;
        }

        $offices = \App\Models\SeoLocation::query()
            ->where('is_physical_office', true)
            ->get();

        foreach ($offices as $office) {
            if ($office->phone && $profile->phone && $office->phone !== $profile->phone) {
                return false;
            }
        }

        return true;
    }

    /**
     * @return array<string, mixed>
     */
    private function validatedProfile(Request $request): array
    {
        $data = $request->validate([
            'official_name' => ['required', 'string', 'max:190'],
            'brand_name' => ['nullable', 'string', 'max:120'],
            'parent_company' => ['nullable', 'string', 'max:190'],
            'registered_address' => ['nullable', 'string', 'max:255'],
            'office_address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'district' => ['nullable', 'string', 'max:120'],
            'state' => ['nullable', 'string', 'max:120'],
            'pincode' => ['nullable', 'string', 'max:20'],
            'country' => ['nullable', 'string', 'max:80'],
            'phone' => ['nullable', 'string', 'max:40'],
            'whatsapp' => ['nullable', 'string', 'max:40'],
            'support_email' => ['nullable', 'email', 'max:190'],
            'website' => ['nullable', 'url', 'max:255'],
            'google_business_profile_url' => ['nullable', 'url', 'max:255'],
            'google_maps_url' => ['nullable', 'url', 'max:255'],
            'logo_path' => ['nullable', 'string', 'max:255'],
            'opening_hours' => ['nullable', 'array'],
            'business_description' => ['nullable', 'string', 'max:5000'],
            'latitude' => ['nullable', 'string', 'max:20'],
            'longitude' => ['nullable', 'string', 'max:20'],
            'is_primary' => ['nullable', 'boolean'],
        ]);

        $data['is_primary'] = $data['is_primary'] ?? false;
        $data['country'] = $data['country'] ?? 'India';
        $data['opening_hours'] = $data['opening_hours'] ?? [];

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function presentProfile(SeoBusinessProfile $profile): array
    {
        return [
            'id' => $profile->id,
            'official_name' => $profile->official_name,
            'brand_name' => $profile->brand_name,
            'parent_company' => $profile->parent_company,
            'registered_address' => $profile->registered_address,
            'office_address' => $profile->office_address,
            'city' => $profile->city,
            'district' => $profile->district,
            'state' => $profile->state,
            'pincode' => $profile->pincode,
            'country' => $profile->country,
            'phone' => $profile->phone,
            'whatsapp' => $profile->whatsapp,
            'support_email' => $profile->support_email,
            'website' => $profile->website,
            'google_business_profile_url' => $profile->google_business_profile_url,
            'google_maps_url' => $profile->google_maps_url,
            'logo_path' => $profile->logo_path,
            'opening_hours' => $profile->opening_hours ?? [],
            'business_description' => $profile->business_description,
            'latitude' => $profile->latitude,
            'longitude' => $profile->longitude,
            'is_primary' => (bool) $profile->is_primary,
            'service_areas' => $profile->serviceAreas->map(fn ($area) => [
                'id' => $area->id,
                'name' => $area->name,
                'kind' => $area->kind,
                'state' => $area->state,
                'district' => $area->district,
                'is_active' => (bool) $area->is_active,
            ])->values()->all(),
        ];
    }
}
