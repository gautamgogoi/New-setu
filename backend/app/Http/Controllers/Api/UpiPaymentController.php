<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBankStatementImportRequest;
use App\Http\Requests\StorePaymentUtrRequest;
use App\Http\Requests\UpdatePaymentSettingsRequest;
use App\Jobs\ProcessBankStatementImport;
use App\Models\BankStatementImport;
use App\Models\BankStatementTransaction;
use App\Models\PaymentAuditLog;
use App\Models\PaymentOrder;
use App\Models\PaymentReconciliationLog;
use App\Models\PaymentTransaction;
use App\Models\WalletTransaction;
use App\Services\PaymentReconciliationService;
use App\Services\UpiPaymentService;
use App\Services\WalletService;
use App\Support\Money;
use App\Support\PaymentSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class UpiPaymentController extends Controller
{
    use ChecksPermissions;

    public function __construct(
        private readonly UpiPaymentService $upi,
        private readonly PaymentReconciliationService $reconciliation,
        private readonly WalletService $walletService,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Merchant configuration
    |--------------------------------------------------------------------------
    */

    public function settings(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $values = PaymentSettings::all();
        $definitions = PaymentSettings::definitions();

        $fields = [];

        foreach ($definitions as $key => $definition) {
            $fields[] = [
                'key' => PaymentSettings::shortKey($key),
                'canonical_key' => $key,
                'label' => $definition['label'],
                'type' => $definition['type'],
                'is_secret' => $definition['is_secret'],
                'is_public' => $definition['is_public'],
                'value' => $definition['is_secret'] ? null : $values[$key],
                'configured' => $definition['is_secret'] ? trim((string) $values[$key]) !== '' : true,
            ];
        }

        return response()->json([
            'data' => [
                'fields' => $fields,
                'merchant_qr_url' => $values['upi.merchant_qr_path'] ? '/upi/merchant-qr' : null,
                'merchant_qr_name' => $values['upi.merchant_qr_name'] ?: null,
                'is_configured' => trim((string) $values['upi.merchant_vpa']) !== '',
                'is_enabled' => (bool) $values['upi.is_enabled'],
            ],
        ]);
    }

    public function updateSettings(UpdatePaymentSettingsRequest $request): JsonResponse
    {
        $this->authorize($request, 'upi.configure');

        $data = $request->validated();

        unset($data['merchant_qr'], $data['remove_merchant_qr']);

        // Secret values keep their current value when submitted blank so the
        // admin screen never has to echo an existing credential.
        $definitions = PaymentSettings::definitions();

        foreach (array_keys($data) as $key) {
            if (! is_string($data[$key]) || trim($data[$key]) !== '') {
                continue;
            }

            $definition = $definitions[PaymentSettings::canonicalKey($key)] ?? null;

            if ($definition && $definition['is_secret']) {
                unset($data[$key]);
            }
        }

        $merchantQrPath = PaymentSettings::get('upi.merchant_qr_path');

        if ($request->hasFile('merchant_qr')) {
            $file = $request->file('merchant_qr');

            if ($file->getSize() > 4096) {
                return response()->json(['message' => 'The merchant QR image must be 4 MB or smaller.'], 422);
            }

            if ($merchantQrPath) {
                Storage::disk('private')->delete($merchantQrPath);
            }

            $merchantQrPath = $file->store('upi/merchant', 'private');

            $data['upi.merchant_qr_path'] = $merchantQrPath;
            $data['upi.merchant_qr_name'] = $file->getClientOriginalName();
        }

        if ($request->boolean('remove_merchant_qr')) {
            if ($merchantQrPath) {
                Storage::disk('private')->delete($merchantQrPath);
            }

            $data['upi.merchant_qr_path'] = '';
            $data['upi.merchant_qr_name'] = '';
        }

        $before = PaymentSettings::all();

        PaymentSettings::put(PaymentSettings::canonicalise($data), $request->user()?->id);

        $this->audit($request, 'upi.settings.update', null, $before, PaymentSettings::all());

        return response()->json([
            'message' => 'UPI collection settings updated.',
            'data' => PaymentSettings::publicAll(),
        ]);
    }

    /**
     * Stream the uploaded merchant QR image to an authorised operator.
     */
    public function merchantQr(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $path = PaymentSettings::get('upi.merchant_qr_path');

        if (! $path) {
            return response()->json(['message' => 'No merchant QR image has been uploaded yet.'], 404);
        }

        $disk = Storage::disk('private');

        if (! $disk->exists($path)) {
            return response()->json(['message' => 'The merchant QR image is missing from storage.'], 404);
        }

        return response()->file($disk->path($path));
    }

    /*
    |--------------------------------------------------------------------------
    | Payment manager dashboard
    |--------------------------------------------------------------------------
    */

    public function dashboard(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $base = PaymentOrder::query()->where('payment_method', 'upi_qr');

        $collected = Money::sum(
            (clone $base)->where('status', PaymentOrder::STATUS_PAID)->pluck('amount')
        );

        $walletCredits = Money::sum(
            WalletTransaction::whereIn('type', [
                'upi_qr_recharge',
                'upi_qr_payment',
            ])->pluck('amount')
        );

        return response()->json([
            'data' => [
                'total_orders' => (clone $base)->count(),
                'total_amount_collected' => $collected,
                'successful_payments' => (clone $base)->where('status', PaymentOrder::STATUS_PAID)->count(),
                'pending_payments' => (clone $base)->whereIn('status', [
                    PaymentOrder::STATUS_CREATED,
                    PaymentOrder::STATUS_PENDING,
                    PaymentOrder::STATUS_VERIFYING,
                ])->count(),
                'unmatched_transactions' => BankStatementTransaction::where('status', 'unmatched')->count(),
                'expired_payments' => (clone $base)->where('status', PaymentOrder::STATUS_EXPIRED)->count(),
                'duplicate_transactions' => BankStatementTransaction::where('status', 'duplicate')->count(),
                'wallet_credits' => $walletCredits,
                'wallet_credit_count' => WalletTransaction::whereIn('type', [
                    'upi_qr_recharge',
                    'upi_qr_payment',
                ])->count(),
                'refunded_orders' => (clone $base)->where('status', PaymentOrder::STATUS_REFUNDED)->count(),
                'reconciliation_status' => $this->reconciliationStatus(),
                'recent_orders' => (clone $base)->orderByDesc('id')->limit(8)->get()->map(fn (PaymentOrder $o) => $this->orderSummary($o))->all(),
            ],
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $query = PaymentOrder::query()->where('payment_method', 'upi_qr');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($orderNo = $request->query('order_no')) {
            $query->where(function ($q) use ($orderNo) {
                $q->where('order_no', 'like', '%'.$orderNo.'%')
                    ->orWhere('upi_reference_no', 'like', '%'.$orderNo.'%')
                    ->orWhere('utr', 'like', '%'.$orderNo.'%');
            });
        }

        if ($customer = $request->query('customer')) {
            $query->where(function ($q) use ($customer) {
                $q->where('customer_name', 'like', '%'.$customer.'%')
                    ->orWhere('customer_mobile', 'like', '%'.$customer.'%');
            });
        }

        if ($partnerId = $request->query('partner_id')) {
            $query->where('partner_id', $partnerId);
        }

        if ($amount = $request->query('amount')) {
            $query->where('amount', $amount);
        }

        if ($utr = $request->query('utr')) {
            $query->where('utr', 'like', '%'.$utr.'%');
        }

        if ($purpose = $request->query('purpose')) {
            $query->where('purpose', $purpose);
        }

        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $paginator = $query->orderByDesc('id')->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (PaymentOrder $o) => $this->orderSummary($o))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function order(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $order = PaymentOrder::with(['qrCode', 'transactions'])->find($id);

        if (! $order) {
            return response()->json(['message' => 'Payment order not found.'], 404);
        }

        return response()->json([
            'data' => [
                ...$this->orderSummary($order),
                'description' => $order->description,
                'upi_vpa' => $order->upi_vpa,
                'expires_at' => $order->expires_at?->toIso8601String(),
                'paid_at' => $order->paid_at?->toIso8601String(),
                'verified_at' => $order->verified_at?->toIso8601String(),
                'qr_payload' => $order->qrCode?->payload,
                'transactions' => $order->transactions->map(fn (PaymentTransaction $t) => [
                    'id' => $t->id,
                    'transaction_no' => $t->transaction_no,
                    'utr' => $t->utr,
                    'amount' => (string) $t->amount,
                    'status' => $t->status,
                    'verified_source' => $t->verified_source,
                    'receipt_no' => $t->receipt_no,
                    'verified_at' => $t->verified_at?->toIso8601String(),
                ])->all(),
                'logs' => PaymentReconciliationLog::where('payment_order_id', $order->id)
                    ->orderByDesc('id')
                    ->limit(20)
                    ->get()
                    ->map(fn (PaymentReconciliationLog $log) => [
                        'action' => $log->action,
                        'status' => $log->status,
                        'message' => $log->message,
                        'actor_type' => $log->actor_type,
                        'created_at' => $log->created_at?->toIso8601String(),
                    ])->all(),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Bank statement imports and reconciliation
    |--------------------------------------------------------------------------
    */

    public function imports(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $paginator = BankStatementImport::orderByDesc('id')
            ->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (BankStatementImport $import) => [
                'id' => $import->id,
                'import_no' => $import->import_no,
                'file_name' => $import->file_name,
                'file_size' => $import->file_size,
                'status' => $import->status,
                'total_rows' => $import->total_rows,
                'imported_rows' => $import->imported_rows,
                'matched_rows' => $import->matched_rows,
                'unmatched_rows' => $import->unmatched_rows,
                'duplicate_rows' => $import->duplicate_rows,
                'error_message' => $import->error_message,
                'processed_at' => $import->processed_at?->toIso8601String(),
                'created_at' => $import->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function importStatement(StoreBankStatementImportRequest $request): JsonResponse
    {
        $this->authorize($request, 'upi.import');

        $file = $request->file('statement');

        $path = $file->store('bank-statements', 'private');

        $import = BankStatementImport::create([
            'import_no' => 'SSIMP'.now()->format('Ymd').strtoupper(substr(md5(uniqid('', true)), 0, 6)),
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'file_size' => $file->getSize(),
            'file_hash' => hash_file('sha256', $request->file('statement')->getRealPath()),
            'status' => 'pending',
            'uploaded_by' => $request->user()?->id,
        ]);

        $this->audit($request, 'upi.statement.import', $import->id, null, [
            'import_no' => $import->import_no,
            'file_name' => $import->file_name,
        ]);

        if ($request->boolean('process_now', true)) {
            try {
                $result = $this->reconciliation->importStatement($import);

                return response()->json([
                    'message' => 'Statement imported and reconciled.',
                    'data' => [
                        'import' => $import->refresh(),
                        'result' => $result,
                    ],
                ], 201);
            } catch (\Throwable $e) {
                $import->forceFill([
                    'status' => 'failed',
                    'error_message' => $e->getMessage(),
                    'processed_at' => now(),
                ])->save();

                return response()->json(['message' => $e->getMessage()], 422);
            }
        }

        ProcessBankStatementImport::dispatch($import->id)->onQueue('payments');

        return response()->json([
            'message' => 'Statement uploaded and queued for processing.',
            'data' => $import,
        ], 201);
    }

    public function transactions(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $query = BankStatementTransaction::query();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($utr = $request->query('utr')) {
            $query->where('utr', 'like', '%'.$utr.'%');
        }

        if ($amount = $request->query('amount')) {
            $query->where('amount', $amount);
        }

        if ($from = $request->query('date_from')) {
            $query->whereDate('transaction_date', '>=', $from);
        }

        if ($to = $request->query('date_to')) {
            $query->whereDate('transaction_date', '<=', $to);
        }

        $paginator = $query->orderByDesc('id')->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (BankStatementTransaction $t) => [
                'id' => $t->id,
                'utr' => $t->utr,
                'transaction_date' => $t->transaction_date?->format('Y-m-d'),
                'amount' => (string) $t->amount,
                'direction' => $t->direction,
                'description' => $t->description,
                'reference_no' => $t->reference_no,
                'payer_name' => $t->payer_name,
                'bank_name' => $t->bank_name,
                'status' => $t->status,
                'match_method' => $t->match_method,
                'failure_reason' => $t->failure_reason,
                'matched_at' => $t->matched_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function reconcile(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.reconcile');

        $result = $this->reconciliation->reconcile($request->integer('limit') ?: null);

        $this->audit($request, 'upi.reconcile.run', null, null, $result);

        return response()->json([
            'message' => 'Reconciliation completed.',
            'data' => $result,
        ]);
    }

    public function logs(Request $request): JsonResponse
    {
        $this->authorize($request, 'upi.view');

        $query = PaymentReconciliationLog::query();

        if ($orderId = $request->query('payment_order_id')) {
            $query->where('payment_order_id', $orderId);
        }

        if ($action = $request->query('action')) {
            $query->where('action', $action);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $paginator = $query->orderByDesc('id')->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (PaymentReconciliationLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'status' => $log->status,
                'message' => $log->message,
                'payment_order_id' => $log->payment_order_id,
                'actor_type' => $log->actor_type,
                'created_at' => $log->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function refund(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'upi.refund');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $order = PaymentOrder::find($id);

        if (! $order) {
            return response()->json(['message' => 'Payment order not found.'], 404);
        }

        if ($order->status !== PaymentOrder::STATUS_PAID) {
            return response()->json(['message' => 'Only a paid order can be refunded.'], 422);
        }

        $transaction = PaymentTransaction::where('payment_order_id', $order->id)
            ->where('status', 'captured')
            ->first();

        if (! $transaction) {
            return response()->json(['message' => 'No captured transaction found for this order.'], 422);
        }

        $walletTransaction = WalletTransaction::where('transaction_no', 'SS-UPI-'.$order->order_no)->first();

        if (! $walletTransaction) {
            return response()->json(['message' => 'No wallet credit found for this order.'], 422);
        }

        try {
            $this->walletService->reverseCredit(
                $walletTransaction,
                (string) $walletTransaction->amount,
                'UPI refund for '.$order->order_no.' — '.$data['reason'],
                $request->user()?->id,
                'SS-UPIR-'.$order->order_no,
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        DB::transaction(function () use ($order, $data, $request, $transaction) {
            $order->forceFill(['status' => PaymentOrder::STATUS_REFUNDED])->save();

            $transaction->forceFill([
                'status' => 'refunded',
                'reconciliation_status' => 'refunded',
            ])->save();

            PaymentReconciliationLog::create([
                'payment_order_id' => $order->id,
                'payment_transaction_id' => $transaction->id,
                'action' => 'refund',
                'status' => 'success',
                'message' => 'Order '.$order->order_no.' refunded: '.$data['reason'],
                'actor_type' => 'admin',
                'actor_id' => $request->user()?->id,
            ]);
        });

        $this->audit($request, 'upi.refund', $order->id, null, [
            'order_no' => $order->order_no,
            'reason' => $data['reason'],
        ]);

        return response()->json(['message' => 'The payment has been refunded.']);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /**
     * @return array<string, mixed>
     */
    private function orderSummary(PaymentOrder $order): array
    {
        return [
            'id' => $order->id,
            'order_no' => $order->order_no,
            'reference_no' => $order->upi_reference_no ?: $order->order_no,
            'purpose' => $order->purpose,
            'amount' => (string) $order->amount,
            'currency' => $order->currency,
            'status' => $order->status,
            'customer_name' => $order->customer_name,
            'customer_mobile' => $order->customer_mobile ? $this->maskMobile($order->customer_mobile) : null,
            'partner_id' => $order->partner_id,
            'utr' => $order->utr,
            'receipt_no' => $order->receipt_no,
            'created_at' => $order->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function reconciliationStatus(): array
    {
        $rows = BankStatementTransaction::select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status')
            ->all();

        return [
            'matched' => (int) ($rows['matched'] ?? 0),
            'unmatched' => (int) ($rows['unmatched'] ?? 0),
            'duplicate' => (int) ($rows['duplicate'] ?? 0),
            'ignored' => (int) ($rows['ignored'] ?? 0),
            'last_import_at' => BankStatementImport::where('status', 'completed')->max('processed_at'),
        ];
    }

    private function maskMobile(string $mobile): string
    {
        $digits = preg_replace('/\D/', '', $mobile);

        if (strlen((string) $digits) <= 4) {
            return str_repeat('*', strlen((string) $digits));
        }

        return str_repeat('*', strlen((string) $digits) - 4).substr((string) $digits, -4);
    }

    private function audit(Request $request, string $action, ?int $subjectId, ?array $old, ?array $new): void
    {
        PaymentAuditLog::create([
            'user_id' => $request->user()?->id,
            'action' => $action,
            'subject_type' => 'payment_order',
            'subject_id' => $subjectId,
            'description' => $action,
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 255),
        ]);
    }
}
