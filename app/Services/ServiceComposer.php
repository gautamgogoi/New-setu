<?php

namespace App\Services;

use App\Models\ApplicationForm;
use App\Models\CommissionConfiguration;
use App\Models\DocumentRule;
use App\Models\MarketplaceTag;
use App\Models\MarketplaceTagAssignment;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServiceConfigurationVersion;
use App\Models\ServicePricing;
use App\Models\ServiceReferralSetting;
use App\Models\ServiceVisibilityRule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The Admin service composer.
 *
 * The composer saves a service and everything that belongs to it — pricing,
 * commission, tags, visibility, referral settings, document rules and the
 * linked application form — inside a single database transaction. Either the
 * whole configuration lands or nothing does.
 *
 * A snapshot of the configuration is written on every save so a historical
 * application keeps the pricing it was created with, even after the
 * catalogue is later edited.
 */
class ServiceComposer
{
    /**
     * The marketplace contexts a service can be shown in.
     *
     * @var array<int, string>
     */
    public const VISIBILITY_CONTEXTS = [
        'general',
        'featured',
        'new',
        'high_commission',
        'popular',
        'trending',
        'best_seller',
        'free_services',
        'special_offers',
    ];

    /**
     * The pricing models an admin can choose.
     *
     * @var array<int, string>
     */
    public const PRICING_MODELS = [
        'free',
        'fixed',
        'percentage',
        'variable',
        'quote_based',
        'contact_for_price',
    ];

    /**
     * The commission models an admin can choose.
     *
     * @var array<int, string>
     */
    public const COMMISSION_TYPES = [
        'none',
        'fixed',
        'percentage',
        'per_application',
        'per_approved_application',
        'per_completed_application',
        'per_verified_referral',
        'per_successful_transaction',
        'per_disbursed_loan_amount',
    ];

    /**
     * The events a commission can be triggered by.
     *
     * @var array<int, string>
     */
    public const COMMISSION_TRIGGERS = [
        'application_submitted',
        'application_approved',
        'application_completed',
        'payment_verified',
        'referral_conversion_verified',
        'loan_disbursed',
        'admin_approval',
    ];

    /**
     * The amounts a commission can be calculated from.
     *
     * @var array<int, string>
     */
    public const ELIGIBLE_BASES = [
        'customer_charge',
        'partner_charge',
        'product_price',
        'loan_disbursed_amount',
    ];

    /**
     * Save a service together with its whole configuration.
     *
     * @param  array<string, mixed>  $data
     */
    public function save(?Service $service, array $data, ?int $userId = null): Service
    {
        return DB::transaction(function () use ($service, $data, $userId) {
            $service = $service ?: new Service();

            $service->fill($this->serviceAttributes($service, $data));
            $service->save();

            $this->syncPricing($service, $data);
            $this->syncCommission($service, $data);
            $this->syncTags($service, $data);
            $this->syncVisibility($service, $data);
            $this->syncReferral($service, $data);
            $this->syncDocumentRules($service, $data);

            $this->snapshot($service, $userId);

            return $service->fresh(['category', 'products', 'pricing', 'documentRules']);
        });
    }

