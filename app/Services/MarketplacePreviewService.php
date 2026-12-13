<?php

namespace App\Services;

use App\Models\CommissionConfiguration;
use App\Models\MarketplaceTag;
use App\Models\Service;
use App\Models\ServicePricing;
use App\Support\Money;

/**
 * Builds the marketplace card preview for the Admin service composer.
 *
 * The preview is produced with exactly the same code that renders the
 * Partner marketplace card, so an Admin always sees the card the Partner
 * will see. Nothing is calculated in the browser.
 */
class MarketplacePreviewService
{
    public function __construct(protected MarketplaceService $marketplace) {}

    /**
     * Preview a service from an unsaved composer payload.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function preview(array $payload): array
    {
        $service = $this->draftService($payload);
        $pricing = $this->draftPricing($payload);
        $rule = $this->draftCommission($payload);

        $customerCharge = $this->marketplace->customerCharge($service, null, $pricing);
        $partnerCharge = $this->marketplace->partnerCharge($service, null, $pricing);
        $commission = $this->marketplace->commission($service, null, $rule);

        $tags = collect();
        $tagIds = array_values(array_filter(array_map('intval', (array) ($payload['tag_ids'] ?? []))));

        if ($tagIds !== []) {
            $tags = MarketplaceTag::whereIn('id', $tagIds)->orderBy('display_priority')->get();
        }

        $categoryName = null;

        if (! empty($payload['service_category_id'])) {
            $categoryName = \App\Models\ServiceCategory::where('id', $payload['service_category_id'])->value('name');
        }

        $typeService = app(ServiceTypeService::class);

        return [
            'name' => $payload['name'] ?? 'Service name',
            'description' => $payload['short_description'] ?? $payload['description'] ?? null,
            'category' => $categoryName,
            'service_type' => $payload['service_type'] ?? null,
            'service_type_label' => $typeService->label((string) ($payload['service_type'] ?? '')),
            'image' => $payload['service_image'] ?? null,
            'icon' => $payload['service_icon'] ?? null,
            'tags' => $tags->map(fn (MarketplaceTag $tag) => [
                'id' => $tag->id,
                'name' => $tag->name,
                'code' => $tag->code,
                'tag_colour' => $tag->tag_colour,
                'background_colour' => $tag->background_colour,
                'text_colour' => $tag->text_colour,
                'display_style' => $tag->display_style,
            ])->values()->all(),
            'charges' => [
                'customer' => $customerCharge,
                'partner' => $partnerCharge,
            ],
            'commission' => $commission,
            'cta' => $this->cta($payload, $customerCharge),
            'eligible_amount' => $this->eligibleAmount($payload, $pricing, $rule),
        ];
    }

    /**
     * The eligible amount the potential commission is calculated from.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, string>
     */
    protected function eligibleAmount(array $payload, ?ServicePricing $pricing, ?CommissionConfiguration $rule): array
    {
        $basis = $rule?->eligible_amount_basis ?? 'customer_charge';

        $customer = (string) ($pricing?->amount ?? $payload['pricing']['customer_amount'] ?? '0.00');
        $partner = (string) ($pricing?->partner_amount ?? $payload['pricing']['partner_amount'] ?? '0.00');

        $amount = match ($basis) {
            'partner_charge' => $partner,
            'product_price' => $customer,
            'loan_disbursed_amount' => '0.00',
            default => $customer,
        };

        return [
            'basis' => $basis,
            'amount' => Money::normalise($amount),
        ];
    }

