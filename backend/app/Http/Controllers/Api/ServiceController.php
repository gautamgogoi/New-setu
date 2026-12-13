<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\DocumentRuleRequest;
use App\Http\Requests\PricingRequest;
use App\Http\Requests\ProductRequest;
use App\Http\Requests\ServiceCategoryRequest;
use App\Http\Requests\ServiceRequest;
use App\Http\Requests\VisibilityRequest;
use App\Models\Application;
use App\Models\ApplicationForm;
use App\Models\DocumentRule;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServicePricing;
use App\Support\CodeGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ServiceController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $query = Service::query();

        if ($request->filled('category_id')) {
            $query->where('service_category_id', $request->input('category_id'));
        }

        if ($request->has('is_active') && $request->input('is_active') !== null && $request->input('is_active') !== '') {
            $query->where('is_active', $request->boolean('is_active'));
        }

        if ($request->has('is_visible') && $request->input('is_visible') !== null && $request->input('is_visible') !== '') {
            $query->where('is_visible', $request->boolean('is_visible'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', '%'.$search.'%')
                    ->orWhere('slug', 'like', '%'.$search.'%')
                    ->orWhere('description', 'like', '%'.$search.'%');
            });
        }

        $query->orderBy('sort_order')->orderBy('id');

        $paginator = $query->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(fn ($service) => $this->presentService($service))->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $service = Service::findOrFail($id);

        return $this->ok($this->presentService($service, true));
    }

    protected function presentService(Service $service, bool $withChildren = false): array
    {
        $data = $service->toArray();

        $data['category'] = ServiceCategory::find($service->service_category_id);
        $data['products_count'] = Product::where('service_id', $service->id)->count();
        $data['pricing_count'] = ServicePricing::where('service_id', $service->id)->count();

        if ($withChildren) {
            $data['products'] = Product::where('service_id', $service->id)->orderBy('sort_order')->orderBy('id')->get();
            $data['pricing'] = ServicePricing::where('service_id', $service->id)->orderBy('id')->get();
            $data['document_rules'] = DocumentRule::where('service_id', $service->id)->orderBy('sort_order')->orderBy('id')->get();
            $data['application_forms'] = ApplicationForm::where('service_id', $service->id)->get(['id', 'title', 'slug', 'status', 'current_version']);
        }

        return $data;
    }

    public function store(ServiceRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validated();

        $service = DB::transaction(function () use ($data, $request) {
            $slug = $data['slug'] ?? null;

            if ($slug) {
                $slug = CodeGenerator::uniqueSlug('services', 'slug', $slug);
            } else {
                $slug = CodeGenerator::uniqueSlug('services', 'slug', $data['name']);
            }

            $service = Service::create([
                'service_category_id' => $data['service_category_id'],
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'eligibility' => $data['eligibility'] ?? null,
                'instructions' => $data['instructions'] ?? null,
                'customer_price' => $this->money($data['customer_price'] ?? 0),
                'partner_service_charge' => $this->money($data['partner_service_charge'] ?? 0),
                'default_duration_days' => $data['default_duration_days'] ?? null,
                'is_loan_service' => $data['is_loan_service'] ?? false,
                'is_visible' => $data['is_visible'] ?? true,
                'is_active' => $data['is_active'] ?? true,
                'sort_order' => $data['sort_order'] ?? 0,
                'service_type' => $data['service_type'] ?? 'internal_application',
                'service_provider_id' => $data['service_provider_id'] ?? null,
                'short_description' => $data['short_description'] ?? null,
                'service_icon' => $data['service_icon'] ?? null,
                'service_image' => $data['service_image'] ?? null,
                'terms_conditions' => $data['terms_conditions'] ?? null,
            ]);

            $this->applyDisplayFlags($service, $data);

            $this->audit($request, 'service.create', Service::class, $service->id, 'Service created: '.$service->name, [], $service->toArray());

            return $service;
        });

        return $this->ok($service, 201);
    }

    public function update(ServiceRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $service = Service::findOrFail($id);
        $data = $request->validated();

        $updated = DB::transaction(function () use ($service, $data, $request) {
            $before = $service->only(array_keys($data));

            if (! empty($data['slug'])) {
                $data['slug'] = CodeGenerator::uniqueSlug('services', 'slug', $data['slug'], $service->id);
            }

            foreach (['customer_price', 'partner_service_charge'] as $moneyField) {
                if (array_key_exists($moneyField, $data)) {
                    $data[$moneyField] = $this->money($data[$moneyField]);
                }
            }

            $service->fill($data)->save();

            $this->applyDisplayFlags($service, $data);

            $this->audit($request, 'service.update', Service::class, $service->id, 'Service updated: '.$service->name, $before, $service->fresh()->toArray());

            return $service->fresh(['category', 'products', 'pricing']);
        });

        return $this->ok($updated);
    }

    /**
     * Apply the admin display switches to a service. They are copied
     * explicitly rather than mass assigned so a new column can never be
     * written by accident.
     *
     * @param  array<string, mixed>  $data
     */
    protected function applyDisplayFlags(Service $service, array $data): void
    {
        $flags = [
            'show_customer_charge',
            'show_partner_charge',
            'show_partner_commission',
            'show_commission_percentage',
            'show_commission_basis',
            'show_provider_name',
            'show_referral_code',
            'show_promotional_price',
            'show_service_type',
            'show_tags',
            'commission_requires_verification',
        ];

        $labels = [
            'customer_charge_label',
            'partner_charge_label',
            'partner_commission_label',
        ];

        $notes = ['commission_display_note'];

        $changed = false;

        foreach ($flags as $flag) {
            if (array_key_exists($flag, $data)) {
                $service->{$flag} = (bool) $data[$flag];
                $changed = true;
            }
        }

        foreach ($labels as $label) {
            if (array_key_exists($label, $data)) {
                $service->{$label} = $data[$label];
                $changed = true;
            }
        }

        foreach ($notes as $note) {
            if (array_key_exists($note, $data)) {
                $service->{$note} = $data[$note];
                $changed = true;
            }
        }

        if ($changed) {
            $service->save();
        }
    }

    /**
     * Publish a service so it appears in the Partner marketplace.
     */
    public function publish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $service = Service::findOrFail($id);

        $service->forceFill([
            'is_published' => true,
            'published_at' => $service->published_at ?? now(),
            'is_visible' => true,
        ])->save();

        $this->audit($request, 'service.publish', Service::class, $service->id, 'Service published: '.$service->name, [], [
            'is_published' => true,
        ]);

        return $this->ok($service->fresh());
    }

    /**
     * Unpublish a service so it disappears from the Partner marketplace.
     *
     * Historical applications are untouched.
     */
    public function unpublish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $service = Service::findOrFail($id);

        $service->forceFill(['is_published' => false])->save();

        $this->audit($request, 'service.unpublish', Service::class, $service->id, 'Service unpublished: '.$service->name, [], [
            'is_published' => false,
        ]);

        return $this->ok($service->fresh());
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $service = Service::findOrFail($id);

        $applications = Application::where('service_id', $service->id)->count();

        if ($applications > 0) {
            return $this->fail(
                'This service has '.$applications.' application(s) and cannot be deleted. Deactivate it instead.',
                422,
                ['service' => ['This service has applications and cannot be deleted. Deactivate it instead.']]
            );
        }

        DB::transaction(function () use ($service, $request) {
            $this->audit($request, 'service.delete', Service::class, $service->id, 'Service deleted: '.$service->name, $service->toArray(), []);

            $service->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $service->id]);
    }

    /**
     * Category endpoints.
     */
    public function categories(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $query = ServiceCategory::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where('name', 'like', '%'.$search.'%');
        }

        if ($request->has('is_active') && $request->input('is_active') !== null && $request->input('is_active') !== '') {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $query->orderBy('sort_order')->orderBy('id');

        $categories = $query->get()->map(function (ServiceCategory $category) {
            $data = $category->toArray();
            $data['services_count'] = Service::where('service_category_id', $category->id)->count();

            return $data;
        });

        return $this->ok($categories);
    }

    public function storeCategory(ServiceCategoryRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validated();

        $category = DB::transaction(function () use ($data, $request) {
            $slug = CodeGenerator::uniqueSlug('service_categories', 'slug', $data['slug'] ?? $data['name']);

            $category = ServiceCategory::create([
                'name' => $data['name'],
                'slug' => $slug,
                'icon' => $data['icon'] ?? null,
                'description' => $data['description'] ?? null,
                'sort_order' => $data['sort_order'] ?? 0,
                'is_active' => $data['is_active'] ?? true,
                'parent_id' => $data['parent_id'] ?? null,
                'code' => $data['code'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'is_published' => $data['is_published'] ?? false,
                'is_archived' => $data['is_archived'] ?? false,
                'seo_title' => $data['seo_title'] ?? null,
                'seo_description' => $data['seo_description'] ?? null,
                'seo_keywords' => $data['seo_keywords'] ?? null,
            ]);

            $this->audit($request, 'service_category.create', ServiceCategory::class, $category->id, 'Service category created: '.$category->name, [], $category->toArray());

            return $category;
        });

        return $this->ok($category, 201);
    }

    public function updateCategory(ServiceCategoryRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $category = ServiceCategory::findOrFail($id);
        $data = $request->validated();

        if (! empty($data['slug'])) {
            $data['slug'] = CodeGenerator::uniqueSlug('service_categories', 'slug', $data['slug'], $category->id);
        }

        $category->fill($data)->save();

        $this->audit($request, 'service_category.update', ServiceCategory::class, $category->id, 'Service category updated: '.$category->name, [], $category->fresh()->toArray());

        return $this->ok($category->fresh());
    }

    public function destroyCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $category = ServiceCategory::findOrFail($id);

        if (Service::where('service_category_id', $category->id)->exists()) {
            return $this->fail(
                'This category still has services and cannot be deleted.',
                422,
                ['category' => ['This category still has services and cannot be deleted.']]
            );
        }

        DB::transaction(function () use ($category, $request) {
            $this->audit($request, 'service_category.delete', ServiceCategory::class, $category->id, 'Service category deleted: '.$category->name, $category->toArray(), []);

            $category->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    /**
     * Product endpoints.
     */
    public function products(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $service = Service::findOrFail($id);

        return $this->ok(Product::where('service_id', $service->id)->orderBy('sort_order')->orderBy('id')->get());
    }

    public function storeProduct(ProductRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validated();

        $product = DB::transaction(function () use ($data, $request) {
            $slug = CodeGenerator::uniqueSlug('products', 'slug', $data['slug'] ?? $data['name']);

            $product = Product::create([
                'service_id' => $data['service_id'],
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'customer_price' => $this->money($data['customer_price'] ?? 0),
                'partner_service_charge' => $this->money($data['partner_service_charge'] ?? 0),
                'application_form_id' => $data['application_form_id'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'sort_order' => $data['sort_order'] ?? 0,
                'short_description' => $data['short_description'] ?? null,
                'service_icon' => $data['service_icon'] ?? null,
                'service_image' => $data['service_image'] ?? null,
                'is_published' => $data['is_published'] ?? false,
            ]);

            $this->applyProductDisplayFlags($product, $data);

            $this->audit($request, 'product.create', Product::class, $product->id, 'Product created: '.$product->name, [], $product->toArray());

            return $product;
        });

        return $this->ok($product, 201);
    }

    public function updateProduct(ProductRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $product = Product::findOrFail($id);
        $data = $request->validated();

        if (! empty($data['slug'])) {
            $data['slug'] = CodeGenerator::uniqueSlug('products', 'slug', $data['slug'], $product->id);
        }

        foreach (['customer_price', 'partner_service_charge'] as $moneyField) {
            if (array_key_exists($moneyField, $data)) {
                $data[$moneyField] = $this->money($data[$moneyField]);
            }
        }

        $product->fill($data)->save();

        $this->applyProductDisplayFlags($product, $data);

        $this->audit($request, 'product.update', Product::class, $product->id, 'Product updated: '.$product->name, [], $product->fresh()->toArray());

        return $this->ok($product->fresh());
    }

    /**
     * Apply the admin display switches to a product.
     *
     * @param  array<string, mixed>  $data
     */
    protected function applyProductDisplayFlags(Product $product, array $data): void
    {
        $flags = [
            'show_customer_charge',
            'show_partner_charge',
            'show_partner_commission',
            'show_commission_percentage',
            'show_commission_basis',
            'show_provider_name',
            'show_referral_code',
            'show_promotional_price',
            'show_service_type',
            'show_tags',
            'commission_requires_verification',
        ];

        $labels = [
            'customer_charge_label',
            'partner_charge_label',
            'partner_commission_label',
        ];

        $notes = ['commission_display_note'];

        $changed = false;

        foreach ($flags as $flag) {
            if (array_key_exists($flag, $data)) {
                $product->{$flag} = (bool) $data[$flag];
                $changed = true;
            }
        }

        foreach ($labels as $label) {
            if (array_key_exists($label, $data)) {
                $product->{$label} = $data[$label];
                $changed = true;
            }
        }

        foreach ($notes as $note) {
            if (array_key_exists($note, $data)) {
                $product->{$note} = $data[$note];
                $changed = true;
            }
        }

        if ($changed) {
            $product->save();
        }
    }

    public function destroyProduct(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $product = Product::findOrFail($id);

        if (Application::where('product_id', $product->id)->exists()) {
            return $this->fail(
                'This product has applications and cannot be deleted. Deactivate it instead.',
                422,
                ['product' => ['This product has applications and cannot be deleted. Deactivate it instead.']]
            );
        }

        DB::transaction(function () use ($product, $request) {
            $this->audit($request, 'product.delete', Product::class, $product->id, 'Product deleted: '.$product->name, $product->toArray(), []);

            $product->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $product->id]);
    }

    /**
     * Publish a product so it appears in the Partner marketplace.
     */
    public function publishProduct(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $product = Product::findOrFail($id);

        $product->forceFill([
            'is_published' => true,
            'published_at' => $product->published_at ?? now(),
            'is_active' => true,
        ])->save();

        $this->audit($request, 'product.publish', Product::class, $product->id, 'Product published: '.$product->name, [], [
            'is_published' => true,
        ]);

        return $this->ok($product->fresh());
    }

    /**
     * Unpublish a product. Historical applications are untouched.
     */
    public function unpublishProduct(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $product = Product::findOrFail($id);

        $product->forceFill(['is_published' => false])->save();

        $this->audit($request, 'product.unpublish', Product::class, $product->id, 'Product unpublished: '.$product->name, [], [
            'is_published' => false,
        ]);

        return $this->ok($product->fresh());
    }

    /**
     * Pricing endpoints.
     */
    public function pricing(Request $request, int $id): JsonResponse    {
        $this->authorizePermission($request, 'services.view');

        $service = Service::findOrFail($id);

        return $this->ok(ServicePricing::where('service_id', $service->id)->orderBy('id')->get());
    }

    public function storePricing(PricingRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validated();

        $pricing = DB::transaction(function () use ($data, $request) {
            $pricing = ServicePricing::create([
                'service_id' => $data['service_id'],
                'product_id' => $data['product_id'] ?? null,
                'pricing_type' => $data['pricing_type'] ?? 'fixed',
                'amount' => $this->money($data['amount']),
                'partner_amount' => $this->money($data['partner_amount'] ?? 0),
                'currency' => $data['currency'] ?? 'INR',
                'effective_from' => $data['effective_from'] ?? null,
                'effective_to' => $data['effective_to'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'platform_fee' => $this->money($data['platform_fee'] ?? 0),
                'tax_percentage' => $data['tax_percentage'] ?? 0,
                'tax_amount' => $this->money($data['tax_amount'] ?? 0),
                'provider_fee' => $this->money($data['provider_fee'] ?? 0),
                'promotional_price' => array_key_exists('promotional_price', $data) && $data['promotional_price'] !== null
                    ? $this->money($data['promotional_price'])
                    : null,
                'minimum_amount' => array_key_exists('minimum_amount', $data) && $data['minimum_amount'] !== null
                    ? $this->money($data['minimum_amount'])
                    : null,
                'maximum_amount' => array_key_exists('maximum_amount', $data) && $data['maximum_amount'] !== null
                    ? $this->money($data['maximum_amount'])
                    : null,
                'quote_required' => $data['quote_required'] ?? false,
                'contact_for_price' => $data['contact_for_price'] ?? false,
                'charged_to' => $data['charged_to'] ?? 'customer',
                'display_label' => $data['display_label'] ?? null,
            ]);

            $this->audit($request, 'pricing.create', ServicePricing::class, $pricing->id, 'Service pricing created', [], $pricing->toArray());

            return $pricing;
        });

        return $this->ok($pricing, 201);
    }

    public function updatePricing(PricingRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $pricing = ServicePricing::findOrFail($id);
        $data = $request->validated();

        if (array_key_exists('amount', $data)) {
            $data['amount'] = $this->money($data['amount']);
        }

        if (array_key_exists('partner_amount', $data)) {
            $data['partner_amount'] = $this->money($data['partner_amount']);
        }

        foreach (['platform_fee', 'tax_amount', 'provider_fee'] as $feeField) {
            if (array_key_exists($feeField, $data)) {
                $data[$feeField] = $this->money($data[$feeField]);
            }
        }

        foreach (['promotional_price', 'minimum_amount', 'maximum_amount'] as $optionalMoneyField) {
            if (array_key_exists($optionalMoneyField, $data) && $data[$optionalMoneyField] !== null) {
                $data[$optionalMoneyField] = $this->money($data[$optionalMoneyField]);
            }
        }

        $pricing->fill($data)->save();

        $this->audit($request, 'pricing.update', ServicePricing::class, $pricing->id, 'Service pricing updated', [], $pricing->fresh()->toArray());

        return $this->ok($pricing->fresh());
    }

    /**
     * Document rule endpoints.
     */
    public function documentRules(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $service = Service::findOrFail($id);

        return $this->ok(DocumentRule::where('service_id', $service->id)->orderBy('sort_order')->orderBy('id')->get());
    }

    public function storeDocumentRule(DocumentRuleRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.create');

        $data = $request->validated();

        $rule = DB::transaction(function () use ($data, $request) {
            $rule = DocumentRule::create([
                'service_id' => $data['service_id'],
                'product_id' => $data['product_id'] ?? null,
                'doc_type' => $data['doc_type'],
                'label' => $data['label'],
                'is_mandatory' => $data['is_mandatory'] ?? true,
                'allowed_mime_types' => $data['allowed_mime_types'] ?? null,
                'max_size_kb' => $data['max_size_kb'] ?? 5120,
                'sort_order' => $data['sort_order'] ?? 0,
            ]);

            $this->audit($request, 'document_rule.create', DocumentRule::class, $rule->id, 'Document rule created: '.$rule->label, [], $rule->toArray());

            return $rule;
        });

        return $this->ok($rule, 201);
    }

    public function updateDocumentRule(DocumentRuleRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $rule = DocumentRule::findOrFail($id);
        $data = $request->validated();

        $rule->fill($data)->save();

        $this->audit($request, 'document_rule.update', DocumentRule::class, $rule->id, 'Document rule updated: '.$rule->label, [], $rule->fresh()->toArray());

        return $this->ok($rule->fresh());
    }

    public function destroyDocumentRule(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.delete');

        $rule = DocumentRule::findOrFail($id);

        DB::transaction(function () use ($rule, $request) {
            $this->audit($request, 'document_rule.delete', DocumentRule::class, $rule->id, 'Document rule deleted: '.$rule->label, $rule->toArray(), []);

            $rule->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $rule->id]);
    }

    public function updateVisibility(VisibilityRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'services.publish');

        $service = Service::findOrFail($id);
        $data = $request->validated();

        $service->is_visible = $data['is_visible'];
        $service->is_active = $data['is_active'];
        $service->save();

        $this->audit($request, 'service.visibility', Service::class, $service->id, 'Service visibility updated: '.$service->name, [], [
            'is_visible' => $service->is_visible,
            'is_active' => $service->is_active,
        ]);

        return $this->ok($service->fresh());
    }
}