    /**
     * The attributes written straight onto the service row.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function serviceAttributes(Service $service, array $data): array
    {
        $attributes = [];

        $simple = [
            'service_category_id',
            'name',
            'description',
            'short_description',
            'eligibility',
            'instructions',
            'partner_instructions',
            'customer_instructions',
            'processing_info',
            'important_notes',
            'terms_conditions',
            'refund_policy',
            'disclaimer',
            'service_icon',
            'service_image',
            'service_provider_id',
            'service_type',
            'service_code',
            'cta_label',
            'default_duration_days',
            'sort_order',
            'is_loan_service',
            'is_visible',
            'is_active',
            'is_published',
            'publish_on',
            'expire_on',
            'customer_charge_label',
            'partner_charge_label',
            'partner_commission_label',
            'commission_display_note',
            'commission_requires_verification',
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
        ];

        foreach ($simple as $field) {
            if (array_key_exists($field, $data)) {
                $attributes[$field] = $data[$field];
            }
        }

        // The slug is always unique and is derived from the name when the
        // admin does not supply one.
        if (! empty($data['slug'])) {
            $attributes['slug'] = \App\Support\CodeGenerator::uniqueSlug(
                'services',
                'slug',
                $data['slug'],
                $service->exists ? $service->id : null,
            );
        } elseif (! $service->exists || ! $service->slug) {
            $attributes['slug'] = \App\Support\CodeGenerator::uniqueSlug('services', 'slug', $data['name'] ?? 'service');
        }

        // The legacy price columns mirror the primary pricing row so the
        // catalogue stays consistent whichever reader is used.
        if (array_key_exists('pricing', $data) && is_array($data['pricing'])) {
            $pricing = $data['pricing'];

            if (array_key_exists('customer_amount', $pricing)) {
                $attributes['customer_price'] = $pricing['customer_amount'];
            }

            if (array_key_exists('partner_amount', $pricing)) {
                $attributes['partner_service_charge'] = $pricing['partner_amount'];
            }
        }

        return $attributes;
    }

    /**
     * Store the primary pricing row for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncPricing(Service $service, array $data): void
    {
        if (! array_key_exists('pricing', $data) || ! is_array($data['pricing'])) {
            return;
        }

        $pricing = $data['pricing'];

        $row = ServicePricing::where('service_id', $service->id)
            ->whereNull('product_id')
            ->orderByDesc('id')
            ->first();

        $attributes = [
            'service_id' => $service->id,
            'product_id' => $pricing['product_id'] ?? null,
            'pricing_type' => $pricing['pricing_type'] ?? 'fixed',
            'partner_pricing_type' => $pricing['partner_pricing_type'] ?? 'fixed',
            'amount' => $pricing['customer_amount'] ?? 0,
            'partner_amount' => $pricing['partner_amount'] ?? 0,
            'promotional_price' => $pricing['promotional_price'] ?? null,
            'platform_fee' => $pricing['platform_fee'] ?? 0,
            'tax_percentage' => $pricing['tax_percentage'] ?? 0,
            'tax_amount' => $pricing['tax_amount'] ?? 0,
            'provider_fee' => $pricing['provider_fee'] ?? 0,
            'other_charge_amount' => $pricing['other_charge_amount'] ?? 0,
            'charge_description' => $pricing['charge_description'] ?? null,
            'minimum_amount' => $pricing['minimum_amount'] ?? null,
            'maximum_amount' => $pricing['maximum_amount'] ?? null,
            'quote_required' => (bool) ($pricing['quote_required'] ?? false),
            'contact_for_price' => (bool) ($pricing['contact_for_price'] ?? false),
            'charged_to' => $pricing['charged_to'] ?? 'customer',
            'display_label' => $pricing['display_label'] ?? null,
            'effective_from' => $pricing['effective_from'] ?? null,
            'effective_to' => $pricing['effective_to'] ?? null,
            'is_active' => (bool) ($pricing['is_active'] ?? true),
        ];

        if ($row) {
            $row->fill($attributes)->save();
        } else {
            ServicePricing::create($attributes);
        }
    }

    /**
     * Store the commission rule for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncCommission(Service $service, array $data): void
    {
        if (! array_key_exists('commission', $data) || ! is_array($data['commission'])) {
            return;
        }

        $commission = $data['commission'];

        // A "no commission" configuration removes the rule entirely so the
        // partner never sees a stale commission for this service.
        if (($commission['commission_type'] ?? 'none') === 'none') {
            CommissionConfiguration::where('service_id', $service->id)
                ->whereNull('product_id')
                ->delete();

            return;
        }

        $rule = CommissionConfiguration::where('service_id', $service->id)
            ->whereNull('product_id')
            ->orderByDesc('id')
            ->first();

        $attributes = [
            'service_id' => $service->id,
            'product_id' => $commission['product_id'] ?? null,
            'name' => $commission['name'] ?? ($service->name.' commission'),
            'commission_type' => $commission['commission_type'],
            'basis' => $commission['basis'] ?? $this->basisFor($commission['commission_type']),
            'amount' => $commission['amount'] ?? 0,
            'rate' => $commission['rate'] ?? 0,
            'cap_amount' => $commission['cap_amount'] ?? null,
            'calculation_basis' => $commission['calculation_basis'] ?? null,
            'eligible_amount_basis' => $commission['eligible_amount_basis'] ?? 'customer_charge',
            'minimum_eligible_amount' => $commission['minimum_eligible_amount'] ?? 0,
            'maximum_eligible_amount' => $commission['maximum_eligible_amount'] ?? null,
            'commission_trigger' => $commission['commission_trigger'] ?? null,
            'commission_description' => $commission['commission_description'] ?? null,
            'requires_approval' => (bool) ($commission['requires_approval'] ?? true),
            'effective_from' => $commission['effective_from'] ?? null,
            'effective_to' => $commission['effective_to'] ?? null,
            'is_active' => (bool) ($commission['is_active'] ?? true),
        ];

        if ($rule) {
            $rule->fill($attributes)->save();
        } else {
            CommissionConfiguration::create($attributes);
        }
    }

    /**
     * The stored basis that matches a commission type.
     */
    protected function basisFor(string $type): string
    {
        return match ($type) {
            'percentage' => 'percentage',
            'per_disbursed_loan_amount' => 'loan_disbursement',
            default => 'fixed',
        };
    }