    /**
     * The in-memory service the preview is rendered from.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function draftService(array $payload): Service
    {
        $service = new Service();

        $service->forceFill([
            'name' => $payload['name'] ?? 'Service name',
            'service_type' => $payload['service_type'] ?? 'internal_application',
            'customer_price' => $payload['pricing']['customer_amount'] ?? 0,
            'partner_service_charge' => $payload['pricing']['partner_amount'] ?? 0,
            'show_customer_charge' => (bool) ($payload['show_customer_charge'] ?? true),
            'show_partner_charge' => (bool) ($payload['show_partner_charge'] ?? true),
            'show_partner_commission' => (bool) ($payload['show_partner_commission'] ?? true),
            'show_commission_percentage' => (bool) ($payload['show_commission_percentage'] ?? true),
            'show_commission_basis' => (bool) ($payload['show_commission_basis'] ?? true),
            'commission_requires_verification' => (bool) ($payload['commission_requires_verification'] ?? true),
            'customer_charge_label' => $payload['customer_charge_label'] ?? 'Customer Charge',
            'partner_charge_label' => $payload['partner_charge_label'] ?? 'Partner Charge',
            'partner_commission_label' => $payload['partner_commission_label'] ?? 'Partner Commission',
            'commission_display_note' => $payload['commission_display_note'] ?? null,
        ]);

        return $service;
    }

    /**
     * The in-memory pricing row the preview is rendered from.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function draftPricing(array $payload): ?ServicePricing
    {
        if (! isset($payload['pricing'])) {
            return null;
        }

        $pricing = $payload['pricing'];

        $row = new ServicePricing();

        $row->forceFill([
            'pricing_type' => $pricing['pricing_type'] ?? 'fixed',
            'amount' => $pricing['customer_amount'] ?? 0,
            'partner_amount' => $pricing['partner_amount'] ?? 0,
            'promotional_price' => $pricing['promotional_price'] ?? null,
            'platform_fee' => $pricing['platform_fee'] ?? 0,
            'tax_percentage' => $pricing['tax_percentage'] ?? 0,
            'tax_amount' => $pricing['tax_amount'] ?? 0,
            'provider_fee' => $pricing['provider_fee'] ?? 0,
            'minimum_amount' => $pricing['minimum_amount'] ?? null,
            'maximum_amount' => $pricing['maximum_amount'] ?? null,
            'quote_required' => (bool) ($pricing['quote_required'] ?? false),
            'contact_for_price' => (bool) ($pricing['contact_for_price'] ?? false),
        ]);

        return $row;
    }

    /**
     * The in-memory commission rule the preview is rendered from.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function draftCommission(array $payload): ?CommissionConfiguration
    {
        if (! isset($payload['commission'])) {
            return null;
        }

        $commission = $payload['commission'];

        if (($commission['commission_type'] ?? 'none') === 'none') {
            return null;
        }

        $rule = new CommissionConfiguration();

        $rule->forceFill([
            'commission_type' => $commission['commission_type'],
            'basis' => $commission['basis'] ?? $this->basisFor($commission['commission_type']),
            'amount' => $commission['amount'] ?? 0,
            'rate' => $commission['rate'] ?? 0,
            'cap_amount' => $commission['cap_amount'] ?? null,
            'calculation_basis' => $commission['calculation_basis'] ?? null,
            'eligible_amount_basis' => $commission['eligible_amount_basis'] ?? 'customer_charge',
            'requires_approval' => (bool) ($commission['requires_approval'] ?? true),
        ]);

        return $rule;
    }

    protected function basisFor(string $type): string
    {
        return match ($type) {
            'percentage' => 'percentage',
            'per_disbursed_loan_amount' => 'loan_disbursement',
            default => 'fixed',
        };
    }

    /**
     * The call to action the card shows.
     *
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $customerCharge
     * @return array<string, mixed>
     */
    protected function cta(array $payload, array $customerCharge): array
    {
        $type = (string) ($payload['service_type'] ?? 'internal_application');

        $label = match ($type) {
            'external_referral' => 'Get Referral Link',
            'lead_generation' => 'Generate Lead',
            'enquiry_based' => 'Submit Enquiry',
            'document_download' => 'View / Download',
            'appointment_service' => 'Get Started',
            default => 'Apply Now',
        };

        // An admin may reword the button for a service.
        if (! empty($payload['cta_label'])) {
            $label = $payload['cta_label'];
        }

        $href = match ($type) {
            'external_referral' => '/dashboard/partner/referral',
            default => '/dashboard/partner/new-application',
        };

        return [
            'label' => $label,
            'href' => $href,
            'is_free' => (bool) ($customerCharge['is_free'] ?? false),
        ];
    }
}
