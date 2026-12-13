<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\PaymentWebhook;
use App\Services\OnboardingPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Signed gateway webhook receiver for the onboarding application fee.
 *
 * The payload signature is verified server side against the configured
 * webhook secret before anything is written to the ledger.
 */
class OnboardingWebhookController extends Controller
{
    use InteractsWithApi;

    public function __construct(protected OnboardingPaymentService $payments) {}

    public function handle(Request $request): JsonResponse
    {
        $payload = $request->all();

        $eventId = (string) ($payload['event_id'] ?? $payload['id'] ?? '');

        if ($eventId !== '') {
            $existing = PaymentWebhook::where('event_id', $eventId)->first();

            if ($existing) {
                // The same webhook was delivered twice. Acknowledge it
                // without processing the payment again.
                return $this->ok(['message' => 'Webhook already processed.', 'duplicate' => true]);
            }
        }

        try {
            $registration = $this->payments->verifyWebhook($payload);
        } catch (\Throwable $e) {
            Log::warning('Onboarding payment webhook rejected', ['reason' => $e->getMessage()]);

            return $this->fail($e->getMessage(), 422);
        }

        PaymentWebhook::updateOrCreate(
            ['event_id' => $eventId !== '' ? $eventId : 'evt_'.Str::random(24)],
            [
                'event_type' => (string) ($payload['event_type'] ?? 'payment.captured'),
                'gateway' => 'razorpay',
                'payload' => json_encode($payload),
                'status' => 'processed',
                'processed_at' => now(),
            ],
        );

        return $this->ok([
            'message' => 'Webhook processed.',
            'registration_id' => $registration?->registration_id,
        ]);
    }
}
