<?php

namespace App\Services;

use App\Models\CentreRegistration;
use App\Models\PaymentOrder;
use App\Models\PaymentTransaction;
use App\Support\GatewaySettings;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Handles the mandatory Rs 2,000 centre registration application fee.
 *
 * The money is collected by the gateway and only ever confirmed through an
 * authenticated server side verification (Razorpay signature) or a signed
 * webhook. A browser redirect, a screenshot or a customer supplied UTR is
 * never accepted as proof of payment.
 */
class OnboardingPaymentService
{
    /**
     * Create (or reuse) the payment order for a registration.
     *
     * A retry after a failed payment reuses the same registration and the
     * same open order, so no duplicate application and no duplicate charge
     * can be created.
     */
    public function createOrder(CentreRegistration $registration): PaymentOrder
    {
        $amount = Money::normalise($registration->application_fee ?: CentreOnboardingService::APPLICATION_FEE);

        $existing = PaymentOrder::where('centre_registration_id', $registration->id)
            ->whereIn('status', ['created', 'pending', 'verifying', 'paid', 'failed', 'expired'])
            ->orderByDesc('id')
            ->first();

        if ($existing) {
            // A retry reuses the very same order, so a failed payment can
            // never turn into a duplicate charge on a second application.
            if ($existing->status === 'failed' || $existing->status === 'expired') {
                $existing->forceFill(['status' => 'created'])->save();
            }

            return $existing;
        }

        $order = PaymentOrder::create([
            'order_no' => 'SS-OBP-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 10)),
            'wallet_id' => null,
            'centre_registration_id' => $registration->id,
            'amount' => $amount,
            'currency' => 'INR',
            'gateway' => 'razorpay',
            'status' => 'created',
            'description' => 'Centre registration application fee for '.$registration->registration_id,
        ]);

        $keyId = GatewaySettings::get('payment', 'razorpay_key_id');

        if ($keyId) {
            $order->forceFill([
                'gateway_order_id' => 'order_'.$order->order_no,
            ])->save();
        }

        return $order->fresh();
    }

    /**
     * Build the gateway checkout payload for the applicant.
     *
     * @return array<string, mixed>
     */
    public function checkoutPayload(PaymentOrder $order): array
    {
        $keyId = GatewaySettings::get('payment', 'razorpay_key_id');

        $payload = [
            'payment_order_id' => $order->id,
            'order_no' => $order->order_no,
            'application_id' => $order->centre_registration_id,
            'amount' => Money::normalise($order->amount),
            'currency' => $order->currency ?: 'INR',
            'gateway' => $order->gateway ?: 'razorpay',
        ];

        if ($keyId) {
            $payload['gateway_order_id'] = $order->gateway_order_id;
            $payload['key_id'] = $keyId;
            $payload['razorpay'] = [
                'key' => $keyId,
                'order_id' => $order->gateway_order_id,
                'amount' => (int) round((float) $order->amount * 100),
                'currency' => 'INR',
            ];
        }

        return $payload;
    }

    /**
     * Verify a gateway payment callback and mark the registration as paid.
     *
     * The signature is verified server side against the configured gateway
     * secret. Replaying the same callback is a no-op.
     *
     * @param  array<string, string>  $payload
     */
    public function verifyCallback(array $payload): CentreRegistration
    {
        $data = [
            'razorpay_order_id' => (string) ($payload['razorpay_order_id'] ?? ''),
            'razorpay_payment_id' => (string) ($payload['razorpay_payment_id'] ?? ''),
            'razorpay_signature' => (string) ($payload['razorpay_signature'] ?? ''),
        ];

        if ($data['razorpay_order_id'] === '' || $data['razorpay_payment_id'] === '' || $data['razorpay_signature'] === '') {
            throw new \RuntimeException('The payment callback is missing the gateway order id, payment id or signature.');
        }

        $order = PaymentOrder::where('gateway_order_id', $data['razorpay_order_id'])
            ->orWhere('order_no', $data['razorpay_order_id'])
            ->first();

        if (! $order || ! $order->centre_registration_id) {
            throw new \RuntimeException('Payment order not found.');
        }

        $secret = GatewaySettings::get('payment', 'razorpay_key_secret');

        if (! $secret) {
            throw new \RuntimeException('The payment gateway is not configured yet.');
        }

        $expected = hash_hmac('sha256', $data['razorpay_order_id'].'|'.$data['razorpay_payment_id'], $secret);

        if (! hash_equals($expected, $data['razorpay_signature'])) {
            throw new \RuntimeException('Payment signature verification failed.');
        }

        $registration = CentreRegistration::where('id', $order->centre_registration_id)->firstOrFail();

        $alreadyProcessed = PaymentTransaction::where('gateway_payment_id', $data['razorpay_payment_id'])
            ->where('is_idempotent_processed', true)
            ->exists();

        DB::transaction(function () use ($order, $registration, $data, $alreadyProcessed) {
            $payment = PaymentTransaction::where('gateway_payment_id', $data['razorpay_payment_id'])->first();

            if (! $payment) {
                $payment = PaymentTransaction::create([
                    'payment_order_id' => $order->id,
                    'centre_registration_id' => $registration->id,
                    'gateway_payment_id' => $data['razorpay_payment_id'],
                    'gateway_signature' => $data['razorpay_signature'],
                    'amount' => $order->amount,
                    'payment_method' => 'gateway',
                    'status' => 'captured',
                    'verified_source' => 'gateway_signature',
                    'verified_at' => now(),
                ]);
            }

            if ($alreadyProcessed || $payment->is_idempotent_processed) {
                return;
            }

            $payment->forceFill([
                'status' => 'captured',
                'is_idempotent_processed' => true,
                'verified_source' => 'gateway_signature',
                'verified_at' => now(),
            ])->save();

            $order->forceFill([
                'status' => 'paid',
                'paid_at' => now(),
                'verified_at' => now(),
            ])->save();

            $registration->forceFill([
                'payment_status' => CentreRegistration::PAYMENT_SUCCESS,
                'payment_order_id' => $order->id,
                'payment_transaction_id' => $payment->id,
                'payment_reference' => $data['razorpay_payment_id'],
                'payment_verified_at' => now(),
                'status' => CentreRegistration::STATUS_UNDER_REVIEW,
            ])->save();
        });

        return $registration->fresh();
    }

