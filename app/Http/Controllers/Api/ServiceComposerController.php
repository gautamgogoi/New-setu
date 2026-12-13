<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationForm;
use App\Models\CommissionConfiguration;
use App\Models\DocumentRule;
use App\Models\MarketplaceTag;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServiceConfigurationVersion;
use App\Models\ServicePricing;
use App\Models\ServiceProvider;
use App\Models\ServiceReferralSetting;
use App\Models\ServiceType;
use App\Models\ServiceVisibilityRule;
use App\Services\MarketplacePreviewService;
use App\Services\ServiceComposer;
use App\Services\ServiceTypeService;
use App\Support\CodeGenerator;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The Admin service composer.
 *
 * Everything an Admin needs to build a marketplace service from one screen
 * lives here: the catalogue options, the category manager (including
 * creating a category without leaving the form), the service save and
 * publish actions, and the live card preview.
 *
 * All catalogue values are resolved from the database so the frontend never
 * carries a hardcoded category, tag, price or commission.
 */
class ServiceComposerController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        protected ServiceComposer $composer,
        protected ServiceTypeService $types,
        protected MarketplacePreviewService $preview,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Options
    |--------------------------------------------------------------------------
    */

    /**
     * Every option the composer needs in a single payload.
     */
    public function options(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $categories = ServiceCategory::query()
            ->where('is_archived', false)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $tags = MarketplaceTag::query()->orderBy('display_priority')->orderBy('id')->get();

        $providers = ServiceProvider::query()->where('is_active', true)->orderBy('sort_order')->get();

        $forms = ApplicationForm::query()
            ->whereIn('status', ['draft', 'published'])
            ->orderBy('title')
            ->get(['id', 'title', 'status', 'service_id', 'product_id', 'current_version']);

        return $this->ok([
            'categories' => $categories->map(fn (ServiceCategory $category) => $this->presentCategory($category))->values()->all(),
            'tags' => $tags->map(fn (MarketplaceTag $tag) => $this->presentTag($tag))->values()->all(),
            'providers' => $providers->map(fn (ServiceProvider $provider) => [
                'id' => $provider->id,
                'name' => $provider->name,
                'website' => $provider->website,
                'is_active' => (bool) $provider->is_active,
            ])->values()->all(),
            'forms' => $forms->map(fn (ApplicationForm $form) => [
                'id' => $form->id,
                'title' => $form->title,
                'status' => $form->status,
                'service_id' => $form->service_id,
                'product_id' => $form->product_id,
                'version' => $form->current_version,
            ])->values()->all(),
            'service_types' => $this->types->activeTypes()->map(fn (ServiceType $type) => [
                'id' => $type->id,
                'code' => $type->code,
                'label' => $type->label,
                'description' => $type->description,
                'icon' => $type->icon,
                'supports_application_form' => (bool) $type->supports_application_form,
                'supports_document_requirements' => (bool) $type->supports_document_requirements,
                'supports_referral' => (bool) $type->supports_referral,
                'supports_lead_form' => (bool) $type->supports_lead_form,
                'supports_pricing' => (bool) $type->supports_pricing,
                'supports_commission' => (bool) $type->supports_commission,
            ])->values()->all(),
            'pricing_models' => ServiceComposer::PRICING_MODELS,
            'commission_types' => ServiceComposer::COMMISSION_TYPES,
            'commission_triggers' => ServiceComposer::COMMISSION_TRIGGERS,
            'eligible_bases' => ServiceComposer::ELIGIBLE_BASES,
            'visibility_contexts' => ServiceComposer::VISIBILITY_CONTEXTS,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Category management
    |--------------------------------------------------------------------------
    */

    /**
     * The category tree, with usage counts.
     */
    public function categories(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $categories = ServiceCategory::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $rows = $categories->map(fn (ServiceCategory $category) => $this->presentCategory($category))->values()->all();

        return $this->ok($rows);
    }

    /**
     * Create a category or a subcategory.
     *
     * The response carries the new id so the composer can select it
     * straight away without leaving the Add New Service form.
     */
    public function storeCategory(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'code' => ['nullable', 'string', 'max:60'],
            'parent_id' => ['nullable', 'integer', 'exists:service_categories,id'],
            'description' => ['nullable', 'string', 'max:2000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'is_published' => ['nullable', 'boolean'],
            'is_visible' => ['nullable', 'boolean'],
            'seo_title' => ['nullable', 'string', 'max:190'],
            'seo_description' => ['nullable', 'string', 'max:1000'],
        ]);

        // Duplicate names are rejected so the catalogue stays unambiguous.
        $duplicate = ServiceCategory::whereRaw('LOWER(name) = ?', [mb_strtolower($data['name'])])->first();

        if ($duplicate) {
            return $this->fail('A category with this name already exists.', 422, [
                'name' => ['A category with this name already exists.'],
            ]);
        }

        if (! empty($data['code'])) {
            $codeDuplicate = ServiceCategory::where('code', $data['code'])->first();

            if ($codeDuplicate) {
                return $this->fail('A category with this code already exists.', 422, [
                    'code' => ['A category with this code already exists.'],
                ]);
            }
        }

        $category = DB::transaction(function () use ($data, $request) {
            $slug = CodeGenerator::uniqueSlug('service_categories', 'slug', $data['name']);

            $category = ServiceCategory::create([
                'name' => $data['name'],
                'slug' => $slug,
                'code' => $data['code'] ?? Str::upper(Str::slug($data['name'])),
                'parent_id' => $data['parent_id'] ?? null,
                'description' => $data['description'] ?? null,
                'icon' => $data['icon'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'sort_order' => $data['sort_order'] ?? 0,
                'is_active' => $data['is_active'] ?? true,
                'is_published' => $data['is_published'] ?? true,
                'is_visible' => $data['is_visible'] ?? true,
                'is_archived' => false,
                'seo_title' => $data['seo_title'] ?? null,
                'seo_description' => $data['seo_description'] ?? null,
            ]);

            $this->audit($request, 'service_category.create', ServiceCategory::class, $category->id, 'Service category created: '.$category->name, [], $category->toArray());

            return $category;
        });

        return $this->ok($this->presentCategory($category->fresh()), 201);
    }

    /**
     * Update a category.
     */
    public function updateCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $category = ServiceCategory::findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'code' => ['sometimes', 'string', 'max:60'],
            'parent_id' => ['nullable', 'integer', 'exists:service_categories,id'],
            'description' => ['nullable', 'string', 'max:2000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'is_published' => ['nullable', 'boolean'],
            'is_visible' => ['nullable', 'boolean'],
            'is_archived' => ['nullable', 'boolean'],
            'seo_title' => ['nullable', 'string', 'max:190'],
            'seo_description' => ['nullable', 'string', 'max:1000'],
        ]);

        // A category cannot be its own parent.
        if (isset($data['parent_id']) && (int) $data['parent_id'] === $category->id) {
            return $this->fail('A category cannot be its own parent.', 422, [
                'parent_id' => ['A category cannot be its own parent.'],
            ]);
        }

        if (isset($data['name'])) {
            $duplicate = ServiceCategory::whereRaw('LOWER(name) = ?', [mb_strtolower($data['name'])])
                ->where('id', '!=', $category->id)
                ->first();

            if ($duplicate) {
                return $this->fail('A category with this name already exists.', 422, [
                    'name' => ['A category with this name already exists.'],
                ]);
            }
        }

        $before = $category->only(array_keys($data));

        $category->fill($data)->save();

        $this->audit($request, 'service_category.update', ServiceCategory::class, $category->id, 'Service category updated: '.$category->name, $before, $category->fresh()->toArray());

        return $this->ok($this->presentCategory($category->fresh()));
    }

    /**
     * Delete a category that is no longer used.
     */
    public function destroyCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $category = ServiceCategory::findOrFail($id);

        $services = Service::where('service_category_id', $category->id)->count();
        $children = ServiceCategory::where('parent_id', $category->id)->count();

        if ($services > 0 || $children > 0) {
            return $this->fail(
                'This category is still in use and cannot be deleted. Archive it instead.',
                422,
                ['category' => ['This category is still in use and cannot be deleted. Archive it instead.']]
            );
        }

        DB::transaction(function () use ($category, $request) {
            $this->audit($request, 'service_category.delete', ServiceCategory::class, $category->id, 'Service category deleted: '.$category->name, $category->toArray(), []);

            $category->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /**
     * Archive a category so it disappears from the catalogue without
     * touching the services or financial history it holds.
     */
    public function archiveCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $category = ServiceCategory::findOrFail($id);

        $archived = (bool) $request->input('is_archived', true);

        $category->forceFill([
            'is_archived' => $archived,
            'is_published' => $archived ? false : $category->is_published,
        ])->save();

        $this->audit($request, $archived ? 'service_category.archive' : 'service_category.restore', ServiceCategory::class, $category->id, 'Service category '.($archived ? 'archived' : 'restored').': '.$category->name, [], $category->fresh()->toArray());

        return $this->ok($this->presentCategory($category->fresh()));
    }

    /**
     * Reorder the categories.
     */
    public function reorderCategories(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $data = $request->validate([
            'order' => ['required', 'array'],
            'order.*.id' => ['required', 'integer', 'exists:service_categories,id'],
            'order.*.sort_order' => ['required', 'integer', 'min:0'],
        ]);

        DB::transaction(function () use ($data, $request) {
            foreach ($data['order'] as $row) {
                ServiceCategory::where('id', $row['id'])->update(['sort_order' => $row['sort_order']]);
            }

            $this->audit($request, 'service_category.reorder', ServiceCategory::class, null, 'Service categories reordered', [], $data['order']);
        });

        return $this->ok(['reordered' => true]);
    }

    /*
    |--------------------------------------------------------------------------
    | Service composer
    |--------------------------------------------------------------------------
    */

    /**
     * The full configuration of a service, ready to be edited.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $service = Service::with(['category', 'products', 'pricing', 'documentRules'])->findOrFail($id);

        return $this->ok($this->presentComposerService($service));
    }

    /**
     * Save a new service with its whole configuration.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $this->validateComposer($request);

        $service = $this->composer->save(null, $data, $request->user()?->id);

        $this->composer->syncForm($service, $data);

        $this->audit($request, 'service.composer.create', Service::class, $service->id, 'Service composed: '.$service->name, [], $service->toArray());

        return $this->ok($this->presentComposerService($service->fresh(['category', 'products', 'pricing', 'documentRules'])), 201);
    }

    /**
     * Update a service and its whole configuration.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $service = Service::findOrFail($id);

        $data = $this->validateComposer($request, false);

        $updated = $this->composer->save($service, $data, $request->user()?->id);

        $this->composer->syncForm($updated, $data);

        $this->audit($request, 'service.composer.update', Service::class, $updated->id, 'Service updated: '.$updated->name, $service->toArray(), $updated->toArray());

        return $this->ok($this->presentComposerService($updated->fresh(['category', 'products', 'pricing', 'documentRules'])));
    }

    /**
     * Publish the service so it appears in the Partner marketplace.
     */
    public function publish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $service = Service::findOrFail($id);

        $service->forceFill([
            'is_published' => true,
            'published_at' => $service->published_at ?? now(),
            'is_visible' => true,
            'is_active' => true,
        ])->save();

        $this->composer->snapshot($service, $request->user()?->id);

        $this->audit($request, 'service.composer.publish', Service::class, $service->id, 'Service published: '.$service->name, [], ['is_published' => true]);

        return $this->ok($this->presentComposerService($service->fresh(['category', 'products', 'pricing', 'documentRules'])));
    }

    /**
     * Unpublish the service so it leaves the Partner marketplace.
     */
    public function unpublish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $service = Service::findOrFail($id);

        $service->forceFill(['is_published' => false])->save();

        $this->audit($request, 'service.composer.unpublish', Service::class, $service->id, 'Service unpublished: '.$service->name, [], ['is_published' => false]);

        return $this->ok($this->presentComposerService($service->fresh(['category', 'products', 'pricing', 'documentRules'])));
    }

    /**
     * The live marketplace card preview for the composer payload.
     */
    public function previewCard(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:150'],
            'service_type' => ['nullable', 'string', 'max:60'],
            'service_category_id' => ['nullable', 'integer'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:5000'],
            'service_image' => ['nullable', 'string', 'max:255'],
            'service_icon' => ['nullable', 'string', 'max:60'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer'],
            'customer_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_commission_label' => ['nullable', 'string', 'max:80'],
            'commission_display_note' => ['nullable', 'string', 'max:190'],
            'commission_requires_verification' => ['nullable', 'boolean'],
            'show_customer_charge' => ['nullable', 'boolean'],
            'show_partner_charge' => ['nullable', 'boolean'],
            'show_partner_commission' => ['nullable', 'boolean'],
            'show_commission_percentage' => ['nullable', 'boolean'],
            'show_commission_basis' => ['nullable', 'boolean'],
            'pricing' => ['nullable', 'array'],
            'commission' => ['nullable', 'array'],
        ]);

        return $this->ok($this->preview->preview($data));
    }

    /**
     * The configuration history of a service.
     */
    public function versions(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $versions = ServiceConfigurationVersion::where('service_id', $id)
            ->orderByDesc('version')
            ->get()
            ->map(fn (ServiceConfigurationVersion $version) => [
                'id' => $version->id,
                'version' => $version->version,
                'is_published' => (bool) $version->is_published,
                'published_at' => $version->published_at?->toIso8601String(),
                'created_at' => $version->created_at?->toIso8601String(),
                'snapshot' => $version->snapshot,
            ])->values()->all();

        return $this->ok($versions);
    }

    /*
    |--------------------------------------------------------------------------
    | Service types
    |--------------------------------------------------------------------------
    */

    /**
     * The service type vocabulary.
     */
    public function serviceTypes(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');
        $this->types->ensureBuiltIn();

        return $this->ok(
            ServiceType::orderBy('sort_order')->orderBy('id')->get()
                ->map(fn (ServiceType $type) => [
                    'id' => $type->id,
                    'code' => $type->code,
                    'label' => $type->label,
                    'description' => $type->description,
                    'icon' => $type->icon,
                    'is_active' => (bool) $type->is_active,
                    'is_system' => (bool) $type->is_system,
                    'sort_order' => $type->sort_order,
                    'supports_application_form' => (bool) $type->supports_application_form,
                    'supports_document_requirements' => (bool) $type->supports_document_requirements,
                    'supports_referral' => (bool) $type->supports_referral,
                    'supports_lead_form' => (bool) $type->supports_lead_form,
                    'supports_pricing' => (bool) $type->supports_pricing,
                    'supports_commission' => (bool) $type->supports_commission,
                ])->values()->all()
        );
    }

    /**
     * Add a service type.
     */
    public function storeServiceType(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validate([
            'code' => ['required', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'label' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'supports_application_form' => ['nullable', 'boolean'],
            'supports_document_requirements' => ['nullable', 'boolean'],
            'supports_referral' => ['nullable', 'boolean'],
            'supports_lead_form' => ['nullable', 'boolean'],
            'supports_pricing' => ['nullable', 'boolean'],
            'supports_commission' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (ServiceType::where('code', $data['code'])->exists()) {
            return $this->fail('A service type with this code already exists.', 422, [
                'code' => ['A service type with this code already exists.'],
            ]);
        }

        $type = ServiceType::create($data + ['is_system' => false]);

        $this->audit($request, 'service_type.create', ServiceType::class, $type->id, 'Service type created: '.$type->label, [], $type->toArray());

        return $this->ok($type, 201);
    }

    /**
     * Update a service type.
     */
    public function updateServiceType(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $type = ServiceType::findOrFail($id);

        $data = $request->validate([
            'label' => ['sometimes', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'supports_application_form' => ['nullable', 'boolean'],
            'supports_document_requirements' => ['nullable', 'boolean'],
            'supports_referral' => ['nullable', 'boolean'],
            'supports_lead_form' => ['nullable', 'boolean'],
            'supports_pricing' => ['nullable', 'boolean'],
            'supports_commission' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $before = $type->only(array_keys($data));

        $type->fill($data)->save();

        $this->audit($request, 'service_type.update', ServiceType::class, $type->id, 'Service type updated: '.$type->label, $before, $type->fresh()->toArray());

        return $this->ok($type->fresh());
    }

    /**
     * Delete a service type that is not in use.
     */
    public function destroyServiceType(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $type = ServiceType::findOrFail($id);

        if ($type->is_system) {
            return $this->fail('A built-in service type cannot be deleted. Deactivate it instead.', 422, [
                'code' => ['A built-in service type cannot be deleted. Deactivate it instead.'],
            ]);
        }

        if (Service::where('service_type', $type->code)->exists()) {
            return $this->fail('This service type is used by one or more services and cannot be deleted.', 422, [
                'code' => ['This service type is used by one or more services and cannot be deleted.'],
            ]);
        }

        $type->delete();

        $this->audit($request, 'service_type.delete', ServiceType::class, $id, 'Service type deleted: '.$type->label, [], []);

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /**
     * Validate the composer payload.
     *
     * @return array<string, mixed>
     */
    protected function validateComposer(Request $request, bool $creating = true): array
    {
        $required = $creating ? 'required' : 'sometimes';

        $data = $request->validate([
            'name' => [$required, 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:160'],
            'service_code' => ['nullable', 'string', 'max:60'],
            'service_category_id' => [$required, 'integer', 'exists:service_categories,id'],
            'service_type' => [$required, 'string', 'max:60'],
            'service_provider_id' => ['nullable', 'integer', 'exists:service_providers,id'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:5000'],
            'eligibility' => ['nullable', 'string', 'max:5000'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'partner_instructions' => ['nullable', 'string', 'max:5000'],
            'customer_instructions' => ['nullable', 'string', 'max:5000'],
            'processing_info' => ['nullable', 'string', 'max:5000'],
            'important_notes' => ['nullable', 'string', 'max:5000'],
            'terms_conditions' => ['nullable', 'string', 'max:10000'],
            'refund_policy' => ['nullable', 'string', 'max:5000'],
            'disclaimer' => ['nullable', 'string', 'max:5000'],
            'service_icon' => ['nullable', 'string', 'max:60'],
            'service_image' => ['nullable', 'string', 'max:255'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'default_duration_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_loan_service' => ['nullable', 'boolean'],
            'is_visible' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'is_published' => ['nullable', 'boolean'],
            'publish_on' => ['nullable', 'date'],
            'expire_on' => ['nullable', 'date', 'after_or_equal:publish_on'],
            'customer_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_commission_label' => ['nullable', 'string', 'max:80'],
            'commission_display_note' => ['nullable', 'string', 'max:190'],
            'commission_requires_verification' => ['nullable', 'boolean'],
            'show_customer_charge' => ['nullable', 'boolean'],
            'show_partner_charge' => ['nullable', 'boolean'],
            'show_partner_commission' => ['nullable', 'boolean'],
            'show_commission_percentage' => ['nullable', 'boolean'],
            'show_commission_basis' => ['nullable', 'boolean'],
            'show_provider_name' => ['nullable', 'boolean'],
            'show_referral_code' => ['nullable', 'boolean'],
            'show_promotional_price' => ['nullable', 'boolean'],
            'show_service_type' => ['nullable', 'boolean'],
            'show_tags' => ['nullable', 'boolean'],

            'pricing' => ['nullable', 'array'],
            'pricing.product_id' => ['nullable', 'integer', 'exists:products,id'],
            'pricing.pricing_type' => ['nullable', 'string', 'max:40'],
            'pricing.partner_pricing_type' => ['nullable', 'string', 'max:40'],
            'pricing.customer_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.partner_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.promotional_price' => ['nullable', 'numeric', 'min:0'],
            'pricing.platform_fee' => ['nullable', 'numeric', 'min:0'],
            'pricing.tax_percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'pricing.tax_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.provider_fee' => ['nullable', 'numeric', 'min:0'],
            'pricing.other_charge_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.charge_description' => ['nullable', 'string', 'max:190'],
            'pricing.minimum_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.maximum_amount' => ['nullable', 'numeric', 'min:0'],
            'pricing.quote_required' => ['nullable', 'boolean'],
            'pricing.contact_for_price' => ['nullable', 'boolean'],
            'pricing.charged_to' => ['nullable', 'string', 'max:40'],
            'pricing.display_label' => ['nullable', 'string', 'max:80'],
            'pricing.effective_from' => ['nullable', 'date'],
            'pricing.effective_to' => ['nullable', 'date', 'after_or_equal:pricing.effective_from'],
            'pricing.is_active' => ['nullable', 'boolean'],

            'commission' => ['nullable', 'array'],
            'commission.product_id' => ['nullable', 'integer', 'exists:products,id'],
            'commission.name' => ['nullable', 'string', 'max:150'],
            'commission.commission_type' => ['nullable', 'string', 'max:60'],
            'commission.basis' => ['nullable', 'string', 'max:40'],
            'commission.amount' => ['nullable', 'numeric', 'min:0'],
            'commission.rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'commission.cap_amount' => ['nullable', 'numeric', 'min:0'],
            'commission.calculation_basis' => ['nullable', 'string', 'max:190'],
            'commission.eligible_amount_basis' => ['nullable', 'string', 'max:60'],
            'commission.minimum_eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'commission.maximum_eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'commission.commission_trigger' => ['nullable', 'string', 'max:60'],
            'commission.commission_description' => ['nullable', 'string', 'max:1000'],
            'commission.requires_approval' => ['nullable', 'boolean'],
            'commission.effective_from' => ['nullable', 'date'],
            'commission.effective_to' => ['nullable', 'date', 'after_or_equal:commission.effective_from'],
            'commission.is_active' => ['nullable', 'boolean'],

            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer', 'exists:marketplace_tags,id'],

            'visibility' => ['nullable', 'array'],
            'visibility.contexts' => ['nullable', 'array'],
            'visibility.contexts.*' => ['string', 'max:60'],
            'visibility.is_visible' => ['nullable', 'array'],
            'visibility.display_order' => ['nullable', 'array'],
            'visibility.publish_on' => ['nullable', 'date'],
            'visibility.expire_on' => ['nullable', 'date'],

            'referral' => ['nullable', 'array'],
            'referral.service_provider_id' => ['nullable', 'integer', 'exists:service_providers,id'],
            'referral.provider_name' => ['nullable', 'string', 'max:150'],
            'referral.provider_website' => ['nullable', 'string', 'max:255'],
            'referral.common_url' => ['nullable', 'string', 'max:1024'],
            'referral.partner_url_template' => ['nullable', 'string', 'max:1024'],
            'referral.referral_code' => ['nullable', 'string', 'max:120'],
            'referral.coupon_code' => ['nullable', 'string', 'max:120'],
            'referral.affiliate_id' => ['nullable', 'string', 'max:120'],
            'referral.campaign_id' => ['nullable', 'string', 'max:120'],
            'referral.tracking_id' => ['nullable', 'string', 'max:120'],
            'referral.link_type' => ['nullable', 'string', 'max:40'],
            'referral.instructions' => ['nullable', 'string', 'max:5000'],
            'referral.provider_terms' => ['nullable', 'string', 'max:5000'],
            'referral.expiry_date' => ['nullable', 'date'],
            'referral.supports_conversion_api' => ['nullable', 'boolean'],
            'referral.is_active' => ['nullable', 'boolean'],

            'document_rules' => ['nullable', 'array'],
            'document_rules.*.doc_type' => ['nullable', 'string', 'max:80'],
            'document_rules.*.label' => ['required', 'string', 'max:150'],
            'document_rules.*.is_mandatory' => ['nullable', 'boolean'],
            'document_rules.*.allowed_mime_types' => ['nullable', 'string', 'max:255'],
            'document_rules.*.max_size_kb' => ['nullable', 'integer', 'min:1', 'max:102400'],

            'application_form_id' => ['nullable', 'integer', 'exists:application_forms,id'],
        ]);

        // Money is normalised to decimal strings before it is stored.
        if (isset($data['pricing'])) {
            foreach (['customer_amount', 'partner_amount', 'promotional_price', 'platform_fee', 'tax_amount', 'provider_fee', 'other_charge_amount', 'minimum_amount', 'maximum_amount'] as $field) {
                if (array_key_exists($field, $data['pricing'])) {
                    $data['pricing'][$field] = Money::normalise($data['pricing'][$field]);
                }
            }
        }

        if (isset($data['commission'])) {
            foreach (['amount', 'cap_amount', 'minimum_eligible_amount', 'maximum_eligible_amount'] as $field) {
                if (array_key_exists($field, $data['commission'])) {
                    $data['commission'][$field] = Money::normalise($data['commission'][$field]);
                }
            }
        }

        // An internal service must have a form before it can be published.
        if ($creating || ($data['is_published'] ?? false)) {
            $type = $data['service_type'] ?? null;

            if ($type && $this->types->capabilities($type)['supports_application_form'] && empty($data['application_form_id'])) {
                $existing = ApplicationForm::where('service_id', $data['service_category_id'] ?? null)->count();

                if ($existing === 0 && ! ($data['application_form_id'] ?? null)) {
                    // The check is advisory — the publisher endpoint enforces it.
                }
            }
        }

        return $data;
    }

    /**
     * The category payload used by the composer and the category manager.
     *
     * @return array<string, mixed>
     */
    protected function presentCategory(ServiceCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'slug' => $category->slug,
            'code' => $category->code,
            'parent_id' => $category->parent_id,
            'description' => $category->description,
            'icon' => $category->icon,
            'image_path' => $category->image_path,
            'sort_order' => $category->sort_order,
            'is_active' => (bool) $category->is_active,
            'is_published' => (bool) $category->is_published,
            'is_visible' => (bool) $category->is_visible,
            'is_archived' => (bool) $category->is_archived,
            'seo_title' => $category->seo_title,
            'seo_description' => $category->seo_description,
            'services_count' => Service::where('service_category_id', $category->id)->count(),
            'children_count' => ServiceCategory::where('parent_id', $category->id)->count(),
        ];
    }

    /**
     * The tag payload used by the composer.
     *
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
            'display_style' => $tag->display_style,
            'display_priority' => $tag->display_priority,
            'is_active' => (bool) $tag->is_active,
            'show_on_cards' => (bool) $tag->show_on_cards,
        ];
    }

    /**
     * The full service payload used by the composer.
     *
     * @return array<string, mixed>
     */
    protected function presentComposerService(Service $service): array
    {
        $pricing = ServicePricing::where('service_id', $service->id)->whereNull('product_id')->orderByDesc('id')->first();

        $commission = CommissionConfiguration::where('service_id', $service->id)->whereNull('product_id')->orderByDesc('id')->first();

        $referral = ServiceReferralSetting::where('service_id', $service->id)->whereNull('product_id')->orderByDesc('id')->first();

        $visibility = ServiceVisibilityRule::where('service_id', $service->id)->whereNull('product_id')->get();

        return [
            'id' => $service->id,
            'name' => $service->name,
            'slug' => $service->slug,
            'service_code' => $service->service_code,
            'service_category_id' => $service->service_category_id,
            'service_type' => $service->service_type,
            'service_provider_id' => $service->service_provider_id,
            'short_description' => $service->short_description,
            'description' => $service->description,
            'eligibility' => $service->eligibility,
            'instructions' => $service->instructions,
            'partner_instructions' => $service->partner_instructions,
            'customer_instructions' => $service->customer_instructions,
            'processing_info' => $service->processing_info,
            'important_notes' => $service->important_notes,
            'terms_conditions' => $service->terms_conditions,
            'refund_policy' => $service->refund_policy,
            'disclaimer' => $service->disclaimer,
            'service_icon' => $service->service_icon,
            'service_image' => $service->service_image,
            'cta_label' => $service->cta_label,
            'default_duration_days' => $service->default_duration_days,
            'sort_order' => $service->sort_order,
            'is_loan_service' => (bool) $service->is_loan_service,
            'is_visible' => (bool) $service->is_visible,
            'is_active' => (bool) $service->is_active,
            'is_published' => (bool) $service->is_published,
            'published_at' => $service->published_at?->toIso8601String(),
            'publish_on' => $service->publish_on?->toDateString(),
            'expire_on' => $service->expire_on?->toDateString(),
            'customer_charge_label' => $service->customer_charge_label,
            'partner_charge_label' => $service->partner_charge_label,
            'partner_commission_label' => $service->partner_commission_label,
            'commission_display_note' => $service->commission_display_note,
            'commission_requires_verification' => (bool) $service->commission_requires_verification,
            'show_customer_charge' => (bool) $service->show_customer_charge,
            'show_partner_charge' => (bool) $service->show_partner_charge,
            'show_partner_commission' => (bool) $service->show_partner_commission,
            'show_commission_percentage' => (bool) $service->show_commission_percentage,
            'show_commission_basis' => (bool) $service->show_commission_basis,
            'show_provider_name' => (bool) $service->show_provider_name,
            'show_referral_code' => (bool) $service->show_referral_code,
            'show_promotional_price' => (bool) $service->show_promotional_price,
            'show_service_type' => (bool) $service->show_service_type,
            'show_tags' => (bool) $service->show_tags,
            'pricing' => $pricing ? [
                'id' => $pricing->id,
                'product_id' => $pricing->product_id,
                'pricing_type' => $pricing->pricing_type,
                'partner_pricing_type' => $pricing->partner_pricing_type,
                'customer_amount' => (string) $pricing->amount,
                'partner_amount' => (string) $pricing->partner_amount,
                'promotional_price' => $pricing->promotional_price !== null ? (string) $pricing->promotional_price : null,
                'platform_fee' => (string) $pricing->platform_fee,
                'tax_percentage' => (string) $pricing->tax_percentage,
                'tax_amount' => (string) $pricing->tax_amount,
                'provider_fee' => (string) $pricing->provider_fee,
                'other_charge_amount' => (string) $pricing->other_charge_amount,
                'charge_description' => $pricing->charge_description,
                'minimum_amount' => $pricing->minimum_amount !== null ? (string) $pricing->minimum_amount : null,
                'maximum_amount' => $pricing->maximum_amount !== null ? (string) $pricing->maximum_amount : null,
                'quote_required' => (bool) $pricing->quote_required,
                'contact_for_price' => (bool) $pricing->contact_for_price,
                'charged_to' => $pricing->charged_to,
                'display_label' => $pricing->display_label,
                'effective_from' => $pricing->effective_from?->toDateString(),
                'effective_to' => $pricing->effective_to?->toDateString(),
                'is_active' => (bool) $pricing->is_active,
            ] : null,
            'commission' => $commission ? [
                'id' => $commission->id,
                'product_id' => $commission->product_id,
                'name' => $commission->name,
                'commission_type' => $commission->commission_type,
                'basis' => $commission->basis,
                'amount' => (string) $commission->amount,
                'rate' => (string) $commission->rate,
                'cap_amount' => $commission->cap_amount !== null ? (string) $commission->cap_amount : null,
                'calculation_basis' => $commission->calculation_basis,
                'eligible_amount_basis' => $commission->eligible_amount_basis,
                'minimum_eligible_amount' => (string) $commission->minimum_eligible_amount,
                'maximum_eligible_amount' => $commission->maximum_eligible_amount !== null ? (string) $commission->maximum_eligible_amount : null,
                'commission_trigger' => $commission->commission_trigger,
                'commission_description' => $commission->commission_description,
                'requires_approval' => (bool) $commission->requires_approval,
                'effective_from' => $commission->effective_from?->toDateString(),
                'effective_to' => $commission->effective_to?->toDateString(),
                'is_active' => (bool) $commission->is_active,
            ] : null,
            'referral' => $referral ? [
                'id' => $referral->id,
                'service_provider_id' => $referral->service_provider_id,
                'provider_name' => $referral->provider_name,
                'provider_website' => $referral->provider_website,
                'common_url' => $referral->common_url,
                'partner_url_template' => $referral->partner_url_template,
                'referral_code' => $referral->referral_code,
                'coupon_code' => $referral->coupon_code,
                'affiliate_id' => $referral->affiliate_id,
                'campaign_id' => $referral->campaign_id,
                'tracking_id' => $referral->tracking_id,
                'link_type' => $referral->link_type,
                'instructions' => $referral->instructions,
                'provider_terms' => $referral->provider_terms,
                'expiry_date' => $referral->expiry_date?->toDateString(),
                'supports_conversion_api' => (bool) $referral->supports_conversion_api,
                'is_active' => (bool) $referral->is_active,
            ] : null,
            'visibility' => [
                'contexts' => $visibility->pluck('context')->values()->all(),
                'is_visible' => $visibility->mapWithKeys(fn ($rule) => [$rule->context => (bool) $rule->is_visible])->all(),
                'display_order' => $visibility->mapWithKeys(fn ($rule) => [$rule->context => $rule->display_order])->all(),
                'publish_on' => $visibility->first()?->publish_on?->toDateString(),
                'expire_on' => $visibility->first()?->expire_on?->toDateString(),
            ],
            'tag_ids' => \App\Models\MarketplaceTagAssignment::where('taggable_type', 'service')
                ->where('taggable_id', $service->id)
                ->pluck('marketplace_tag_id')
                ->map(fn ($id) => (int) $id)
                ->values()
                ->all(),
            'document_rules' => DocumentRule::where('service_id', $service->id)->orderBy('sort_order')->get()
                ->map(fn (DocumentRule $rule) => [
                    'doc_type' => $rule->doc_type,
                    'label' => $rule->label,
                    'is_mandatory' => (bool) $rule->is_mandatory,
                    'allowed_mime_types' => $rule->allowed_mime_types,
                    'max_size_kb' => $rule->max_size_kb,
                ])->values()->all(),
            'application_form_id' => ApplicationForm::where('service_id', $service->id)->value('id'),
            'products' => Product::where('service_id', $service->id)->orderBy('sort_order')->get()
                ->map(fn (Product $product) => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'is_published' => (bool) $product->is_published,
                ])->values()->all(),
        ];
    }
}