    /**
     * Replace the manual tag assignments for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncTags(Service $service, array $data): void
    {
        if (! array_key_exists('tag_ids', $data)) {
            return;
        }

        $tagIds = array_values(array_filter(array_map('intval', (array) $data['tag_ids'])));

        $existing = MarketplaceTagAssignment::where('taggable_type', 'service')
            ->where('taggable_id', $service->id)
            ->get();

        foreach ($existing as $assignment) {
            if (! in_array((int) $assignment->marketplace_tag_id, $tagIds, true)) {
                $assignment->delete();
            }
        }

        $kept = $existing->pluck('marketplace_tag_id')->map(fn ($id) => (int) $id)->all();

        foreach ($tagIds as $tagId) {
            if (in_array($tagId, $kept, true)) {
                continue;
            }

            if (! MarketplaceTag::where('id', $tagId)->exists()) {
                continue;
            }

            MarketplaceTagAssignment::firstOrCreate([
                'marketplace_tag_id' => $tagId,
                'taggable_type' => 'service',
                'taggable_id' => $service->id,
            ], [
                'is_manual' => true,
            ]);
        }
    }

    /**
     * Store the marketplace visibility rules for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncVisibility(Service $service, array $data): void
    {
        if (! array_key_exists('visibility', $data) || ! is_array($data['visibility'])) {
            return;
        }

        $visibility = $data['visibility'];

        ServiceVisibilityRule::where('service_id', $service->id)
            ->whereNull('product_id')
            ->delete();

        foreach ((array) ($visibility['contexts'] ?? []) as $context) {
            if (! in_array($context, self::VISIBILITY_CONTEXTS, true)) {
                continue;
            }

            ServiceVisibilityRule::create([
                'service_id' => $service->id,
                'product_id' => null,
                'context' => $context,
                'is_visible' => (bool) ($visibility['is_visible'][$context] ?? true),
                'display_order' => (int) ($visibility['display_order'][$context] ?? 0),
                'publish_on' => $visibility['publish_on'] ?? null,
                'expire_on' => $visibility['expire_on'] ?? null,
            ]);
        }
    }

    /**
     * Store the external referral settings for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncReferral(Service $service, array $data): void
    {
        if (! array_key_exists('referral', $data) || ! is_array($data['referral'])) {
            return;
        }

        $referral = $data['referral'];

        ServiceReferralSetting::where('service_id', $service->id)
            ->whereNull('product_id')
            ->delete();

        if (($referral['provider_name'] ?? '') === '') {
            return;
        }

        ServiceReferralSetting::create([
            'service_id' => $service->id,
            'product_id' => null,
            'service_provider_id' => $referral['service_provider_id'] ?? null,
            'provider_name' => $referral['provider_name'],
            'provider_website' => $referral['provider_website'] ?? null,
            'common_url' => $referral['common_url'] ?? null,
            'partner_url_template' => $referral['partner_url_template'] ?? null,
            'referral_code' => $referral['referral_code'] ?? null,
            'coupon_code' => $referral['coupon_code'] ?? null,
            'affiliate_id' => $referral['affiliate_id'] ?? null,
            'campaign_id' => $referral['campaign_id'] ?? null,
            'tracking_id' => $referral['tracking_id'] ?? null,
            'link_type' => $referral['link_type'] ?? 'common_url',
            'instructions' => $referral['instructions'] ?? null,
            'provider_terms' => $referral['provider_terms'] ?? null,
            'expiry_date' => $referral['expiry_date'] ?? null,
            'supports_conversion_api' => (bool) ($referral['supports_conversion_api'] ?? false),
            'is_active' => (bool) ($referral['is_active'] ?? true),
        ]);
    }

    /**
     * Replace the document requirements for the service.
     *
     * @param  array<string, mixed>  $data
     */
    protected function syncDocumentRules(Service $service, array $data): void
    {
        if (! array_key_exists('document_rules', $data)) {
            return;
        }

        DocumentRule::where('service_id', $service->id)->delete();

        $sort = 0;

        foreach ((array) $data['document_rules'] as $rule) {
            $sort += 10;

            if (($rule['label'] ?? '') === '') {
                continue;
            }

            DocumentRule::create([
                'service_id' => $service->id,
                'product_id' => null,
                'doc_type' => $rule['doc_type'] ?? Str::slug($rule['label']),
                'label' => $rule['label'],
                'is_mandatory' => (bool) ($rule['is_mandatory'] ?? true),
                'allowed_mime_types' => $rule['allowed_mime_types'] ?? null,
                'max_size_kb' => (int) ($rule['max_size_kb'] ?? 5120),
                'sort_order' => $sort,
            ]);
        }
    }