    /**
     * Confirm a payment through a signed gateway webhook.
     *
     * @param  array<string, mixed>  $payload
     */
    public function verifyWebhook(array $payload): ?CentreRegistration
    {
        $secret = GatewaySettings::get('payment', 'webhook_secret');

        if (! $secret) {
            throw new \RuntimeException('The payment webhook secret is not configured.');
        }

        $signature = (string) ($payload['razorpay_signature'] ?? $payload['X-Razorpay-Signature'] ?? '');

        if ($signature === '') {
            throw new \RuntimeException('The webhook signature is missing.');
        }

        $body = $payload['payload'] ?? $payload;

        $expected = hash_hmac('sha256', json_encode($body), $secret);

        if (! hash_equals($expected, $signature)) {
            throw new \RuntimeException('Webhook signature verification failed.');
        }

        $entity = $body['payload']['payment']['entity'] ?? $body['payment']['entity'] ?? null;

        if (! is_array($entity)) {
            return null;
        }

        $gatewayOrderId = (string) ($entity['order_id'] ?? '');
        $gatewayPaymentId = (string) ($entity['id'] ?? '');

        if ($gatewayOrderId === '' || $gatewayPaymentId === '') {
            return null;
        }

        $order = PaymentOrder::where('gateway_order_id', $gatewayOrderId)->first();

        if (! $order || ! $order->centre_registration_id) {
            return null;
        }

        $registration = CentreRegistration::where('id', $order->centre_registration_id)->firstOrFail();

        $payment = PaymentTransaction::where('gateway_payment_id', $gatewayPaymentId)->first();

        if (! $payment) {
            $payment = PaymentTransaction::create([
                'payment_order_id' => $order->id,
                'centre_registration_id' => $registration->id,
                'gateway_payment_id' => $gatewayPaymentId,
                'amount' => $order->amount,
                'payment_method' => 'gateway',
                'status' => 'captured',
            ]);
        }

        if ($payment->is_idempotent_processed) {
            return $registration;
        }

        DB::transaction(function () use ($order, $registration, $payment, $gatewayPaymentId) {
            $payment->forceFill([
                'status' => 'captured',
                'is_idempotent_processed' => true,
                'verified_source' => 'gateway_webhook',
                'verified_at' => now(),
            ])->save();

            $order->forceFill([
                'status' => 'paid',
                'paid_at' => now(),
                'verified_at' => now(),
            ])->save();

            $registration->forceFill([
                'payment_status' => CentreRegistration::PAYMENT_SUCCESS,
                'payment_order_id' => $order->id,
                'payment_transaction_id' => $payment->id,
                'payment_reference' => $gatewayPaymentId,
                'payment_verified_at' => now(),
                'status' => CentreRegistration::STATUS_UNDER_REVIEW,
            ])->save();
        });

        return $registration->fresh();
    }

    /**
     * Mark a payment as failed so the applicant can retry.
     */
    public function markFailed(CentreRegistration $registration, string $reason): CentreRegistration
    {
        $registration->forceFill([
            'payment_status' => CentreRegistration::PAYMENT_FAILED,
        ])->save();

        PaymentOrder::where('centre_registration_id', $registration->id)
            ->where('status', '!=', 'paid')
            ->update(['status' => 'failed']);

        \App\Models\AuditLog::create([
            'user_id' => null,
            'action' => 'onboarding.payment.failed',
            'subject_type' => CentreRegistration::class,
            'subject_id' => $registration->id,
            'description' => Str::limit($reason, 250),
        ]);

        return $registration->fresh();
    }
}
