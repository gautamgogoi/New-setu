<?php

namespace App\Services;

use App\Models\Partner;
use App\Models\PartnerReferralCode;
use App\Models\PartnerReferralLink;
use App\Models\ReferralClick;
use App\Models\ReferralCommissionRule;
use App\Models\ReferralCommissionTransaction;
use App\Models\ReferralConversion;
use App\Models\Service;
use App\Models\ServiceReferralSetting;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * External referral programme.
 *
 * The important invariant: a click is never money.
 *
 *  - `generateLink()` builds a URL using ONLY the provider URL and tracking
 *    parameters the admin configured.
 *  - `recordClick()` records intent and nothing else.
 *  - `verifyConversion()` is the only path that can make a conversion
 *    eligible, and it is an admin only operation.
 *  - `creditCommission()` moves money into the partner's commission wallet,
 *    idempotently.
 */
class ReferralService
{
    public function __construct(private readonly WalletService $walletService) {}

    /**
     * The partner's unique referral code for a provider setting.
     */
    public function partnerCode(Partner $partner, ServiceReferralSetting $setting): PartnerReferralCode
    {
        $existing = PartnerReferralCode::where('partner_id', $partner->id)
            ->where('service_referral_setting_id', $setting->id)
            ->first();

        if ($existing) {
            return $existing;
        }

        return PartnerReferralCode::create([
            'partner_id' => $partner->id,
            'service_referral_setting_id' => $setting->id,
            'code' => $this->generateCode($partner),
            'is_active' => true,
        ]);
    }

    /**
     * Build the destination URL for a partner.
     *
     * Only the admin configured URL and tracking parameters are used. Nothing
     * is invented and no third party credentials are ever exposed.
     */
    public function buildUrl(
        Partner $partner,
        ServiceReferralSetting $setting,
        ?PartnerReferralCode $code = null
    ): string {
        $code ??= $this->partnerCode($partner, $setting);

        $template = $setting->partner_url_template;
        $base = $template ?: $setting->common_url;

        if (! $base) {
            throw new RuntimeException('This referral service has no link configured yet.');
        }

        $url = $this->interpolate($base, [
            'code' => $code->code,
            'partner_code' => $partner->partner_code,
            'partner_id' => (string) $partner->id,
            'ref' => $code->code,
        ]);

        $parameters = array_filter([
            'ref' => $code->code,
            'referral_code' => $code->code,
            'affiliate_id' => $setting->affiliate_id,
            'campaign_id' => $setting->campaign_id,
            'tracking_id' => $setting->tracking_id,
            'partner_code' => $partner->partner_code,
        ], fn ($value) => $value !== null && $value !== '');

        if ($parameters === []) {
            return $url;
        }

        $separator = str_contains($url, '?') ? '&' : '?';

        return $url.$separator.http_build_query($parameters);
    }

    /**
     * Generate (or reuse) the partner's referral link for a provider.
     */
    public function generateLink(
        Partner $partner,
        ServiceReferralSetting $setting,
        ?Service $service = null
    ): PartnerReferralLink {
        $service ??= $setting->service;

        if (! $service) {
            throw new RuntimeException('This referral service is not linked to a catalogue service.');
        }

        if (! $setting->is_active) {
            throw new RuntimeException('This referral service is currently inactive.');
        }

        if ($setting->expiry_date && now()->gt($setting->expiry_date->endOfDay())) {
            throw new RuntimeException('This referral service has expired.');
        }

        $code = $this->partnerCode($partner, $setting);

        $link = PartnerReferralLink::where('partner_id', $partner->id)
            ->where('service_referral_setting_id', $setting->id)
            ->where('status', 'GENERATED')
            ->first();

        if ($link) {
            return $link;
        }

        return PartnerReferralLink::create([
            'partner_id' => $partner->id,
            'service_id' => $service->id,
            'service_referral_setting_id' => $setting->id,
            'partner_referral_code_id' => $code->id,
            'url' => $this->buildUrl($partner, $setting, $code),
            'link_type' => $setting->link_type,
            'status' => 'GENERATED',
        ]);
    }

    /**
     * Record that a partner opened a referral link.
     *
     * This deliberately creates no commission. A click is intent, not a
     * conversion.
     */
    public function recordClick(
        PartnerReferralLink $link,
        ?string $ipAddress = null,
        ?string $userAgent = null,
        ?string $referer = null
    ): ReferralClick {
        return DB::transaction(function () use ($link, $ipAddress, $userAgent, $referer) {
            $click = ReferralClick::create([
                'partner_referral_link_id' => $link->id,
                'partner_id' => $link->partner_id,
                'service_id' => $link->service_id,
                // The raw IP is never stored, only a salted hash.
                'ip_hash' => $ipAddress ? hash('sha256', config('app.key').'|'.$ipAddress) : null,
                'user_agent' => $userAgent ? Str::limit($userAgent, 250, '') : null,
                'referer' => $referer ? Str::limit($referer, 250, '') : null,
                'clicked_at' => now(),
            ]);

            $link->increment('clicks_count');

            if ($link->status === 'GENERATED') {
                $link->forceFill(['status' => 'CLICKED'])->save();
            }

            return $click;
        });
    }

    /**
     * Mark a click as having been redirected to the provider.
     */
    public function markRedirected(ReferralClick $click): void
    {
        if ($click->redirected_at) {
            return;
        }

        $click->forceFill(['redirected_at' => now()])->save();
    }

