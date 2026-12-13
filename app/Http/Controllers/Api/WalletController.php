<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\CommissionPayout;
use App\Models\Partner;
use App\Models\PayoutItem;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Services\WalletService;
use App\Support\GatewaySettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class WalletController
{
    public function __construct(private readonly WalletService $walletService) {}

    public function index(Request $request): JsonResponse
    {
        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'No wallet owner found for this account.'], 404);
        }

        $main = $this->walletService->wallet($owner['type'], $owner['id'], 'main');
        $commission = $this->walletService->wallet($owner['type'], $owner['id'], 'commission');

        $transactions = WalletTransaction::where('wallet_id', $main->id)
            ->orderByDesc('id')
            ->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'balance' => $main->balance,
            'total_recharged' => $main->total_recharged,
            'total_deducted' => $main->total_deducted,
            'total_credited_commission' => $commission->total_credited_commission,
            'total_paid' => $commission->total_paid,
            'available' => $commission->balance,
            'pending' => $this->pendingCommission($owner),
            'main_wallet' => [
                'balance' => $main->balance,
                'total_recharged' => $main->total_recharged,
                'total_deducted' => $main->total_deducted,
            ],
            'commission_wallet' => [
                'balance' => $commission->balance,
                'total_credited' => $commission->total_credited_commission,
                'total_paid' => $commission->total_paid,
            ],
            'transactions' => [
                'data' => $transactions->getCollection()->map(fn (WalletTransaction $t) => [
                    'id' => $t->id,
                    'transaction_no' => $t->transaction_no,
                    'direction' => $t->direction,
                    'type' => $t->type,
                    'amount' => $t->amount,
                    'balance_after' => $t->balance_after,
                    'description' => $t->description,
                    'created_at' => $t->created_at?->toIso8601String(),
                ])->all(),
                'meta' => [
                    'current_page' => $transactions->currentPage(),
                    'last_page' => $transactions->lastPage(),
                    'per_page' => $transactions->perPage(),
                    'total' => $transactions->total(),
                ],
            ],
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'No wallet owner found for this account.'], 404);
        }

        $walletType = $request->query('wallet_type', 'main');
        $wallet = $this->walletService->wallet($owner['type'], $owner['id'], $walletType);

        $query = WalletTransaction::where('wallet_id', $wallet->id)->orderByDesc('id');

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }
        if ($direction = $request->query('direction')) {
            $query->where('direction', $direction);
        }
        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $paginator = $query->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (WalletTransaction $t) => [
                'id' => $t->id,
                'transaction_no' => $t->transaction_no,
                'direction' => $t->direction,
                'type' => $t->type,
                'amount' => $t->amount,
                'balance_after' => $t->balance_after,
                'description' => $t->description,
                'created_at' => $t->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function recharge(Request $request): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:100', 'max:500000'],
        ]);

        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'Only partners can recharge the wallet.'], 403);
        }

        $wallet = $this->walletService->wallet($owner['type'], $owner['id'], 'main');
        $amount = number_format((float) $data['amount'], 2, '.', '');

        $order = \App\Models\PaymentOrder::create([
            'order_no' => 'SS-PAY-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 10)),
            'wallet_id' => $wallet->id,
            'amount' => $amount,
            'currency' => 'INR',
            'gateway' => 'razorpay',
            'status' => 'created',
        ]);

        $keyId = GatewaySettings::get('payment', 'razorpay_key_id');
        $secret = GatewaySettings::get('payment', 'razorpay_key_secret');

        if (! $keyId || ! $secret) {
            return response()->json([
                'message' => 'The payment gateway is not configured yet. Please contact your administrator.',
                'payment_order' => [
                    'payment_order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'amount' => $amount,
                    'currency' => 'INR',
                    'status' => 'awaiting_gateway_configuration',
                ],
            ], 202);
        }

        $gatewayOrderId = 'order_'.$order->order_no;

        $order->forceFill([
            'gateway_order_id' => $gatewayOrderId,
            'status' => 'created',
        ])->save();

        return response()->json([
            'payment_order' => [
                'payment_order_id' => $order->id,
                'order_no' => $order->order_no,
                'gateway_order_id' => $gatewayOrderId,
                'amount' => $amount,
                'currency' => 'INR',
                'gateway' => 'razorpay',
                'key_id' => $keyId,
            ],
            'razorpay' => [
                'key' => $keyId,
                'order_id' => $gatewayOrderId,
                'amount' => (int) round((float) $amount * 100),
                'currency' => 'INR',
            ],
        ]);
    }

    public function verifyRecharge(Request $request): JsonResponse
    {
        $data = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
            'payment_order_id' => ['nullable', 'integer'],
        ]);

        $order = \App\Models\PaymentOrder::where('gateway_order_id', $data['razorpay_order_id'])
            ->orWhere('id', $data['payment_order_id'] ?? 0)
            ->first();

        if (! $order) {
            return response()->json(['message' => 'Payment order not found.'], 404);
        }

        $secret = GatewaySettings::get('payment', 'razorpay_key_secret');

        if (! $secret) {
            return response()->json(['message' => 'The payment gateway is not configured yet.'], 422);
        }

        $expected = hash_hmac('sha256', $data['razorpay_order_id'].'|'.$data['razorpay_payment_id'], $secret);

        if (! hash_equals($expected, $data['razorpay_signature'])) {
            return response()->json(['message' => 'Payment signature verification failed.'], 422);
        }

        $existingPayment = \App\Models\PaymentTransaction::where('gateway_payment_id', $data['razorpay_payment_id'])->first();

        if ($existingPayment && $existingPayment->is_idempotent_processed) {
            return response()->json([
                'message' => 'This payment has already been processed.',
                'already_processed' => true,
                'transaction_no' => $existingPayment->transaction_no,
            ]);
        }

        $result = DB::transaction(function () use ($order, $existingPayment, $data, $secret) {
            $payment = $existingPayment ?: \App\Models\PaymentTransaction::create([
                'payment_order_id' => $order->id,
                'gateway_payment_id' => $data['razorpay_payment_id'],
                'gateway_signature' => $data['razorpay_signature'],
                'amount' => $order->amount,
                'status' => 'captured',
            ]);

            $wallet = Wallet::where('id', $order->wallet_id)->lockForUpdate()->firstOrFail();

            $transaction = $this->walletService->credit(
                $wallet,
                $order->amount,
                'recharge',
                'payment_order',
                $order->id,
                'Wallet recharge via '.$data['razorpay_payment_id'],
                null,
                'SS-RCH-'.$order->order_no,
            );

            $payment->forceFill([
                'status' => 'captured',
                'is_idempotent_processed' => true,
                'transaction_no' => $transaction->transaction_no,
            ])->save();

            $order->forceFill(['status' => 'paid'])->save();

            return $transaction;
        });

        return response()->json([
            'message' => 'Payment verified. Wallet credited.',
            'transaction_no' => $result->transaction_no,
            'balance_after' => $result->balance_after,
        ]);
    }

    public function statement(Request $request): JsonResponse
    {
        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'No wallet owner found for this account.'], 404);
        }

        $walletType = $request->query('wallet_type', 'main');
        $wallet = $this->walletService->wallet($owner['type'], $owner['id'], $walletType);

        $query = WalletTransaction::where('wallet_id', $wallet->id)->orderBy('id');

        if ($from = $request->query('from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $transactions = $query->get();

        $opening = '0.00';
        $first = $transactions->first();

        if ($first) {
            $previous = WalletTransaction::where('wallet_id', $wallet->id)
                ->where('id', '<', $first->id)
                ->orderByDesc('id')
                ->first();

            $opening = $previous ? (string) $previous->balance_after : '0.00';
        }

        $closing = $transactions->last()?->balance_after ?? $wallet->balance;

        return response()->json([
            'wallet' => [
                'type' => $walletType,
                'balance' => $wallet->balance,
                'owner_type' => $owner['type'],
                'owner_id' => $owner['id'],
            ],
            'period' => [
                'from' => $request->query('from'),
                'to' => $request->query('to'),
            ],
            'opening_balance' => $opening,
            'closing_balance' => (string) $closing,
            'rows' => $transactions->map(fn (WalletTransaction $t) => [
                'transaction_no' => $t->transaction_no,
                'date' => $t->created_at?->format('Y-m-d H:i:s'),
                'direction' => $t->direction,
                'type' => $t->type,
                'amount' => $t->amount,
                'balance_after' => $t->balance_after,
                'description' => $t->description,
            ])->all(),
        ]);
    }

    public function payouts(Request $request): JsonResponse
    {
        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'No wallet owner found for this account.'], 404);
        }

        $payouts = CommissionPayout::where('beneficiary_type', $owner['type'])
            ->where('beneficiary_id', $owner['id'])
            ->orderByDesc('id')
            ->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $payouts->getCollection()->map(fn (CommissionPayout $p) => [
                'id' => $p->id,
                'payout_no' => $p->payout_no,
                'amount' => $p->amount,
                'status' => $p->status,
                'payment_reference' => $p->payment_reference,
                'remarks' => $p->remarks,
                'created_at' => $p->created_at?->toIso8601String(),
                'paid_at' => $p->paid_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $payouts->currentPage(),
                'last_page' => $payouts->lastPage(),
                'per_page' => $payouts->perPage(),
                'total' => $payouts->total(),
            ],
        ]);
    }

    public function requestPayout(Request $request): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1'],
        ]);

        $owner = $this->resolveOwner($request);

        if (! $owner) {
            return response()->json(['message' => 'Only partners can request commission payouts.'], 403);
        }

        $wallet = $this->walletService->wallet($owner['type'], $owner['id'], 'commission');

        if (bccomp((string) $wallet->balance, (string) $data['amount'], 2) < 0) {
            return response()->json([
                'message' => 'The requested amount exceeds your available commission balance.',
            ], 422);
        }

        $partner = $owner['type'] === 'partner' ? Partner::find($owner['id']) : null;

        $payout = DB::transaction(function () use ($owner, $data, $wallet, $partner) {
            $payout = CommissionPayout::create([
                'payout_no' => 'SS-PAYOUT-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 8)),
                'beneficiary_type' => $owner['type'],
                'beneficiary_id' => $owner['id'],
                'wallet_id' => $wallet->id,
                'amount' => number_format((float) $data['amount'], 2, '.', ''),
                'bank_name' => $partner?->bank_name,
                'bank_account_number' => $partner?->bank_account_number,
                'bank_ifsc' => $partner?->bank_ifsc,
                'status' => 'requested',
            ]);

            AuditLog::create([
                'user_id' => auth()->id(),
                'action' => 'payout.request',
                'subject_type' => 'commission_payout',
                'subject_id' => $payout->id,
                'description' => 'Payout requested: '.$payout->payout_no,
                'new_values' => ['amount' => $payout->amount],
            ]);

            return $payout;
        });

        return response()->json([
            'message' => 'Payout request submitted for approval.',
            'payout' => ['id' => $payout->id, 'payout_no' => $payout->payout_no, 'amount' => $payout->amount, 'status' => $payout->status],
        ], 201);
    }

    private function pendingCommission(array $owner): string
    {
        return (string) \App\Models\CommissionTransaction::where('beneficiary_type', $owner['type'])
            ->where('beneficiary_id', $owner['id'])
            ->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])
            ->sum('amount');
    }

    private function resolveOwner(Request $request): ?array
    {
        $user = $request->user();

        if (! $user) {
            return null;
        }

        // Resolve by the authenticated relationship first. Older back-office
        // records may have been created without user_id; in that case only
        // link an unclaimed record with the same verified login email and
        // matching role. This avoids assigning one user's wallet to another.
        $role = $user->role?->slug;
        $ownerTypes = [
            'retail_partner' => ['type' => 'partner', 'model' => Partner::class],
            'field_agent' => ['type' => 'field_agent', 'model' => \App\Models\FieldAgent::class],
            'distributor' => ['type' => 'distributor', 'model' => \App\Models\Distributor::class],
            'master_distributor' => ['type' => 'master_distributor', 'model' => \App\Models\MasterDistributor::class],
        ];

        $mapping = $ownerTypes[$role] ?? null;

        if (! $mapping) {
            return null;
        }

        $model = $mapping['model'];
        $record = $model::where('user_id', $user->id)->first();

        if (! $record && $user->email) {
            $record = $model::whereNull('user_id')
                ->where('email', $user->email)
                ->lockForUpdate()
                ->first();

            if ($record) {
                $record->forceFill(['user_id' => $user->id])->save();
            }
        }

        return $record
            ? ['type' => $mapping['type'], 'id' => (int) $record->id]
            : null;
    }
}
