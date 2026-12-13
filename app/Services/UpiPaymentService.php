<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\PaymentOrder;
use App\Models\PaymentQrCode;
use App\Models\PaymentReference;
use App\Models\Partner;
use App\Models\Wallet;
use App\Support\PaymentSettings;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class UpiPaymentService
{
    public const PURPOSES = [
        'wallet_recharge',
        'service_payment',
        'application_charge',
        'other',
    ];

    public function __construct(private readonly QrCodeService $qrCodeService) {}

    /**
     * @return array<string, mixed>
     */
    public function settings(): array
    {
        return PaymentSettings::all();
    }

    public function isEnabled(): bool
    {
        return PaymentSettings::isEnabled();
    }

    /**
     * Ensure the collection is usable before an order can be created.
     *
     * @return array{ok:bool, message:?string}
     */
    public function readiness(): array
    {
        $settings = $this->settings();

        if (! $settings['upi.is_enabled']) {
            return ['ok' => false, 'message' => 'UPI QR payments are currently disabled by the administrator.'];
        }

        if (trim((string) $settings['upi.merchant_vpa']) === '') {
            return ['ok' => false, 'message' => 'The merchant UPI ID has not been configured yet. Please contact your administrator.'];
        }

        return ['ok' => true, 'message' => null];
    }

    /**
     * Generate a sequential daily payment reference, e.g. SSPAY202612060001.
     */
    public function generateReference(): string
    {
        $prefix = 'SSPAY'.now()->format('Ymd');

        for ($attempt = 0; $attempt < 25; $attempt++) {
            $sequence = (int) PaymentReference::where('reference_no', 'like', $prefix.'%')
                ->max('sequence');

            $reference = $prefix.str_pad((string) ($sequence + 1), 4, '0', STR_PAD_LEFT);

            $exists = PaymentReference::where('reference_no', $reference)->exists();

            if (! $exists) {
                return $reference;
            }
        }

        throw new RuntimeException('Unable to allocate a unique payment reference.');
    }

    /**
     * Generate a unique, unguessable access token for the customer checkout page.
     */
    public function generateAccessToken(): string
    {
        for ($attempt = 0; $attempt < 10; $attempt++) {
            $token = Str::random(48);

            if (! PaymentOrder::where('access_token', $token)->exists()) {
                return $token;
            }
        }

        throw new RuntimeException('Unable to allocate a unique payment access token.');
    }

    /**
     * Build a dynamic UPI intent URI for the given order.
     */
    public function buildUri(string $vpa, string $merchantName, string $amount, string $reference, string $description): string
    {
        $params = [
            'pa' => trim($vpa),
            'pn' => mb_substr(trim($merchantName), 0, 25),
            'am' => number_format((float) $amount, 2, '.', ''),
            'cu' => 'INR',
            'tr' => $reference,
            'tn' => mb_substr(trim($description), 0, 50),
            'mc' => 'SetuServe',
        ];

        return 'upi://pay?'.http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    /**
     * Create a UPI QR collection order with its own reference and QR code.
     *
     * @param  array{purpose?:string, amount:string, wallet?:?Wallet, customer_id?:?int, customer_name?:?string, customer_mobile?:?string, partner_id?:?int, description?:?string, status?:string}  $attributes
     */
    public function createOrder(array $attributes): PaymentOrder
    {
        $readiness = $this->readiness();

        if (! $readiness['ok']) {
            throw new RuntimeException($readiness['message'] ?? 'UPI payments are not available.');
        }

        $settings = $this->settings();
        $amount = number_format((float) $attributes['amount'], 2, '.', '');

        $this->assertAmountWithinLimits($amount, $settings);

        return DB::transaction(function () use ($attributes, $settings, $amount) {
            $reference = $this->generateReference();
            $expiresAt = now()->addMinutes((int) $settings['upi.expiry_minutes']);

            $wallet = $attributes['wallet'] ?? null;

            $customer = isset($attributes['customer_id'])
                ? Customer::find($attributes['customer_id'])
                : null;

            $order = PaymentOrder::create([
                'order_no' => $reference,
                'wallet_id' => $wallet?->id,
                'amount' => $amount,
                'currency' => 'INR',
                'gateway' => 'upi_qr',
                'payment_method' => 'upi_qr',
                'purpose' => $attributes['purpose'] ?? 'other',
                'upi_vpa' => $settings['upi.merchant_vpa'],
                'upi_reference_no' => $reference,
                'access_token' => $this->generateAccessToken(),
                'customer_id' => $attributes['customer_id'] ?? $customer?->id,
                'customer_name' => $attributes['customer_name'] ?? $customer?->name,
                'customer_mobile' => $attributes['customer_mobile'] ?? $customer?->mobile,
                'partner_id' => $attributes['partner_id'] ?? $wallet?->owner_id,
                'description' => $attributes['description'] ?? $settings['upi.description'],
                'status' => $attributes['status'] ?? PaymentOrder::STATUS_CREATED,
                'expires_at' => $expiresAt,
            ]);

            PaymentReference::create([
                'reference_no' => $reference,
                'payment_order_id' => $order->id,
                'reference_type' => 'upi_qr',
                'sequence' => (int) substr($reference, -4),
                'amount' => $amount,
                'status' => 'issued',
                'expires_at' => $expiresAt,
                'metadata' => [
                    'purpose' => $order->purpose,
                    'customer_name' => $order->customer_name,
                ],
            ]);

            $this->generateQr($order, $settings);

            return $order->refresh();
        });
    }

    /**
     * (Re)generate the dynamic QR code for an order.
     *
     * @param  array<string, mixed>|null  $settings
     */
    public function generateQr(PaymentOrder $order, ?array $settings = null): PaymentQrCode
    {
        $settings = $settings ?: $this->settings();

        $vpa = (string) ($order->upi_vpa ?: $settings['upi.merchant_vpa']);
        $merchantName = (string) $settings['upi.merchant_name'];
        $description = (string) ($order->description ?: $settings['upi.description']);
        $reference = (string) ($order->upi_reference_no ?: $order->order_no);

        $payload = $this->buildUri($vpa, $merchantName, (string) $order->amount, $reference, $description);
        $svg = $this->qrCodeService->svg($payload);

        $qr = PaymentQrCode::updateOrCreate(
            ['payment_order_id' => $order->id],
            [
                'reference_no' => $reference,
                'qr_type' => 'upi_dynamic',
                'payload' => $payload,
                'svg_content' => $svg,
                'amount' => $order->amount,
                'merchant_name' => $merchantName,
                'upi_vpa' => $vpa,
                'expires_at' => $order->expires_at,
                'is_active' => true,
                'generated_at' => now(),
            ],
        );

        return $qr;
    }

    /**
     * Mark every order whose expiry window has passed as expired.
     */
    public function expireStaleOrders(): int
    {
        $stale = PaymentOrder::whereIn('status', [
            PaymentOrder::STATUS_CREATED,
            PaymentOrder::STATUS_PENDING,
            PaymentOrder::STATUS_VERIFYING,
        ])
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->get();

        foreach ($stale as $order) {
            $order->forceFill(['status' => PaymentOrder::STATUS_EXPIRED])->save();

            PaymentReference::where('payment_order_id', $order->id)
                ->where('status', 'issued')
                ->update(['status' => 'expired']);

            PaymentQrCode::where('payment_order_id', $order->id)
                ->update(['is_active' => false]);
        }

        return $stale->count();
    }

    /**
     * Payload exposed to the customer checkout screen.
     *
     * @return array<string, mixed>
     */
    public function publicPayload(PaymentOrder $order): array
    {
        $settings = $this->settings();
        $qr = $order->qrCode;

        return [
            'order_no' => $order->order_no,
            'reference_no' => $order->upi_reference_no ?: $order->order_no,
            'status' => $order->status,
            'purpose' => $order->purpose,
            'amount' => (string) $order->amount,
            'currency' => $order->currency,
            'customer_name' => $order->customer_name,
            'customer_mobile' => $order->customer_mobile ? $this->maskMobile($order->customer_mobile) : null,
            'description' => $order->description ?: $settings['upi.description'],
            'merchant_name' => $settings['upi.merchant_name'],
            'upi_vpa' => $order->upi_vpa ?: $settings['upi.merchant_vpa'],
            'upi_uri' => $qr?->payload,
            'qr_svg' => $qr?->svg_content,
            'expires_at' => $order->expires_at?->toIso8601String(),
            'instructions' => $settings['upi.instructions'],
            'allow_utr_submission' => (bool) $settings['upi.allow_customer_utr'],
            'utr' => $order->utr,
            'receipt_no' => $order->receipt_no,
            'paid_at' => $order->paid_at?->toIso8601String(),
            'wallet_transaction_no' => $order->transactions()->where('status', 'captured')->value('transaction_no'),
        ];
    }

    private function assertAmountWithinLimits(string $amount, array $settings): void
    {
        $min = (string) $settings['upi.minimum_amount'];
        $max = (string) $settings['upi.maximum_amount'];

        if (bccomp($amount, $min, 2) < 0) {
            throw new RuntimeException('The payment amount is below the minimum allowed amount of ₹'.$min.'.');
        }

        if (bccomp($amount, $max, 2) > 0) {
            throw new RuntimeException('The payment amount is above the maximum allowed amount of ₹'.$max.'.');
        }
    }

    private function maskMobile(string $mobile): string
    {
        $digits = preg_replace('/\D/', '', $mobile);

        if (strlen((string) $digits) <= 4) {
            return str_repeat('*', strlen((string) $digits));
        }

        return str_repeat('*', strlen((string) $digits) - 4).substr((string) $digits, -4);
    }
}