    /**
     * Admin verification of a conversion. Until this runs a conversion is not
     * eligible for commission.
     */
    public function verifyConversion(
        ReferralConversion $conversion,
        ?int $adminUserId = null,
        ?string $notes = null
    ): ReferralConversion {
        if ($conversion->status === 'CONVERTED') {
            return $conversion;
        }

        return DB::transaction(function () use ($conversion, $adminUserId, $notes) {
            $conversion->forceFill([
                'status' => 'CONVERTED',
                'verified_by' => $adminUserId,
                'verified_at' => now(),
                'notes' => $notes ?? $conversion->notes,
            ])->save();

            if ($conversion->referral_click_id) {
                ReferralClick::where('id', $conversion->referral_click_id)
                    ->update(['converted_at' => now()]);
            }

            return $conversion;
        });
    }

    /**
     * Reject a conversion. No commission can ever be credited for it.
     */
    public function rejectConversion(ReferralConversion $conversion, ?int $adminUserId = null, ?string $notes = null): ReferralConversion
    {
        $conversion->forceFill([
            'status' => 'REJECTED',
            'verified_by' => $adminUserId,
            'verified_at' => now(),
            'notes' => $notes ?? $conversion->notes,
        ])->save();

        return $conversion;
    }

    /**
     * Calculate the commission for a conversion using the rule in force.
     *
     * @return array{amount: string, rule_id: int|null}
     */
    public function calculateCommission(ReferralConversion $conversion): array
    {
        $rule = $this->resolveRule($conversion);

        if (! $rule) {
            return ['amount' => '0.00', 'rule_id' => null];
        }

        $eligible = (string) $conversion->eligible_amount;

        if (Money::compare($eligible, (string) $rule->minimum_eligible_amount) < 0) {
            return ['amount' => '0.00', 'rule_id' => $rule->id];
        }

        // A rule may be a flat amount per verified referral, or a percentage
        // of the eligible amount. A percentage wins when a rate is set.
        $amount = (string) $rule->amount;

        if ((string) $rule->rate !== '0.000' && (string) $rule->rate !== '') {
            $amount = bcdiv(bcmul($eligible, (string) $rule->rate, 4), '100', 4);
        }

        if ($rule->cap_amount !== null && Money::compare($amount, (string) $rule->cap_amount) > 0) {
            $amount = (string) $rule->cap_amount;
        }

        return ['amount' => bcadd($amount, '0', 2), 'rule_id' => $rule->id];
    }

    /**
     * Credit the referral commission into the partner's commission wallet.
     *
     * Idempotent: the transaction number is derived from the conversion id,
     * so a replayed approval can never credit twice.
     */
    public function creditCommission(ReferralConversion $conversion, ?int $adminUserId = null): ?ReferralCommissionTransaction
    {
        if ($conversion->status !== 'CONVERTED') {
            throw new RuntimeException('Only a verified conversion can be credited.');
        }

        $calculation = $this->calculateCommission($conversion);

        if (Money::compare($calculation['amount'], '0') <= 0) {
            return null;
        }

        return DB::transaction(function () use ($conversion, $calculation, $adminUserId) {
            $transactionNo = 'SS-RCM-'.now()->year.'-'.str_pad((string) $conversion->id, 8, '0', STR_PAD_LEFT);

            $existing = ReferralCommissionTransaction::where('transaction_no', $transactionNo)->first();

            if ($existing) {
                return $existing;
            }

            $wallet = $this->walletService->wallet('partner', $conversion->partner_id, 'commission');

            $walletTransaction = $this->walletService->credit(
                $wallet,
                $calculation['amount'],
                'referral_commission_credit',
                'referral_conversion',
                $conversion->id,
                'Referral commission for verified conversion',
                $adminUserId,
                $transactionNo,
            );

            $record = ReferralCommissionTransaction::create([
                'referral_conversion_id' => $conversion->id,
                'partner_id' => $conversion->partner_id,
                'wallet_transaction_id' => $walletTransaction->id,
                'transaction_no' => $transactionNo,
                'amount' => $calculation['amount'],
                'status' => 'CREDITED',
                'credited_at' => now(),
            ]);

            $conversion->forceFill([
                'status' => 'COMMISSION_APPROVED',
                'commission_amount' => $calculation['amount'],
            ])->save();

            return $record;
        });
    }

    /**
     * The commission rule in force for a referral setting.
     */
    public function resolveRuleFor(ServiceReferralSetting $setting): ?ReferralCommissionRule
    {
        $today = now()->toDateString();

        return ReferralCommissionRule::where('service_referral_setting_id', $setting->id)
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $today))
            ->where(fn ($q) => $q->whereNull('effective_to')->orWhere('effective_to', '>=', $today))
            ->orderByDesc('id')
            ->first();
    }

    /**
     * The commission rule in force for a conversion.
     */
    public function resolveRule(ReferralConversion $conversion): ?ReferralCommissionRule
    {
        $today = now()->toDateString();

        return ReferralCommissionRule::where('service_referral_setting_id', $conversion->service_referral_setting_id)
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $today))
            ->where(fn ($q) => $q->whereNull('effective_to')->orWhere('effective_to', '>=', $today))
            ->orderByDesc('id')
            ->first();
    }

    /**
     * Replace {placeholders} in a URL template.
     */
    protected function interpolate(string $template, array $values): string
    {
        return preg_replace_callback(
            '/\{([a-z_]+)\}/i',
            fn (array $matches) => $values[strtolower($matches[1])] ?? $matches[0],
            $template
        );
    }

    protected function generateCode(Partner $partner): string
    {
        return Str::upper(Str::substr($partner->partner_code, 0, 4)).'-'.Str::upper(Str::random(6));
    }
}