    /**
     * Link the application form published for this service.
     *
     * @param  array<string, mixed>  $data
     */
    public function syncForm(Service $service, array $data): void
    {
        if (! array_key_exists('application_form_id', $data)) {
            return;
        }

        $formId = $data['application_form_id'];

        if ($formId) {
            ApplicationForm::where('id', $formId)->update(['service_id' => $service->id]);
        }
    }

    /**
     * Write an immutable snapshot of the current configuration.
     */
    public function snapshot(Service $service, ?int $userId = null): ServiceConfigurationVersion
    {
        $version = (int) ServiceConfigurationVersion::where('service_id', $service->id)->max('version') + 1;

        return ServiceConfigurationVersion::create([
            'service_id' => $service->id,
            'version' => $version,
            'snapshot' => $this->configurationSnapshot($service),
            'is_published' => (bool) $service->is_published,
            'published_at' => $service->is_published ? now() : null,
            'created_by' => $userId,
        ]);
    }

    /**
     * The configuration captured by a snapshot.
     *
     * @return array<string, mixed>
     */
    public function configurationSnapshot(Service $service): array
    {
        $service->loadMissing(['category', 'products', 'pricing', 'documentRules']);

        return [
            'service' => [
                'id' => $service->id,
                'name' => $service->name,
                'slug' => $service->slug,
                'service_type' => $service->service_type,
                'service_category_id' => $service->service_category_id,
                'customer_price' => (string) $service->customer_price,
                'partner_service_charge' => (string) $service->partner_service_charge,
                'is_published' => (bool) $service->is_published,
            ],
            'pricing' => $service->pricing->map(fn (ServicePricing $pricing) => [
                'id' => $pricing->id,
                'product_id' => $pricing->product_id,
                'pricing_type' => $pricing->pricing_type,
                'amount' => (string) $pricing->amount,
                'partner_amount' => (string) $pricing->partner_amount,
                'promotional_price' => $pricing->promotional_price !== null ? (string) $pricing->promotional_price : null,
                'platform_fee' => (string) $pricing->platform_fee,
                'tax_percentage' => (string) $pricing->tax_percentage,
                'tax_amount' => (string) $pricing->tax_amount,
                'provider_fee' => (string) $pricing->provider_fee,
                'minimum_amount' => $pricing->minimum_amount !== null ? (string) $pricing->minimum_amount : null,
                'maximum_amount' => $pricing->maximum_amount !== null ? (string) $pricing->maximum_amount : null,
                'effective_from' => $pricing->effective_from?->toDateString(),
                'effective_to' => $pricing->effective_to?->toDateString(),
            ])->values()->all(),
            'commission' => CommissionConfiguration::where('service_id', $service->id)
                ->get()
                ->map(fn (CommissionConfiguration $rule) => [
                    'id' => $rule->id,
                    'commission_type' => $rule->commission_type,
                    'basis' => $rule->basis,
                    'amount' => (string) $rule->amount,
                    'rate' => (string) $rule->rate,
                    'cap_amount' => $rule->cap_amount !== null ? (string) $rule->cap_amount : null,
                    'eligible_amount_basis' => $rule->eligible_amount_basis,
                    'commission_trigger' => $rule->commission_trigger,
                    'requires_approval' => (bool) $rule->requires_approval,
                ])->values()->all(),
            'visibility' => ServiceVisibilityRule::where('service_id', $service->id)
                ->get()
                ->map(fn (ServiceVisibilityRule $rule) => [
                    'context' => $rule->context,
                    'is_visible' => (bool) $rule->is_visible,
                    'display_order' => $rule->display_order,
                ])->values()->all(),
            'tags' => MarketplaceTagAssignment::where('taggable_type', 'service')
                ->where('taggable_id', $service->id)
                ->get()
                ->map(fn (MarketplaceTagAssignment $assignment) => $assignment->marketplace_tag_id)
                ->values()->all(),
            'document_rules' => $service->documentRules->map(fn (DocumentRule $rule) => [
                'doc_type' => $rule->doc_type,
                'label' => $rule->label,
                'is_mandatory' => (bool) $rule->is_mandatory,
                'max_size_kb' => $rule->max_size_kb,
            ])->values()->all(),
        ];
    }
}
