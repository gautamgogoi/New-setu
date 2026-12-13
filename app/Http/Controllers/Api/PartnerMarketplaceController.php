<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\CommissionConfiguration;
use App\Models\FormField;
use App\Models\FormSection;
use App\Models\FormVersion;
use App\Models\MarketplaceSection;
use App\Models\MarketplaceTag;
use App\Models\Partner;
use App\Models\PartnerReferralLink;
use App\Models\Product;
use App\Models\PromotionalBanner;
use App\Models\ReferralClick;
use App\Models\ReferralConversion;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServicePricing;
use App\Models\ServiceProvider;
use App\Models\ServiceReferralSetting;
use App\Services\MarketplaceService;
use App\Services\ReferralService;
use App\Services\TagService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * The Partner facing Service Marketplace.
 *
 * Every card, price, badge and commission figure rendered here is resolved
 * from admin managed database rows. The frontend renders what this controller
 * returns; it never computes a price or invents a commission.
 */
class PartnerMarketplaceController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly MarketplaceService $marketplace,
        private readonly TagService $tagService,
        private readonly ReferralService $referralService,
    ) {}

    /**
     * The marketplace homepage: the admin configured sections in order.
     */
    public function sections(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $sections = MarketplaceSection::where('is_active', true)
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        $payload = $sections->map(function (MarketplaceSection $section) use ($partner) {
            $serviceIds = $section->items
                ->where('is_active', true)
                ->sortBy('display_order')
                ->pluck('service_id')
                ->unique()
                ->values();

            $services = Service::whereIn('id', $serviceIds)
                ->where('is_active', true)
                ->where('is_visible', true)
                ->where('is_published', true)
                ->with(['category', 'serviceProvider', 'referralSettings'])
                ->orderBy('sort_order')
                ->get();

            return [
                'id' => $section->id,
                'title' => $section->title,
                'slug' => $section->slug,
                'section_key' => $section->section_key,
                'description' => $section->description,
                'display_style' => $section->display_style,
                'display_order' => $section->display_order,
                'services' => $services
                    ->map(fn (Service $service) => $this->card($service, null, $partner))
                    ->values()
                    ->all(),
            ];
        });

        $banners = PromotionalBanner::where('is_active', true)
            ->where(fn ($q) => $q->whereNull('start_date')->orWhere('start_date', '<=', now()->toDateString()))
            ->where(fn ($q) => $q->whereNull('expiry_date')->orWhere('expiry_date', '>=', now()->toDateString()))
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        return $this->ok([
            'sections' => $payload->values(),
            'banners' => $banners->map(fn (PromotionalBanner $banner) => [
                'id' => $banner->id,
                'title' => $banner->title,
                'subtitle' => $banner->subtitle,
                'image_path' => $banner->image_path,
                'link_url' => $banner->link_url,
                'link_type' => $banner->link_type,
                'background_colour' => $banner->background_colour,
                'text_colour' => $banner->text_colour,
            ])->values(),
        ]);
    }

    /**
     * The filterable, sortable catalogue.
     */
    public function catalogue(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $query = Service::query()
            ->where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true)
            ->with(['category', 'serviceProvider', 'referralSettings']);

        if ($request->filled('category_id')) {
            $query->where('service_category_id', (int) $request->input('category_id'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $scope = (string) $request->input('search_scope', 'all');

            $query->where(function ($q) use ($search, $scope) {
                $columns = match ($scope) {
                    'name' => ['name'],
                    'description' => ['short_description', 'description'],
                    default => ['name', 'short_description', 'description'],
                };

                foreach ($columns as $column) {
                    $q->orWhere($column, 'like', '%'.$search.'%');
                }

                // A product name or description can also match the search so
                // the partner finds a variant directly from the catalogue.
                $q->orWhereHas('products', function ($inner) use ($search) {
                    $inner->where('name', 'like', '%'.$search.'%')
                        ->orWhere('short_description', 'like', '%'.$search.'%');
                });
            });
        }

        if ($request->filled('service_type')) {
            $query->where('service_type', (string) $request->input('service_type'));
        }

        if ($request->filled('provider_id')) {
            $query->where('service_provider_id', (int) $request->input('provider_id'));
        }

        if ($request->filled('tag_id')) {
            $tagId = (int) $request->input('tag_id');

            $query->whereExists(function ($sub) use ($tagId) {
                $sub->selectRaw('1')
                    ->from('marketplace_tag_assignments')
                    ->whereColumn('marketplace_tag_assignments.taggable_id', 'services.id')
                    ->where('marketplace_tag_assignments.taggable_type', 'service')
                    ->where('marketplace_tag_assignments.marketplace_tag_id', $tagId);
            });
        }

        if ($request->boolean('free_only')) {
            $query->where(function ($q) {
                $q->where('customer_price', 0)->orWhere('partner_service_charge', 0);
            });
        }

        if ($request->filled('max_customer_charge')) {
            $query->where('customer_price', '<=', (float) $request->input('max_customer_charge'));
        }

        $sort = (string) $request->input('sort', 'newest');

        match ($sort) {
            'highest_commission' => $query->orderByDesc('customer_price'),
            'lowest_charge' => $query->orderBy('customer_price'),
            'highest_charge' => $query->orderByDesc('customer_price'),
            'alphabetical' => $query->orderBy('name'),
            'popular' => $query->orderByDesc('sort_order'),
            default => $query->orderByDesc('published_at')->orderByDesc('id'),
        };

        $paginator = $query->paginate($this->perPage($request, 24, 100));

        $cards = collect($paginator->items())
            ->map(fn (Service $service) => $this->card($service, null, $partner))
            ->values();

        return response()->json([
            'data' => $cards,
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

    /**
     * A single service with its products, pricing and referral configuration.
     */
    public function service(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $service = Service::where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true)
            ->with(['category', 'serviceProvider', 'referralSettings'])
            ->findOrFail($id);

        $products = Product::where('service_id', $service->id)
            ->where('is_active', true)
            ->where('is_published', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $referral = ServiceReferralSetting::where('service_id', $service->id)
            ->where('is_active', true)
            ->get();

        $referralPayload = $referral->map(fn (ServiceReferralSetting $setting) => [
            'id' => $setting->id,
            'provider_name' => $setting->provider_name,
            'provider_website' => $setting->provider_website,
            'link_type' => $setting->link_type,
            'referral_code' => $setting->referral_code,
            'coupon_code' => $setting->coupon_code,
            'instructions' => $setting->instructions,
            'provider_terms' => $setting->provider_terms,
            'expiry_date' => $setting->expiry_date?->toDateString(),
            'supports_conversion_api' => $setting->supports_conversion_api,
        ])->values();

        return $this->ok([
            'service' => $this->card($service, null, $partner, true),
            'products' => $products->map(fn (Product $product) => $this->card($service, $product, $partner, true))->values(),
            // Internal application metadata is returned separately from
            // display flags so required form fields can be prefilled even
            // when the service type is hidden on the public marketplace card.
            'application_metadata' => [
                'service_name' => $service->name,
                'service_type' => $service->service_type,
                'category_name' => $service->category?->name,
                'provider_name' => $service->serviceProvider?->name,
            ],
            'referral' => $referralPayload,
        ]);
    }

    /**
     * The published application form for a marketplace service.
     *
     * A partner can only ever fill in a form the admin team has published.
     * The form definition is resolved exactly the way the submission path
     * resolves it, so the fields shown are the fields the server validates.
     */
    public function serviceForm(Request $request, int $id): JsonResponse
    {
        $this->partner($request);

        $service = Service::where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true)
            ->findOrFail($id);

        $productId = $request->input('product_id');

        if ($productId) {
            $product = Product::where('service_id', $service->id)->findOrFail((int) $productId);
            $productId = $product->id;
        }

        // A product specific form wins over the generic service form, and the
        // newest published version wins over an older one.
        $version = FormVersion::with('form')
            ->where('status', 'published')
            ->whereHas('form', function ($q) use ($service, $productId) {
                $q->where('service_id', $service->id);

                if ($productId) {
                    $q->where(function ($inner) use ($productId) {
                        $inner->where('product_id', $productId)->orWhereNull('product_id');
                    });
                }
            })
            ->orderByDesc('version')
            ->get()
            ->sortByDesc(fn ($row) => (int) ($row->form?->product_id === $productId))
            ->first();

        if (! $version) {
            return $this->ok([
                'form' => null,
                'sections' => [],
                'fields' => [],
            ]);
        }

        $sections = FormSection::where('form_version_id', $version->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $fields = FormField::whereIn('form_section_id', $sections->pluck('id'))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return $this->ok([
            'form' => [
                'id' => $version->form?->id,
                'title' => $version->form?->title,
                'description' => $version->form?->description,
                'instructions' => $version->form?->instructions,
                'version' => $version->version,
            ],
            'sections' => $sections->map(fn (FormSection $section) => [
                'id' => $section->id,
                'title' => $section->title,
                'description' => $section->description,
                'sort_order' => $section->sort_order,
                'fields' => $fields
                    ->where('form_section_id', $section->id)
                    ->map(fn (FormField $field) => $this->presentField($field))
                    ->values()
                    ->all(),
            ])->values(),
            'fields' => $fields->map(fn (FormField $field) => $this->presentField($field))->values(),
        ]);
    }

    /**
     * The browseable category list.
     */
    public function categories(Request $request): JsonResponse
    {
        $categories = ServiceCategory::where('is_active', true)
            ->where('is_published', true)
            ->where('is_archived', false)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return $this->ok($categories->map(function (ServiceCategory $category) {
            return [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'code' => $category->code,
                'icon' => $category->icon,
                'image_path' => $category->image_path,
                'description' => $category->description,
                'services_count' => Service::where('service_category_id', $category->id)
                    ->where('is_active', true)
                    ->where('is_visible', true)
                    ->where('is_published', true)
                    ->count(),
            ];
        })->values());
    }

    /**
     * The available search facets for the catalogue.
     *
     * Every option the partner can search by is derived from published
     * catalogue rows, so the search screen never offers a filter that the
     * admin team has not configured.
     */
    public function facets(Request $request): JsonResponse
    {
        $this->partner($request);

        $published = Service::query()
            ->where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true);

        $serviceTypes = (clone $published)
            ->whereNotNull('service_type')
            ->where('service_type', '!=', '')
            ->distinct()
            ->orderBy('service_type')
            ->pluck('service_type')
            ->map(fn (string $type) => [
                'value' => $type,
                'label' => MarketplaceService::SERVICE_TYPES[$type] ?? $type,
            ])
            ->values();

        $providers = ServiceProvider::query()
            ->where('is_active', true)
            ->whereIn('id', (clone $published)->whereNotNull('service_provider_id')->distinct()->pluck('service_provider_id'))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (ServiceProvider $provider) => [
                'id' => $provider->id,
                'name' => $provider->name,
                'slug' => $provider->slug,
                'services_count' => (clone $published)->where('service_provider_id', $provider->id)->count(),
            ])
            ->values();

        $tags = MarketplaceTag::query()
            ->where('is_active', true)
            ->where('show_in_search', true)
            ->where(function ($q) {
                $q->whereNull('start_date')->orWhere('start_date', '<=', now()->toDateString());
            })
            ->where(function ($q) {
                $q->whereNull('expiry_date')->orWhere('expiry_date', '>=', now()->toDateString());
            })
            ->orderBy('display_priority')
            ->orderBy('id')
            ->get()
            ->map(fn (MarketplaceTag $tag) => [
                'id' => $tag->id,
                'name' => $tag->name,
                'code' => $tag->code,
                'icon' => $tag->icon,
            ])
            ->values();

        $charges = (clone $published)
            ->selectRaw('MIN(customer_price) as min_price, MAX(customer_price) as max_price')
            ->first();

        return $this->ok([
            'service_types' => $serviceTypes,
            'providers' => $providers,
            'tags' => $tags,
            'price_range' => [
                'min' => $charges?->min_price !== null ? $this->money($charges->min_price) : '0.00',
                'max' => $charges?->max_price !== null ? $this->money($charges->max_price) : '0.00',
            ],
            'search_scopes' => [
                ['value' => 'all', 'label' => 'Name & description'],
                ['value' => 'name', 'label' => 'Service name'],
                ['value' => 'description', 'label' => 'Description'],
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Referral
    |--------------------------------------------------------------------------
    */

    /**
     * Every service that has an active referral configuration.
     *
     * This powers the Partner's "Referral Services" screen. Only admin
     * configured providers appear here — nothing is hardcoded.
     */
    public function referralServices(Request $request): JsonResponse
    {
        $partner = $this->partner($request, true);

        $settings = ServiceReferralSetting::with(['service.category', 'provider'])
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expiry_date')->orWhere('expiry_date', '>=', now()->toDateString()))
            ->orderBy('id')
            ->get();

        $rows = $settings->map(function (ServiceReferralSetting $setting) use ($partner) {
            $service = $setting->service;

            if (! $service || ! $service->is_active || ! $service->is_visible || ! $service->is_published) {
                return null;
            }

            $code = $setting->partnerCodes()->where('partner_id', $partner->id)->first();

            $rule = $this->referralService->resolveRuleFor($setting);

            return [
                'setting_id' => $setting->id,
                'service_id' => $service->id,
                'service_name' => $service->name,
                'category' => $service->category?->name,
                'provider_name' => $setting->provider_name,
                'provider_website' => $setting->provider_website,
                'link_type' => $setting->link_type,
                'referral_code' => $setting->referral_code,
                'coupon_code' => $setting->coupon_code,
                'instructions' => $setting->instructions,
                'provider_terms' => $setting->provider_terms,
                'expiry_date' => $setting->expiry_date?->toDateString(),
                'supports_conversion_api' => $setting->supports_conversion_api,
                'partner_code' => $code?->code,
                'has_link' => $code !== null,
                'commission' => $rule ? [
                    'type' => $rule->commission_type,
                    'amount' => (string) $rule->amount,
                    'rate' => (string) $rule->rate,
                    'cap_amount' => $rule->cap_amount !== null ? (string) $rule->cap_amount : null,
                    'requires_approval' => $rule->requires_approval,
                ] : null,
            ];
        })->filter()->values();

        return $this->ok($rows);
    }

    /**
     * The partner's referral links.
     */
    public function referralLinks(Request $request): JsonResponse
    {
        $partner = $this->partner($request, true);

        $links = PartnerReferralLink::where('partner_id', $partner->id)
            ->with('service', 'setting', 'partnerReferralCode')
            ->orderByDesc('id')
            ->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($links->items())->map(fn (PartnerReferralLink $link) => $this->presentLink($link))->values(),
            'meta' => [
                'current_page' => $links->currentPage(),
                'last_page' => $links->lastPage(),
                'per_page' => $links->perPage(),
                'total' => $links->total(),
                'from' => $links->firstItem(),
                'to' => $links->lastItem(),
            ],
        ]);
    }

    /**
     * Generate (or reuse) the partner's referral link for a provider setting.
     */
    public function generateReferralLink(Request $request): JsonResponse
    {
        $partner = $this->partner($request, true);

        $data = $request->validate([
            'service_referral_setting_id' => ['required', 'integer', 'exists:service_referral_settings,id'],
        ]);

        $setting = ServiceReferralSetting::findOrFail((int) $data['service_referral_setting_id']);

        $link = $this->referralService->generateLink($partner, $setting);

        $code = $setting->partnerCodes()->where('partner_id', $partner->id)->first();

        return $this->ok([
            'link' => $this->presentLink($link),
            'referral_code' => $code?->code ?? null,
            'coupon_code' => $setting->coupon_code,
            'provider_name' => $setting->provider_name,
            'provider_website' => $setting->provider_website,
            'instructions' => $setting->instructions,
        ], 201);
    }

    /**
     * The partner's referral performance: links, clicks, conversions and the
     * commission those conversions have actually earned.
     *
     * A click never produces commission, so only the conversions that the
     * admin team has verified and credited are counted as earnings.
     */
    public function referralTracking(Request $request): JsonResponse
    {
        $partner = $this->partner($request, true);

        $links = PartnerReferralLink::where('partner_id', $partner->id);

        $linkCount = (clone $links)->count();
        $clickCount = (clone $links)->sum('clicks_count');

        $conversionQuery = ReferralConversion::where('partner_id', $partner->id)
            ->with('service');

        $conversionCount = (clone $conversionQuery)->count();
        $pendingCount = (clone $conversionQuery)
            ->whereIn('status', ['PENDING', 'VERIFIED'])
            ->count();

        $earnings = (clone $conversionQuery)
            ->where('status', 'CREDITED')
            ->sum('commission_amount');

        $paginator = (clone $conversionQuery)
            ->orderByDesc('id')
            ->paginate($this->perPage($request));

        return response()->json([
            'data' => [
                'summary' => [
                    'links' => $linkCount,
                    'clicks' => (int) $clickCount,
                    'conversions' => $conversionCount,
                    'pending_conversions' => $pendingCount,
                    'earnings' => (string) $earnings,
                ],
                'conversions' => collect($paginator->items())
                    ->map(fn (ReferralConversion $conversion) => [
                        'id' => $conversion->id,
                        'service_id' => $conversion->service_id,
                        'service' => $conversion->service?->name,
                        'external_reference' => $conversion->external_reference,
                        'customer_name' => $conversion->customer_name,
                        'customer_mobile' => $conversion->customer_mobile,
                        'eligible_amount' => (string) $conversion->eligible_amount,
                        'commission_amount' => (string) $conversion->commission_amount,
                        'status' => $conversion->status,
                        'verified_at' => $conversion->verified_at?->toIso8601String(),
                        'created_at' => $conversion->created_at?->toIso8601String(),
                    ])->values(),
            ],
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

    /**
     * Present a form field using the aliases the dynamic form renderer
     * expects: type / key / required / is_document.
     *
     * @return array<string, mixed>
     */
    protected function presentField(FormField $field): array
    {
        $data = $field->toArray();

        $data['options'] = $field->options
            ? (is_array($field->options) ? $field->options : json_decode((string) $field->options, true))
            : [];

        $data['type'] = $field->field_type;
        $data['key'] = $field->name;
        $data['required'] = (bool) $field->is_required;
        $data['is_document'] = (bool) $field->is_document_upload;

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    protected function card(Service $service, ?Product $product, ?Partner $partner, bool $detailed = false): array
    {
        $pricing = $this->marketplace->resolvePricing($service, $product);

        $rule = $this->marketplace->resolveCommission(
            $service,
            $product,
            $partner?->id,
            $this->partnerLevel($partner)
        );

        $commission = $this->marketplace->commission($service, $product, $rule, $partner?->id, $this->partnerLevel($partner));

        $subject = [
            'commission_rate' => $commission['rate'] ?? null,
            'published_at' => $product?->published_at ?? $service->published_at,
        ];

        $tags = $service->show_tags
            ? ($product
                ? $this->tagService->tagsForProduct($product, 'cards', $subject)
                : $this->tagService->tagsForService($service, 'cards', $subject))
            : collect();

        $customerCharge = $this->marketplace->customerCharge($service, $product, $pricing);
        $partnerCharge = $this->marketplace->partnerCharge($service, $product, $pricing);

        $hasReferral = $service->relationLoaded('referralSettings')
            ? $service->referralSettings->contains(fn ($setting) => (bool) $setting->is_active)
            : ServiceReferralSetting::where('service_id', $service->id)->where('is_active', true)->exists();

        $card = [
            'id' => $product?->id ?? $service->id,
            'service_id' => $service->id,
            'product_id' => $product?->id,
            'name' => $product?->name ?? $service->name,
            'slug' => $product?->slug ?? $service->slug,
            'description' => $product?->short_description ?? $service->short_description ?? $service->description,
            'image' => $product?->service_image ?? $service->service_image,
            'icon' => $product?->service_icon ?? $service->service_icon,
            'service_type' => $service->show_service_type ? $service->service_type : null,
            'service_type_label' => $service->show_service_type
                ? (MarketplaceService::SERVICE_TYPES[$service->service_type] ?? $service->service_type)
                : null,
            'is_referral' => $hasReferral,
            'category' => $service->category ? [
                'id' => $service->category->id,
                'name' => $service->category->name,
                'slug' => $service->category->slug,
            ] : null,
            'provider' => $service->show_provider_name && $service->service_provider_id && $service->serviceProvider ? [
                'id' => $service->serviceProvider->id,
                'name' => $service->serviceProvider->name,
            ] : null,
            'tags' => $tags->all(),
            'charges' => [
                'customer' => $customerCharge,
                'partner' => $partnerCharge,
            ],
            'commission' => $commission,
            'cta' => $this->ctaFor($hasReferral, $customerCharge),
            'is_free' => (bool) ($customerCharge['is_free'] ?? false),
        ];

        if ($detailed) {
            $card['instructions'] = $service->instructions;
            $card['eligibility'] = $service->eligibility;
            $card['terms_conditions'] = $service->terms_conditions;
            $card['default_duration_days'] = $service->default_duration_days;
            $card['is_loan_service'] = $service->is_loan_service;
            $card['document_rules'] = \App\Models\DocumentRule::where('service_id', $service->id)
                ->orderBy('sort_order')
                ->get()
                ->map(fn ($rule) => [
                    'doc_type' => $rule->doc_type,
                    'label' => $rule->label,
                    'is_mandatory' => $rule->is_mandatory,
                    'max_size_kb' => $rule->max_size_kb,
                ])
                ->values()
                ->all();
        }

        return $card;
    }

    /**
     * The call to action for a card.
     *
     * @param  array<string, mixed>  $customerCharge
     * @return array<string, string>
     */
    protected function ctaFor(bool $hasReferral, array $customerCharge): array
    {
        if ($hasReferral) {
            return ['label' => 'Get Referral Link', 'action' => 'referral'];
        }

        if ($customerCharge['is_free'] ?? false) {
            return ['label' => 'Get Started', 'action' => 'apply'];
        }

        return ['label' => 'Apply Now', 'action' => 'apply'];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentLink(PartnerReferralLink $link): array
    {
        $code = $link->partnerReferralCode?->code;

        return [
            'id' => $link->id,
            'service_id' => $link->service_id,
            'service_name' => $link->service?->name,
            'provider_name' => $link->setting?->provider_name,
            'url' => $link->url,
            /**
             * The link the partner shares with a customer. It points at the
             * tracking redirect so clicks are recorded. The destination URL is
             * never exposed as the shareable link.
             */
            'tracking_url' => $code ? '/api/v1/r/'.$code : null,
            'referral_code' => $code,
            'link_type' => $link->link_type,
            'status' => $link->status,
            'clicks_count' => $link->clicks_count,
            'created_at' => $link->created_at?->toIso8601String(),
        ];
    }

    protected function partnerLevel(?Partner $partner): ?string
    {
        return $partner?->centre_type;
    }

    /**
     * Resolve the partner for the signed in user.
     */
    protected function partner(Request $request, bool $required = false): ?Partner
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $partner = Partner::where('user_id', $user->id)->first();

        if (! $partner && $user->hasRole('super_admin', 'admin_staff')) {
            $partner = Partner::where('status', 'approved')->orderBy('id')->first();
        }

        if ($required) {
            abort_if(! $partner, 403, 'This action is only available to registered partners.');
        }

        return $partner;
    }
}
