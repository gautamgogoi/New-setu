<?php

namespace App\Support;

use App\Models\PaymentSetting;
use Illuminate\Support\Facades\DB;

class PaymentSettings
{
    /**
     * Canonical UPI collection settings with their labels and types.
     *
     * @return array<string, array{label:string, type:string, default:mixed, is_secret:bool, is_public:bool, sort_order:int}>
     */
    public static function definitions(): array
    {
        return [
            'upi.merchant_vpa' => [
                'label' => 'Registered UPI ID (VPA)',
                'type' => 'string',
                'default' => '',
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 10,
            ],
            'upi.merchant_name' => [
                'label' => 'Merchant / business name',
                'type' => 'string',
                'default' => 'SetuServe',
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 20,
            ],
            'upi.merchant_qr_path' => [
                'label' => 'Existing merchant QR code',
                'type' => 'string',
                'default' => '',
                'is_secret' => false,
                'is_public' => false,
                'sort_order' => 30,
            ],
            'upi.merchant_qr_name' => [
                'label' => 'Uploaded merchant QR file name',
                'type' => 'string',
                'default' => '',
                'is_secret' => false,
                'is_public' => false,
                'sort_order' => 31,
            ],
            'upi.description' => [
                'label' => 'Payment description',
                'type' => 'string',
                'default' => 'SetuServe Payment',
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 40,
            ],
            'upi.minimum_amount' => [
                'label' => 'Minimum payment amount',
                'type' => 'decimal',
                'default' => '10.00',
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 50,
            ],
            'upi.maximum_amount' => [
                'label' => 'Maximum payment amount',
                'type' => 'decimal',
                'default' => '500000.00',
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 60,
            ],
            'upi.expiry_minutes' => [
                'label' => 'Payment expiry (minutes)',
                'type' => 'integer',
                'default' => 30,
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 70,
            ],
            'upi.is_enabled' => [
                'label' => 'Enable UPI QR payments',
                'type' => 'boolean',
                'default' => false,
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 80,
            ],
            'upi.instructions' => [
                'label' => 'Payment instructions for customers',
                'type' => 'text',
                'default' => "1. Open any UPI app (Google Pay, PhonePe, Paytm, BHIM).\n2. Scan the QR code shown on this page.\n3. Verify the amount and merchant name before paying.\n4. Submit the UTR / transaction reference below after paying.",
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 90,
            ],
            'upi.reconciliation_window_days' => [
                'label' => 'Reconciliation matching window (days)',
                'type' => 'integer',
                'default' => 7,
                'is_secret' => false,
                'is_public' => false,
                'sort_order' => 100,
            ],
            'upi.notification_feed_token' => [
                'label' => 'Authorized transaction notification feed token',
                'type' => 'string',
                'default' => '',
                'is_secret' => true,
                'is_public' => false,
                'sort_order' => 110,
            ],
            'upi.notification_feed_secret' => [
                'label' => 'Authorized notification feed signing secret',
                'type' => 'string',
                'default' => '',
                'is_secret' => true,
                'is_public' => false,
                'sort_order' => 120,
            ],
            'upi.allow_customer_utr' => [
                'label' => 'Allow customers to submit their UTR reference',
                'type' => 'boolean',
                'default' => true,
                'is_secret' => false,
                'is_public' => true,
                'sort_order' => 130,
            ],
        ];
    }

    /**
     * All settings as a typed key => value map.
     *
     * @return array<string, mixed>
     */
    public static function all(): array
    {
        $definitions = self::definitions();
        $stored = PaymentSetting::query()->pluck('value', 'key')->all();

        $values = [];

        foreach ($definitions as $key => $definition) {
            $raw = $stored[$key] ?? null;
            $values[$key] = self::cast($raw, $definition['type'], $definition['default']);
        }

        return $values;
    }

    /**
     * Public (non secret) settings, safe to expose to the checkout page.
     *
     * @return array<string, mixed>
     */
    public static function publicAll(): array
    {
        $definitions = self::definitions();
        $values = self::all();

        $public = [];

        foreach ($definitions as $key => $definition) {
            if ($definition['is_public']) {
                $public[$key] = $values[$key];
            }
        }

        return $public;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $values = self::all();

        return $values[$key] ?? $default;
    }

    /**
     * The short (dot-less) name of a canonical setting key, e.g. "merchant_vpa".
     */
    public static function shortKey(string $canonical): string
    {
        return str_starts_with($canonical, 'upi.') ? substr($canonical, 4) : $canonical;
    }

    /**
     * The canonical key for a short setting name, e.g. "upi.merchant_vpa".
     */
    public static function canonicalKey(string $short): string
    {
        return str_contains($short, '.') ? $short : 'upi.'.$short;
    }

    /**
     * Map a set of short setting names onto their canonical keys.
     *
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    public static function canonicalise(array $values): array
    {
        $canonical = [];

        foreach ($values as $key => $value) {
            $canonical[self::canonicalKey($key)] = $value;
        }

        return $canonical;
    }

    public static function isEnabled(): bool
    {
        return (bool) self::get('upi.is_enabled', false);
    }

    /**
     * Persist a set of settings, creating missing rows.
     *
     * @param  array<string, mixed>  $values
     */
    public static function put(array $values, ?int $userId = null): void
    {
        $definitions = self::definitions();

        DB::transaction(function () use ($values, $definitions, $userId) {
            foreach ($values as $key => $value) {
                if (! isset($definitions[$key])) {
                    continue;
                }

                $definition = $definitions[$key];

                PaymentSetting::updateOrCreate(
                    ['key' => $key],
                    [
                        'group' => 'upi',
                        'label' => $definition['label'],
                        'value' => $value === null ? null : self::encode($value, $definition['type']),
                        'type' => $definition['type'],
                        'is_secret' => $definition['is_secret'],
                        'is_public' => $definition['is_public'],
                        'sort_order' => $definition['sort_order'],
                    ],
                );
            }
        });
    }

    /**
     * Seed any missing setting rows so the admin screen always renders.
     */
    public static function seedDefaults(): void
    {
        foreach (self::definitions() as $key => $definition) {
            PaymentSetting::firstOrCreate(
                ['key' => $key],
                [
                    'group' => 'upi',
                    'label' => $definition['label'],
                    'value' => (string) $definition['default'],
                    'type' => $definition['type'],
                    'is_secret' => $definition['is_secret'],
                    'is_public' => $definition['is_public'],
                    'sort_order' => $definition['sort_order'],
                ],
            );
        }
    }

    private static function cast(?string $raw, string $type, mixed $default): mixed
    {
        if ($raw === null) {
            return $default;
        }

        if ($type === 'boolean') {
            return in_array(strtolower(trim($raw)), ['1', 'true', 'yes', 'on'], true);
        }

        if ($raw === '') {
            return $default;
        }

        return match ($type) {
            'integer' => (int) $raw,
            'decimal' => number_format((float) $raw, 2, '.', ''),
            default => $raw,
        };
    }

    /**
     * Encode a value for storage so booleans never collapse into an empty string.
     */
    private static function encode(mixed $value, string $type): string
    {
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }

        if ($type === 'decimal' && is_numeric($value)) {
            return number_format((float) $value, 2, '.', '');
        }

        return (string) $value;
    }
}
