<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePaymentUtrRequest;
use App\Models\Customer;
use App\Models\PaymentOrder;
use App\Models\PaymentWebhookLog;
use App\Models\Partner;
use App\Models\Wallet;
use App\Services\PaymentReconciliationService;
use App\Services\UpiPaymentService;
use App\Services\WalletService;
use App\Support\PaymentSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class UpiCheckoutController extends Controller
{
    use ChecksPermissions;

    public function __construct(
        private readonly UpiPaymentService $upi,
        private readonly PaymentReconciliationService $reconciliation,
        private readonly WalletService $walletService,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Order creation
    |--------------------------------------------------------------------------
    */

    /**
     * Create a UPI QR collection order.
     *
     * Partners may raise a wallet recharge order for their own wallet.
     * Back-office staff may raise service or application charge orders.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'purpose' => ['required', 'string', 'in:wallet_recharge,service_payment,application_charge,other'],
            'amount' => ['required', 'numeric', 'min:1'],
            'description' => ['nullable', 'string', 'max:255'],
            'customer_name' => ['nullable', 'string', 'max:160'],
            'customer_mobile' => ['nullable', 'string', 'max:20'],
            'partner_id' => ['nullable', 'integer'],
            'application_id' => ['nullable', 'integer'],
        ]);

        $user = $request->user();
        $partnerId = null;
        $wallet = null;
        $customerId = null;

        if ($data['purpose'] === 'wallet_recharge') {
            $this->authorize($request, 'wallet.recharge');

            $wallet = $this->resolveOwnWallet($request);

            if (! $wallet) {
                throw ValidationException::withMessages([
                    'purpose' => 'Only partners with a Main Wallet can raise a wallet recharge order.',
                ]);
            }

            $partnerId = $wallet->owner_type === 'partner' ? $wallet->owner_id : null;

            $data['customer_name'] = $data['customer_name'] ?? $request->user()->name;
            $data['customer_mobile'] = $data['customer_mobile'] ?? $request->user()->mobile;
        } else {
            $this->authorize($request, 'upi.create');

            $partnerId = $data['partner_id'] ?? null;

            if ($customerId = $this->resolveCustomerId($request)) {
                $customer = Customer::find($customerId);
                $data['customer_name'] = $data['customer_name'] ?? $customer?->name;
                $data['customer_mobile'] = $data['customer_mobile'] ?? $customer?->mobile;
            }
        }

        try {
            $order = $this->upi->createOrder([
                'purpose' => $data['purpose'],
                'amount' => number_format((float) $data['amount'], 2, '.', ''),
                'wallet' => $wallet,
                'customer_id' => $customerId,
                'customer_name' => $data['customer_name'] ?? null,
                'customer_mobile' => $data['customer_mobile'] ?? null,
                'partner_id' => $partnerId,
                'description' => $data['description'] ?? null,
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Payment order created.',
            'data' => [
                ...$this->upi->publicPayload($order),
                'id' => $order->id,
                'access_token' => $order->access_token,
                'checkout_path' => '/pay/'.$order->access_token,
            ],
        ], 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Customer checkout
    |--------------------------------------------------------------------------
    */

    /**
     * Fetch the checkout payload for an order using its access token.
     */
    public function show(Request $request, string $token): JsonResponse
    {
        $order = $this->findOrderByToken($token);

        if (! $order) {
            return response()->json(['message' => 'This payment link is invalid or has expired.'], 404);
        }

        return response()->json([
            'data' => [
                ...$this->upi->publicPayload($order),
                'is_expired' => $order->expires_at !== null && $order->expires_at->isPast(),
            ],
        ]);
    }

    /**
     * Submit a UTR reference for an order. The order stays PENDING until the
     * transaction is independently verified against an imported bank statement.
     */
    public function submitUtr(StorePaymentUtrRequest $request, string $token): JsonResponse
    {
        $order = $this->findOrderByToken($token);

        if (! $order) {
            return response()->json(['message' => 'This payment link is invalid or has expired.'], 404);
        }

        if (! PaymentSettings::get('upi.allow_customer_utr', true)) {
            return response()->json(['message' => 'UTR submission is currently disabled.'], 422);
        }

        if ($order->expires_at !== null && $order->expires_at->isPast() && $order->status !== PaymentOrder::STATUS_PAID) {
            return response()->json(['message' => 'This payment link has expired. Please request a new payment link.'], 422);
        }

        $result = $this->reconciliation->submitCustomerUtr($order, $request->validated('utr'));

        return response()->json([
            'message' => $result['message'],
            'data' => [
                'status' => $result['status'],
                'matched' => $result['matched'],
                'order_no' => $order->order_no,
                'utr' => $order->refresh()->utr,
                'receipt_no' => $order->refresh()->receipt_no,
            ],
        ], $result['matched'] ? 200 : 202);
    }

    /*
    |--------------------------------------------------------------------------
    | Authorized transaction notification feed
    |--------------------------------------------------------------------------
    */

    /**
     * Receive a transaction notification from an authorized feed.
     *
     * The caller must present either the configured feed token or a valid
     * HMAC-SHA256 signature over the raw request body. Unverified payloads
     * are logged and rejected — they can never settle an order.
     */
    public function notificationFeed(Request $request): JsonResponse
    {
        $token = (string) PaymentSettings::get('upi.notification_feed_token', '');
        $secret = (string) PaymentSettings::get('upi.notification_feed_secret', '');

        $presentedToken = (string) $request->header('X-SetuServe-Feed-Token', '');
        $signature = (string) $request->header('X-SetuServe-Signature', '');
        $eventId = (string) $request->header('X-SetuServe-Event-Id', '');

        $verified = false;

        if ($token !== '' && $presentedToken !== '' && hash_equals($token, $presentedToken)) {
            $verified = true;
        }

        if (! $verified && $secret !== '' && $signature !== '') {
            $expected = hash_hmac('sha256', $request->getContent(), $secret);

            if (hash_equals($expected, $signature)) {
                $verified = true;
            }
        }

        if (! $verified) {
            $this->logWebhook($eventId ?: 'unverified-'.Str::uuid()->toString(), $request, $signature, false, 'rejected', 'Unauthorised notification feed request.');

            return response()->json(['message' => 'Unauthorised notification feed request.'], 401);
        }

        if ($eventId === '') {
            $eventId = 'evt-'.hash('sha256', $request->getContent());
        }

        if (PaymentWebhookLog::where('event_id', $eventId)->exists()) {
            return response()->json(['message' => 'This event has already been processed.'], 200);
        }

        $payload = $request->all();

        $result = $this->reconciliation->handleNotificationFeed($payload, (string) $request->header('X-SetuServe-Provider', 'bank_feed'));

        $this->logWebhook($eventId, $request, $signature, true, $result['status'], $result['message']);

        return response()->json([
            'message' => $result['message'],
            'data' => ['status' => $result['status']],
        ], $result['status'] === 'rejected' ? 422 : 200);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    private function findOrderByToken(string $token): ?PaymentOrder
    {
        return PaymentOrder::with(['qrCode', 'transactions'])
            ->where('access_token', $token)
            ->where('payment_method', 'upi_qr')
            ->first();
    }

    private function resolveOwnWallet(Request $request): ?Wallet
    {
        $user = $request->user();

        $owner = null;

        if ($partner = Partner::where('user_id', $user->id)->first()) {
            $owner = ['type' => 'partner', 'id' => $partner->id];
        } elseif ($agent = \App\Models\FieldAgent::where('user_id', $user->id)->first()) {
            $owner = ['type' => 'field_agent', 'id' => $agent->id];
        } elseif ($distributor = \App\Models\Distributor::where('user_id', $user->id)->first()) {
            $owner = ['type' => 'distributor', 'id' => $distributor->id];
        } elseif ($master = \App\Models\MasterDistributor::where('user_id', $user->id)->first()) {
            $owner = ['type' => 'master_distributor', 'id' => $master->id];
        }

        if (! $owner) {
            return null;
        }

        // The Main Wallet is created on demand so a partner can recharge
        // before any other wallet activity has happened.
        return $this->walletService->wallet($owner['type'], $owner['id'], 'main');
    }

    private function resolveCustomerId(Request $request): ?int
    {
        $user = $request->user();

        $customer = Customer::where('mobile', $user->mobile)->first()
            ?? Customer::where('email', $user->email)->first();

        return $customer?->id;
    }

    private function logWebhook(
        string $eventId,
        Request $request,
        string $signature,
        bool $verified,
        string $status,
        ?string $error = null,
    ): void {
        try {
            PaymentWebhookLog::create([
                'provider' => (string) $request->header('X-SetuServe-Provider', 'bank_feed'),
                'event_id' => $eventId,
                'event_type' => (string) $request->header('X-SetuServe-Event-Type', 'transaction'),
                'signature' => $signature !== '' ? substr($signature, 0, 255) : null,
                'signature_verified' => $verified,
                'payload' => $request->getContent(),
                'status' => $status,
                'error_message' => $error,
                'processed_at' => now(),
            ]);
        } catch (\Throwable) {
            // Never let logging break the response path.
        }
    }
}
