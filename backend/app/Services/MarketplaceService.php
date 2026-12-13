<?php

namespace App\Services;

use App\Models\CommissionConfiguration;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServicePricing;
use App\Support\Money;

/**
 * Resolves what a Partner is allowed to see on a marketplace card.
 *
 * Every value returned here comes from an admin managed database row. The
 * frontend never formats money or invents a commission — it renders the
 * structured payload this service produces.
 *
 * Display rules enforced here (all of them are non-negotiable):
 *
 *  - A customer charge of 0 renders as FREE.
 *  - A partner charge of 0 renders as FREE.
 *  - A fixed commission renders the fixed amount.
 *  - A percentage commission renders the percentage AND the calculation basis.
 *  - A variable commission renders "Up to X" only when a verified maximum is
 *    configured.
 *  - A commission that depends on approval, disbursement or a provider
 *    conversion renders "Earn after successful verification."
 *  - When no commission is configured no amount is invented.
 *  - When a charge depends on customer details it renders "Charges as
 *    applicable" or "Get Quote".
 *  - A potential commission is never presented as guaranteed earnings.
 */
class MarketplaceService
{
    public const PRICING_FREE = 'free';
    public const PRICING_FIXED = 'fixed';
    public const PRICING_PERCENTAGE = 'percentage';
    public const PRICING_VARIABLE = 'variable';
    public const PRICING_CUSTOMER_PAID = 'customer_paid';
    public const PRICING_PARTNER_PAID = 'partner_paid';
    public const PRICING_PROVIDER_PAID = 'provider_paid';
    public const PRICING_QUOTE = 'quote_based';
    public const PRICING_CONTACT = 'contact_for_price';

    public const PRICING_MODELS = [
        self::PRICING_FREE,
        self::PRICING_FIXED,
        self::PRICING_PERCENTAGE,
        self::PRICING_VARIABLE,
        self::PRICING_CUSTOMER_PAID,
        self::PRICING_PARTNER_PAID,
        self::PRICING_PROVIDER_PAID,
        self::PRICING_QUOTE,
        self::PRICING_CONTACT,
    ];

    /*
    |--------------------------------------------------------------------------
    | Service types
    |--------------------------------------------------------------------------
    |
    | The service type is a fixed vocabulary rather than admin managed
    | content, but its label is still rendered from the server so the
    | frontend never carries a copy of the catalogue vocabulary.
    |
    */

    public const SERVICE_TYPES = [
        'internal_application' => 'Assisted Application',
        'external_referral' => 'Referral Service',
        'free_information' => 'Free Information',
        'paid_service' => 'Paid Service',
        'lead_generation' => 'Lead Generation',
        'document_download' => 'Document Download',
        'enquiry_based' => 'Enquiry Based',
        'appointment_service' => 'Appointment',
    ];

    /*
    |--------------------------------------------------------------------------
    | Commission types
    |--------------------------------------------------------------------------
    */

    public const COMMISSION_FIXED = 'fixed';
    public const COMMISSION_PERCENTAGE = 'percentage';
    public const COMMISSION_PER_APPLICATION = 'per_application';
    public const COMMISSION_PER_APPROVED = 'per_approved_application';
    public const COMMISSION_PER_COMPLETED = 'per_completed_application';
    public const COMMISSION_PER_VERIFIED_REFERRAL = 'per_verified_referral';
    public const COMMISSION_PER_TRANSACTION = 'per_successful_transaction';
    public const COMMISSION_PER_DISBURSEMENT = 'per_disbursed_loan_amount';

    public const COMMISSION_TYPES = [
        self::COMMISSION_FIXED,
        self::COMMISSION_PERCENTAGE,
        self::COMMISSION_PER_APPLICATION,
        self::COMMISSION_PER_APPROVED,
        self::COMMISSION_PER_COMPLETED,
        self::COMMISSION_PER_VERIFIED_REFERRAL,
        self::COMMISSION_PER_TRANSACTION,
        self::COMMISSION_PER_DISBURSEMENT,
    ];

    /**
     * Commission types that only become payable once a verified event has
     * happened.
     *
     * @var array<int, string>
     */
    public const CONDITIONAL_COMMISSION_TYPES = [
        self::COMMISSION_PER_APPROVED,
        self::COMMISSION_PER_COMPLETED,
        self::COMMISSION_PER_VERIFIED_REFERRAL,
        self::COMMISSION_PER_TRANSACTION,
        self::COMMISSION_PER_DISBURSEMENT,
    ];

    /**
     * The pricing row in force for a service / product combination.
     */
    public function resolvePricing(Service $service, ?Product $product = null): ?ServicePricing
    {
        $today = now()->toDateString();

        $query = ServicePricing::query()
            ->where('service_id', $service->id)
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $today))
            ->where(fn ($q) => $q->whereNull('effective_to')->orWhere('effective_to', '>=', $today))
            ->orderByDesc('id');

        if ($product) {
            $productRow = (clone $query)->where('product_id', $product->id)->first();

            if ($productRow) {
                return $productRow;
            }
        }

        return $query->whereNull('product_id')->first();
    }

    /**
     * The commission rule in force. The most specific rule wins: a rule for
     * this exact partner and product beats a category wide default.
     */
    public function resolveCommission(
        Service $service,
        ?Product $product = null,
        ?int $partnerId = null,
        ?string $partnerLevel = null
    ): ?CommissionConfiguration {
        $today = now()->toDateString();

        $query = CommissionConfiguration::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $today))
            ->where(fn ($q) => $q->whereNull('effective_to')->orWhere('effective_to', '>=', $today));

        $candidates = [];

        if ($partnerId) {
            $candidates[] = ['partner_id' => $partnerId];
        }

        if ($partnerLevel) {
            $candidates[] = ['partner_level' => $partnerLevel];
        }

        if ($product) {
            $candidates[] = ['product_id' => $product->id];
        }

        $candidates[] = ['service_id' => $service->id];
        $candidates[] = ['service_category_id' => $service->service_category_id];

        // Most specific first. The order of `$candidates` encodes specificity:
        // a partner scoped rule always beats a category scoped one.
        foreach ($candidates as $scope) {
            $rule = (clone $query)->where($scope)->orderByDesc('id')->first();

            if ($rule) {
                return $rule;
            }
        }

        return null;
    }

    /**
     * Build the customer / partner charge blocks for a card.
     *
     * @return array{customer: array<string, mixed>, partner: array<string, mixed>}
     */
    public function charges(Service $service, ?Product $product = null, ?ServicePricing $pricing = null): array
    {
        $pricing ??= $this->resolvePricing($service, $product);

        return [
            'customer' => $this->chargeBlock(
                $service->show_customer_charge,
                $service->customer_charge_label,
            ),
            'partner' => $this->chargeBlock(
                $service->show_partner_charge,
                $service->partner_charge_label,
            ),
        ];
    }

    /**
     * Build the customer charge block.
     *
     * @return array<string, mixed>
     */
    public function customerCharge(Service $service, ?Product $product = null, ?ServicePricing $pricing = null): array
    {
        $pricing ??= $this->resolvePricing($service, $product);

        if (! $service->show_customer_charge) {
            return $this->hiddenCharge($service->customer_charge_label);
        }

        $fallbackAmount = (string) ($product?->customer_price ?? $service->customer_price);
        $amount = $pricing ? (string) $pricing->amount : $fallbackAmount;

        $model = $pricing?->pricing_type ?? self::PRICING_FIXED;

        // A promotional price always wins over the regular amount when the
        // admin has configured one and it is not higher than the regular
        // amount. The admin can switch the promotional price off for a
        // service, in which case the regular amount is shown instead.
        if ($pricing?->promotional_price !== null && $service->show_promotional_price) {
            $promo = (string) $pricing->promotional_price;

            if (Money::compare($promo, $amount) <= 0) {
                $amount = $promo;
                $model = self::PRICING_FIXED;
            }
        }

        return $this->renderCharge(
            label: $service->customer_charge_label,
            model: $model,
            amount: $amount,
            pricing: $pricing,
        );
    }

    /**
     * Build the partner charge block.
     *
     * @return array<string, mixed>
     */
    public function partnerCharge(Service $service, ?Product $product = null, ?ServicePricing $pricing = null): array
    {
        $pricing ??= $this->resolvePricing($service, $product);

        if (! $service->show_partner_charge) {
            return $this->hiddenCharge($service->partner_charge_label);
        }

        $fallbackAmount = (string) ($product?->partner_service_charge ?? $service->partner_service_charge);
        $amount = $pricing && (string) $pricing->partner_amount !== '0.00'
            ? (string) $pricing->partner_amount
            : $fallbackAmount;

        $model = $pricing?->pricing_type ?? self::PRICING_FIXED;

        if ($model === self::PRICING_FREE) {
            $amount = '0.00';
        }

        return $this->renderCharge(
            label: $service->partner_charge_label,
            model: $model,
            amount: $amount,
            pricing: $pricing,
        );
    }

    /**
     * Render one charge block according to the admin configured pricing model.
     *
     * @return array<string, mixed>
     */
    protected function renderCharge(
        string $label,
        string $model,
        string $amount,
        ?ServicePricing $pricing
    ): array {
        $model = in_array($model, self::PRICING_MODELS, true) ? $model : self::PRICING_FIXED;

        // An admin can force a quote even on a fixed price row.
        if ($pricing?->quote_required) {
            $model = self::PRICING_QUOTE;
        }

        if ($pricing?->contact_for_price) {
            $model = self::PRICING_CONTACT;
        }

        if ($model === self::PRICING_QUOTE || $model === self::PRICING_CONTACT) {
            return [
                'label' => $label,
                'display_type' => $model,
                'amount' => null,
                'text' => $model === self::PRICING_QUOTE ? 'Get Quote' : 'Contact for Price',
                'is_free' => false,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        if ($model === self::PRICING_FREE || Money::compare($amount, '0') === 0) {
            return [
                'label' => $label,
                'display_type' => self::PRICING_FREE,
                'amount' => '0.00',
                'text' => 'FREE',
                'is_free' => true,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        if ($model === self::PRICING_PERCENTAGE) {
            return [
                'label' => $label,
                'display_type' => self::PRICING_PERCENTAGE,
                'amount' => $amount,
                'rate' => (string) $pricing?->rate,
                'text' => 'Charges as applicable',
                'is_free' => false,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        if ($model === self::PRICING_VARIABLE) {
            $maximum = $pricing?->maximum_amount;

            // "Up to X" is only honest when a maximum has actually been
            // verified and configured by the admin.
            if ($maximum !== null && Money::compare((string) $maximum, '0') > 0) {
                return [
                    'label' => $label,
                    'display_type' => self::PRICING_VARIABLE,
                    'amount' => $amount,
                    'maximum_amount' => (string) $maximum,
                    'text' => 'Up to ₹'.Money::format((string) $maximum),
                    'is_free' => false,
                    'tax' => $pricing ? $this->taxBlock($pricing) : null,
                ];
            }

            return [
                'label' => $label,
                'display_type' => self::PRICING_VARIABLE,
                'amount' => $amount,
                'maximum_amount' => null,
                'text' => 'Charges as applicable',
                'is_free' => false,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        if ($model === self::PRICING_PROVIDER_PAID) {
            return [
                'label' => $label,
                'display_type' => $model,
                'amount' => $amount,
                'text' => 'As per provider',
                'is_free' => false,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        if ($model === self::PRICING_PARTNER_PAID) {
            return [
                'label' => $label,
                'display_type' => $model,
                'amount' => $amount,
                'text' => '₹'.Money::format($amount),
                'is_free' => false,
                'tax' => $pricing ? $this->taxBlock($pricing) : null,
            ];
        }

        return [
            'label' => $label,
            'display_type' => self::PRICING_FIXED,
            'amount' => $amount,
            'text' => '₹'.Money::format($amount),
            'is_free' => false,
            'tax' => $pricing ? $this->taxBlock($pricing) : null,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    protected function taxBlock(ServicePricing $pricing): ?array
    {
        $tax = (string) $pricing->tax_amount;
        $percentage = (string) $pricing->tax_percentage;

        if (Money::compare($tax, '0') === 0 && Money::compare($percentage, '0') === 0) {
            return null;
        }

        return [
            'amount' => $tax,
            'percentage' => $percentage,
            'platform_fee' => (string) $pricing->platform_fee,
            'provider_fee' => (string) $pricing->provider_fee,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function hiddenCharge(string $label): array
    {
        return [
            'label' => $label,
            'display_type' => 'hidden',
            'amount' => null,
            'text' => null,
            'is_free' => false,
            'tax' => null,
        ];
    }

    /**
     * Build the commission block for a card.
     *
     * @return array<string, mixed>
     */
    public function commission(
        Service $service,
        ?Product $product = null,
        ?CommissionConfiguration $rule = null,
        ?int $partnerId = null,
        ?string $partnerLevel = null
    ): array {
        if (! $service->show_partner_commission) {
            return [
                'label' => $service->partner_commission_label,
                'display_type' => 'hidden',
                'text' => null,
                'amount' => null,
                'rate' => null,
                'basis' => null,
                'note' => null,
                'verification_note' => null,
                'requires_verification' => $service->commission_requires_verification,
                'is_guaranteed' => false,
            ];
        }

        $rule ??= $this->resolveCommission($service, $product, $partnerId, $partnerLevel);

        if (! $rule) {
            // No rule configured. Nothing is invented here.
            return [
                'label' => $service->partner_commission_label,
                'display_type' => 'not_configured',
                'text' => null,
                'amount' => null,
                'rate' => null,
                'basis' => null,
                'note' => $service->commission_display_note,
                'verification_note' => null,
                'requires_verification' => $service->commission_requires_verification,
                'is_guaranteed' => false,
            ];
        }

        $type = $this->commissionType($rule);
        $conditional = in_array($type, self::CONDITIONAL_COMMISSION_TYPES, true);

        $amount = (string) $rule->amount;
        $rate = (string) $rule->rate;
        $cap = $rule->cap_amount !== null ? (string) $rule->cap_amount : null;

        // Percentage based commission.
        if ($type === self::COMMISSION_PERCENTAGE || ($type === self::COMMISSION_FIXED && $rule->basis === 'percentage')) {
            $basisText = $rule->calculation_basis ?: $this->defaultBasisText($rule);

            // The admin can switch the percentage figure off for a service.
            // When that happens no rate leaks to the client at all — not in
            // the text, not in the payload and not in the worked example.
            if (! $service->show_commission_percentage) {
                return [
                    'label' => $service->partner_commission_label,
                    'display_type' => 'percentage_hidden',
                    'text' => $service->commission_display_note,
                    'amount' => null,
                    'rate' => null,
                    'cap_amount' => null,
                    'basis' => $service->show_commission_basis ? $basisText : null,
                    'note' => $service->commission_display_note,
                    'verification_note' => $this->verificationNote($rule, $conditional),
                    'requires_verification' => $service->commission_requires_verification || $conditional,
                    'is_guaranteed' => false,
                    'example' => null,
                ];
            }

            $text = $this->formatRate($rate).'%';

            if ($cap !== null && Money::compare($cap, '0') > 0) {
                $text .= ' (up to ₹'.Money::format($cap).')';
            }

            return [
                'label' => $service->partner_commission_label,
                'display_type' => 'percentage',
                'text' => $text,
                'amount' => null,
                'rate' => $rate,
                'cap_amount' => $cap,
                'basis' => $service->show_commission_basis ? $basisText : null,
                'note' => $service->commission_display_note,
                'verification_note' => $this->verificationNote($rule, $conditional),
                'requires_verification' => $service->commission_requires_verification || $conditional,
                'is_guaranteed' => false,
                'example' => $this->commissionExample($rule, $service, $product),
            ];
        }

        // Fixed amount commission.
        if (Money::compare($amount, '0') > 0) {
            $text = '₹'.Money::format($amount);

            if ($cap !== null && Money::compare($cap, '0') > 0 && Money::compare($cap, $amount) > 0) {
                $text = 'Up to ₹'.Money::format($cap);
            }

            if ($conditional) {
                return [
                    'label' => $service->partner_commission_label,
                    'display_type' => 'conditional',
                    'text' => $text,
                    'amount' => $amount,
                    'rate' => null,
                    'basis' => $service->show_commission_basis ? ($rule->calculation_basis ?: $this->conditionalBasisText($type)) : null,
                    'note' => $service->commission_display_note,
                    'verification_note' => $this->verificationNote($rule, $conditional),
                    'requires_verification' => true,
                    'is_guaranteed' => false,
                ];
            }

            return [
                'label' => $service->partner_commission_label,
                'display_type' => 'fixed',
                'text' => $text,
                'amount' => $amount,
                'rate' => null,
                'basis' => $service->show_commission_basis ? $rule->calculation_basis : null,
                'note' => $service->commission_display_note,
                'verification_note' => $this->verificationNote($rule, $conditional),
                'requires_verification' => $service->commission_requires_verification,
                'is_guaranteed' => false,
            ];
        }

        // A rule exists but carries no amount. Nothing is invented.
        return [
            'label' => $service->partner_commission_label,
            'display_type' => 'not_configured',
            'text' => null,
            'amount' => null,
            'rate' => null,
            'basis' => null,
            'note' => $service->commission_display_note,
            'verification_note' => null,
            'requires_verification' => $service->commission_requires_verification,
            'is_guaranteed' => false,
        ];
    }

    /**
     * Trim a stored rate down to a readable percentage. The database keeps
     * three decimal places, but a partner never needs to see "15.000%".
     */
    protected function formatRate(string $rate): string
    {
        $trimmed = rtrim(rtrim($rate, '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }

    /**
     * The wording shown when a commission is only payable after a verified
     * event. A potential commission is never presented as a guaranteed
     * earning, so this note is always attached when it applies.
     */
    protected function verificationNote(CommissionConfiguration $rule, bool $conditional): ?string
    {
        if (! $conditional && ! $rule->requires_approval) {
            return null;
        }

        return 'Earn after successful verification.';
    }

    /**
     * Normalise the commission type.
     *
     * Older rules only carry a `basis`, so the basis is mapped onto the
     * equivalent type. A rate always wins over the stored type, because a
     * rule that carries a percentage rate is a percentage rule.
     */
    protected function commissionType(CommissionConfiguration $rule): string
    {
        $type = (string) $rule->commission_type;

        if (Money::compare((string) $rule->rate, '0') > 0 && $rule->basis === 'percentage') {
            return self::COMMISSION_PERCENTAGE;
        }

        if ($rule->basis === 'loan_disbursement') {
            return self::COMMISSION_PER_DISBURSEMENT;
        }

        if (in_array($type, self::COMMISSION_TYPES, true)) {
            return $type;
        }

        return match ($rule->basis) {
            'fixed' => self::COMMISSION_FIXED,
            'percentage' => self::COMMISSION_PERCENTAGE,
            'loan_disbursement' => self::COMMISSION_PER_DISBURSEMENT,
            default => self::COMMISSION_FIXED,
        };
    }

    protected function defaultBasisText(CommissionConfiguration $rule): string
    {
        return match ($rule->eligible_amount_basis) {
            'partner_charge' => 'On partner service charge',
            'product_price' => 'On product price',
            'loan_disbursed_amount' => 'On verified actual disbursed amount',
            default => 'On eligible service amount',
        };
    }

    protected function conditionalBasisText(string $type): string
    {
        return match ($type) {
            self::COMMISSION_PER_APPROVED => 'After the application is approved',
            self::COMMISSION_PER_COMPLETED => 'After the application is completed',
            self::COMMISSION_PER_VERIFIED_REFERRAL => 'After a verified referral conversion',
            self::COMMISSION_PER_TRANSACTION => 'After a successful transaction',
            self::COMMISSION_PER_DISBURSEMENT => 'On verified actual disbursed amount',
            default => 'After successful verification',
        };
    }

    /**
     * A worked example so the partner can see the arithmetic behind a
     * percentage commission.
     *
     * @return array<string, string>|null
     */
    protected function commissionExample(
        CommissionConfiguration $rule,
        Service $service,
        ?Product $product
    ): ?array {
        if ($rule->basis === 'loan_disbursement') {
            return null;
        }

        // The Admin chooses the eligible basis explicitly — the customer
        // charge is never assumed.
        $eligible = match ($rule->eligible_amount_basis) {
            'partner_charge' => (string) ($product?->partner_service_charge ?? $service->partner_service_charge),
            'product_price' => (string) ($product?->customer_price ?? $service->customer_price),
            'loan_disbursed_amount' => '0.00',
            default => (string) ($product?->customer_price ?? $service->customer_price),
        };

        if (Money::compare($eligible, '0') <= 0) {
            return null;
        }

        $gross = bcdiv(bcmul($eligible, (string) $rule->rate, 4), '100', 2);

        if ($rule->cap_amount !== null && Money::compare($gross, (string) $rule->cap_amount) > 0) {
            $gross = (string) $rule->cap_amount;
        }

        $gross = bcadd($gross, '0', 2);

        return [
            'eligible_amount' => $eligible,
            'rate' => (string) $rule->rate,
            'potential_amount' => $gross,
            'basis_text' => $this->defaultBasisText($rule),
        ];
    }
}
