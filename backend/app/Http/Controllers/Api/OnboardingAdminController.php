<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\CentreCategory;
use App\Models\CentreRegistration;
use App\Models\CentreRegistrationDocument;
use App\Models\CentreRegistrationRefund;
use App\Models\FieldAgent;
use App\Models\FieldAgentIncentive;
use App\Models\FieldAgentIncentiveConfig;
use App\Models\FieldAgentPayout;
use App\Models\PaymentOrder;
use App\Models\PaymentTransaction;
use App\Models\WalletTransaction;
use App\Services\CentreOnboardingService;
use App\Services\PartnerWalletCreditService;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Super Admin / finance control panel for field agent and partner onboarding.
 *
 * Covers centre application review, payment tracking, wallet credit
 * monitoring, refunds and the separately configured field agent incentives.
 */
class OnboardingAdminController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        protected CentreOnboardingService $onboarding,
        protected PartnerWalletCreditService $walletCredit,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Centre applications
    |--------------------------------------------------------------------------
    */

    public function registrations(Request $request): JsonResponse
    {
        // The back office listing requires the review permission, which the
        // field agent role never holds. A field agent only sees their own
        // registrations through the field agent panel endpoints.
        $this->authorizePermission($request, 'centres.review');

        $query = CentreRegistration::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('registration_id', 'like', '%'.$search.'%')
                    ->orWhere('partner_code', 'like', '%'.$search.'%')
                    ->orWhere('centre_name', 'like', '%'.$search.'%')
                    ->orWhere('owner_name', 'like', '%'.$search.'%')
                    ->orWhere('owner_mobile', 'like', '%'.$search.'%');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('payment_status')) {
            $query->where('payment_status', $request->input('payment_status'));
        }

        if ($request->filled('wallet_credit_status')) {
            $query->where('wallet_credit_status', $request->input('wallet_credit_status'));
        }

        if ($request->filled('field_agent_id')) {
            $query->where('field_agent_id', $request->input('field_agent_id'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        if ($request->filled('centre_category_id')) {
            $query->where('centre_category_id', $request->input('centre_category_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (CentreRegistration $r) => $this->present($r))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    public function showRegistration(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.review');

        $registration = CentreRegistration::findOrFail($id);

        return $this->ok([
            'registration' => $this->present($registration, true),
            'documents' => CentreRegistrationDocument::where('centre_registration_id', $registration->id)->get(),
            'payment_order' => $registration->paymentOrder,
            'payment_transaction' => $registration->paymentTransaction,
            'wallet_transaction' => $registration->walletTransaction,
            'refunds' => CentreRegistrationRefund::where('centre_registration_id', $registration->id)->orderByDesc('id')->get(),
            'incentives' => FieldAgentIncentive::where('centre_registration_id', $registration->id)->get(),
            'field_agent' => $registration->fieldAgent ? $this->presentAgent($registration->fieldAgent) : null,
            'partner' => $registration->partner,
        ]);
    }

    /**
     * Approve an application: generate the Partner ID and credit the
     * application fee to the partner Main Wallet.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.approve');

        $registration = CentreRegistration::findOrFail($id);

        try {
            $registration = $this->onboarding->approve($registration, (int) $request->user()->id);
        } catch (\Throwable $e) {
            return $this->fail($e->getMessage(), 422);
        }

        $this->audit($request, 'centre_registration.approve', CentreRegistration::class, $registration->id, 'Application '.$registration->registration_id.' approved', [], $registration->toArray());

        return $this->ok([
            'registration' => $this->present($registration, true),
            'message' => 'Approved. The application fee has been credited to the partner Main Wallet.',
            'partner_login' => $this->onboarding->temporaryPassword()
                ? [
                    'email' => $registration->partner?->email,
                    'temporary_password' => $this->onboarding->temporaryPassword(),
                ]
                : null,
        ]);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.reject');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        $registration = CentreRegistration::findOrFail($id);

        $registration = $this->onboarding->reject($registration, $data['reason'], (int) $request->user()->id);

        $this->audit($request, 'centre_registration.reject', CentreRegistration::class, $registration->id, 'Application '.$registration->registration_id.' rejected', [], []);

        return $this->ok([
            'registration' => $this->present($registration),
            'message' => 'The application has been rejected. No wallet credit was made.',
        ]);
    }

    public function requestDocuments(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.review');

        $data = $request->validate([
            'note' => ['required', 'string', 'max:2000'],
        ]);

        $registration = CentreRegistration::findOrFail($id);

        $registration = $this->onboarding->requestAdditionalInfo($registration, $data['note']);

        $this->audit($request, 'centre_registration.request_documents', CentreRegistration::class, $registration->id, 'Additional documents requested for '.$registration->registration_id, [], []);

        return $this->ok($this->present($registration));
    }

    /**
     * Reassign a centre registration to another field agent.
     */
    public function assign(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.assign');

        $data = $request->validate([
            'field_agent_id' => ['required', 'integer', 'exists:field_agents,id'],
        ]);

        $registration = CentreRegistration::findOrFail($id);

        $agent = FieldAgent::findOrFail($data['field_agent_id']);

        $registration->forceFill(['field_agent_id' => $agent->id])->save();

        if ($registration->partner) {
            $registration->partner->forceFill(['field_agent_id' => $agent->id])->save();
        }

        $this->audit($request, 'centre_registration.assign', CentreRegistration::class, $registration->id, 'Assigned to agent '.$agent->agent_code, [], []);

        return $this->ok($this->present($registration));
    }

    public function updateNotes(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.review');

        $data = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $registration = CentreRegistration::findOrFail($id);

        $registration->forceFill(['admin_notes' => $data['admin_notes'] ?? null])->save();

        return $this->ok($this->present($registration));
    }

    /**
     * Download a private document uploaded with a centre application.
     */
    public function downloadDocument(Request $request, int $id, int $documentId): JsonResponse
    {
        $this->authorizePermission($request, 'centres.review');

        $document = CentreRegistrationDocument::where('centre_registration_id', $id)
            ->where('id', $documentId)
            ->firstOrFail();

        if (! Storage::disk('private')->exists($document->file_path)) {
            return $this->fail('The document file is missing from storage.', 404);
        }

        DB::table('file_access_logs')->insert([
            'user_id' => $request->user()?->id,
            'file_path' => $document->file_path,
            'action' => 'download',
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->audit($request, 'centre_registration.document.download', CentreRegistrationDocument::class, $document->id, 'Document downloaded', [], []);

        $response = Storage::disk('private')->download($document->file_path, $document->original_name ?? basename($document->file_path));

        return response()->streamDownload(function () use ($response) {
            fpassthru($response->stream());
        }, $document->original_name ?? basename($document->file_path), [
            'Content-Type' => $document->mime_type ?: 'application/octet-stream',
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Centre categories
    |--------------------------------------------------------------------------
    */

    public function categories(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'centres.view');

        return $this->ok(CentreCategory::orderBy('sort_order')->orderBy('name')->get());
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'centres.create');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:centre_categories,name'],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $category = CentreCategory::create([
            'name' => $data['name'],
            'slug' => \App\Support\CodeGenerator::uniqueSlug('centre_categories', 'slug', $data['name']),
            'description' => $data['description'] ?? null,
            'icon' => $data['icon'] ?? null,
            'is_active' => $data['is_active'] ?? true,
            'sort_order' => $data['sort_order'] ?? 0,
            'created_by' => $request->user()?->id,
        ]);

        $this->audit($request, 'centre_category.create', CentreCategory::class, $category->id, 'Centre category created', [], $category->toArray());

        return $this->ok($category, 201);
    }

    public function updateCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.create');

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', 'max:60'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $category = CentreCategory::findOrFail($id);

        if (array_key_exists('name', $data) && $data['name'] !== $category->name) {
            $data['slug'] = \App\Support\CodeGenerator::uniqueSlug('centre_categories', 'slug', $data['name'], $id);
        }

        $category->update($data);

        return $this->ok($category->fresh());
    }

    public function destroyCategory(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.create');

        $category = CentreCategory::findOrFail($id);

        if (CentreRegistration::where('centre_category_id', $category->id)->exists()) {
            return $this->fail('This category is in use by existing applications and can only be deactivated.', 422);
        }

        $category->delete();

        return $this->ok(['message' => 'Category removed.']);
    }

    /*
    |--------------------------------------------------------------------------
    | Onboarding payments
    |--------------------------------------------------------------------------
    */

    /**
     * Payment dashboard metrics for the onboarding module.
     */
    public function paymentMetrics(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'onboarding_payments.view');

        $registrations = CentreRegistration::query();

        if ($request->filled('date_from')) {
            $registrations->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $registrations->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $totalApplications = (clone $registrations)->count();
        $paymentPending = (clone $registrations)->where('payment_status', CentreRegistration::PAYMENT_PENDING)->count();
        $paymentFailed = (clone $registrations)->where('payment_status', CentreRegistration::PAYMENT_FAILED)->count();
        $underReview = (clone $registrations)->where('status', CentreRegistration::STATUS_UNDER_REVIEW)->count();
        $approved = (clone $registrations)->where('status', CentreRegistration::STATUS_APPROVED)->count();
        $rejected = (clone $registrations)->where('status', CentreRegistration::STATUS_REJECTED)->count();

        // Gross amount actually captured at the gateway. A captured payment
        // stays "received" even when it is later refunded, so refunds are
        // reported on their own line and never silently reduce the total.
        $paymentsReceived = PaymentTransaction::whereIn('centre_registration_id', (clone $registrations)->select('centre_registrations.id'))
            ->where('status', 'captured')
            ->sum('amount');

        $refunds = CentreRegistrationRefund::query();

        $refunded = (clone $refunds)->where('status', 'refunded')->sum('amount');

        $walletCredits = WalletTransaction::where('type', PartnerWalletCreditService::TRANSACTION_TYPE)->sum('amount');

        return $this->ok([
            'metrics' => [
                'total_applications' => $totalApplications,
                'total_payments_received' => Money::format($paymentsReceived),
                'total_refunded' => Money::format($refunded),
                'net_payments_retained' => Money::format(Money::sum([$paymentsReceived, '-'.$refunded])),
                'payment_pending' => $paymentPending,
                'payment_failed' => $paymentFailed,
                'applications_under_review' => $underReview,
                'approved_applications' => $approved,
                'rejected_applications' => $rejected,
                'total_partner_wallet_credits' => Money::format($walletCredits),
                'pending_refunds' => (clone $refunds)->whereIn('status', ['pending', 'processing'])->count(),
                'completed_refunds' => (clone $refunds)->where('status', 'refunded')->count(),
                'pending_refund_amount' => Money::format((clone $refunds)->whereIn('status', ['pending', 'processing'])->sum('amount')),
            ],
        ]);
    }

    /**
     * Payment records for the onboarding module.
     */
    public function payments(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'onboarding_payments.view');

        $query = PaymentOrder::query()->whereNotNull('centre_registration_id');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('order_no', 'like', '%'.$search.'%')
                    ->orWhere('gateway_order_id', 'like', '%'.$search.'%');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('centre_registration_id')) {
            $query->where('centre_registration_id', $request->input('centre_registration_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(function (PaymentOrder $order) {
            $registration = $order->centre_registration_id ? CentreRegistration::find($order->centre_registration_id) : null;

            return [
                'id' => $order->id,
                'order_no' => $order->order_no,
                'gateway_order_id' => $order->gateway_order_id,
                'gateway' => $order->gateway,
                'amount' => Money::normalise($order->amount),
                'currency' => $order->currency,
                'status' => $order->status,
                'application_id' => $registration?->registration_id,
                'centre_name' => $registration?->centre_name,
                'applicant_name' => $registration?->owner_name,
                'payment_reference' => $registration?->payment_reference,
                'payment_status' => $registration?->payment_status,
                'paid_at' => $order->paid_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
            ];
        })->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Verified gateway transactions for onboarding payments.
     */
    public function paymentTransactions(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'onboarding_payments.view');

        $query = PaymentTransaction::query()->whereNotNull('centre_registration_id');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($t) => [
                'id' => $t->id,
                'gateway_payment_id' => $t->gateway_payment_id,
                'payment_order_id' => $t->payment_order_id,
                'centre_registration_id' => $t->centre_registration_id,
                'amount' => Money::normalise($t->amount),
                'payment_method' => $t->payment_method,
                'status' => $t->status,
                'verified_source' => $t->verified_source,
                'verified_at' => $t->verified_at?->toIso8601String(),
                'is_idempotent_processed' => $t->is_idempotent_processed,
                'created_at' => $t->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Wallet credit monitoring
    |--------------------------------------------------------------------------
    */

    public function walletCredits(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'wallet_credit.view');

        $query = CentreRegistration::query()->whereIn('status', [
            CentreRegistration::STATUS_APPROVED,
            CentreRegistration::STATUS_REJECTED,
        ]);

        if ($request->filled('wallet_credit_status')) {
            $query->where('wallet_credit_status', $request->input('wallet_credit_status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('registration_id', 'like', '%'.$search.'%')
                    ->orWhere('partner_code', 'like', '%'.$search.'%')
                    ->orWhere('centre_name', 'like', '%'.$search.'%');
            });
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(function (CentreRegistration $registration) {
            $transaction = $registration->walletTransaction;

            return [
                'application_id' => $registration->registration_id,
                'centre_registration_id' => $registration->registration_id,
                'partner_id' => $registration->partner_code,
                'partner_name' => $registration->partner?->business_name ?? $registration->centre_name,
                'payment_amount' => Money::normalise($registration->application_fee),
                'payment_reference' => $registration->payment_reference,
                'approval_date' => $registration->approved_at?->toIso8601String(),
                'wallet_credit_amount' => $transaction ? Money::normalise($transaction->amount) : '0.00',
                'wallet_transaction_id' => $transaction?->transaction_no,
                'credit_status' => $registration->wallet_credit_status,
                'credit_error' => $registration->wallet_credit_error,
                'credited_at' => $registration->wallet_credited_at?->toIso8601String(),
            ];
        })->all();

        return response()->json([
            'data' => $items,
            'summary' => [
                'credited_count' => CentreRegistration::where('wallet_credit_status', CentreRegistration::CREDIT_CREDITED)->count(),
                'pending_count' => CentreRegistration::where('wallet_credit_status', CentreRegistration::CREDIT_PENDING)->count(),
                'failed_count' => CentreRegistration::where('wallet_credit_status', CentreRegistration::CREDIT_FAILED)->count(),
                'total_credited_amount' => Money::format(
                    WalletTransaction::where('type', PartnerWalletCreditService::TRANSACTION_TYPE)->sum('amount')
                ),
            ],
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Retry a wallet credit that did not complete.
     *
     * The retry is idempotent - the original ledger row is reused when the
     * credit already went through.
     */
    public function retryWalletCredit(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'wallet_credit.retry');

        $registration = CentreRegistration::findOrFail($id);

        if ($registration->status !== CentreRegistration::STATUS_APPROVED) {
            return $this->fail('Only approved applications can be credited.', 422);
        }

        if ($registration->wallet_credit_status === CentreRegistration::CREDIT_CREDITED) {
            return $this->fail('This application has already been credited.', 422);
        }

        try {
            $transaction = $this->walletCredit->creditApplicationFee($registration, (int) $request->user()->id);
        } catch (\Throwable $e) {
            return $this->fail($e->getMessage(), 422);
        }

        $this->audit($request, 'centre_registration.wallet_credit.retry', CentreRegistration::class, $registration->id, 'Wallet credit retried for '.$registration->registration_id, [], []);

        return $this->ok([
            'message' => 'Wallet credit completed.',
            'transaction' => [
                'transaction_no' => $transaction->transaction_no,
                'amount' => Money::normalise($transaction->amount),
                'balance_after' => Money::normalise($transaction->balance_after),
            ],
            'registration' => $this->present($registration->fresh()),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Refunds
    |--------------------------------------------------------------------------
    */

    public function refunds(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'onboarding_payments.view');

        $query = CentreRegistrationRefund::query();

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($r) => [
                ...$r->toArray(),
                'amount' => Money::normalise($r->amount),
                'registration_id' => $r->registration?->registration_id,
                'centre_name' => $r->registration?->centre_name,
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Record a refund issued through the original payment method.
     */
    public function processRefund(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'onboarding_payments.refund');

        $registration = CentreRegistration::findOrFail($id);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1', 'max:200000'],
            'method' => ['nullable', 'string', 'max:40'],
            'gateway_refund_id' => ['nullable', 'string', 'max:120'],
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $existing = CentreRegistrationRefund::where('centre_registration_id', $registration->id)
            ->where('status', 'refunded')
            ->exists();

        if ($existing) {
            return $this->fail('This application has already been refunded.', 422);
        }

        $refund = CentreRegistrationRefund::create([
            'refund_id' => 'REF-'.now()->year.'-'.strtoupper(substr(md5((string) $registration->id.'|'.uniqid('', true)), 0, 10)),
            'centre_registration_id' => $registration->id,
            'payment_order_id' => $registration->payment_order_id,
            'amount' => Money::normalise($data['amount']),
            'method' => $data['method'] ?? 'original_payment_method',
            'gateway_refund_id' => $data['gateway_refund_id'] ?? null,
            'status' => 'refunded',
            'reason' => $data['reason'],
            'requested_by' => $request->user()?->id,
            'processed_by' => $request->user()?->id,
            'requested_at' => now(),
            'processed_at' => now(),
        ]);

        $registration->forceFill([
            'payment_status' => CentreRegistration::PAYMENT_REFUNDED,
        ])->save();

        $this->audit($request, 'centre_registration.refund', CentreRegistrationRefund::class, $refund->id, 'Refund recorded for '.$registration->registration_id, [], $refund->toArray());

        return $this->ok($refund, 201);
    }

    /**
     * The applicant (or a field agent acting for them) requests a refund on
     * a rejected application.
     */
    public function requestRefund(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'centres.view');

        $registration = CentreRegistration::findOrFail($id);

        if ($registration->status !== CentreRegistration::STATUS_REJECTED) {
            return $this->fail('A refund can only be requested for a rejected application.', 422);
        }

        if ($registration->payment_status !== CentreRegistration::PAYMENT_SUCCESS) {
            return $this->fail('There is no verified payment to refund for this application.', 422);
        }

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $existing = CentreRegistrationRefund::where('centre_registration_id', $registration->id)
            ->whereIn('status', ['pending', 'processing', 'refunded'])
            ->exists();

        if ($existing) {
            return $this->fail('A refund has already been requested for this application.', 422);
        }

        $refund = CentreRegistrationRefund::create([
            'refund_id' => 'REF-'.now()->year.'-'.strtoupper(substr(md5((string) $registration->id.'|'.uniqid('', true)), 0, 10)),
            'centre_registration_id' => $registration->id,
            'payment_order_id' => $registration->payment_order_id,
            'amount' => Money::normalise($registration->application_fee),
            'method' => 'original_payment_method',
            'status' => 'pending',
            'reason' => $data['reason'],
            'requested_by' => $request->user()?->id,
            'requested_at' => now(),
        ]);

        $registration->forceFill([
            'payment_status' => CentreRegistration::PAYMENT_REFUND_PENDING,
        ])->save();

        return $this->ok($refund, 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Field agent management
    |--------------------------------------------------------------------------
    */

    public function agents(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'field_agents.view');

        $query = FieldAgent::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('agent_code', 'like', '%'.$search.'%')
                    ->orWhere('email', 'like', '%'.$search.'%')
                    ->orWhere('mobile', 'like', '%'.$search.'%');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (FieldAgent $a) => $this->presentAgent($a))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Create a field agent account with a unique Field Agent ID.
     */
    public function storeAgent(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'field_agents.create');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'email' => ['required', 'email', 'max:180', 'unique:users,email'],
            'mobile' => ['required', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'password' => ['required', 'string', 'min:8'],
            'assigned_area' => ['nullable', 'string', 'max:180'],
            'state' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
            'reporting_manager_id' => ['nullable', 'integer', 'exists:employees,id'],
            'joining_date' => ['nullable', 'date'],
        ]);

        $agent = DB::transaction(function () use ($data, $request) {
            $role = \App\Support\PermissionHelper::resolveRole('field_agent');

            $user = \App\Models\User::create([
                'uid' => 'FA-'.strtoupper(Str::random(10)),
                'name' => $data['name'],
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'password' => $data['password'],
                'status' => 'active',
                'role_id' => $role->id,
                'state' => $data['state'],
                'district' => $data['district'],
            ]);

            return FieldAgent::create([
                'user_id' => $user->id,
                'agent_code' => $this->nextAgentCode(),
                'assigned_area' => $data['assigned_area'] ?? null,
                'state' => $data['state'],
                'district' => $data['district'],
                'reporting_manager_id' => $data['reporting_manager_id'] ?? null,
                'joining_date' => $data['joining_date'] ?? now()->toDateString(),
                'kyc_status' => 'pending',
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'status' => 'active',
            ]);
        });

        $this->audit($request, 'field_agent.create', FieldAgent::class, $agent->id, 'Field agent '.$agent->agent_code.' created', [], $agent->toArray());

        return $this->ok($this->presentAgent($agent), 201);
    }

    public function updateAgent(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'field_agents.edit');

        $agent = FieldAgent::findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'email' => ['sometimes', 'nullable', 'email', 'max:180'],
            'mobile' => ['sometimes', 'nullable', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'assigned_area' => ['sometimes', 'nullable', 'string', 'max:180'],
            'state' => ['sometimes', 'string', 'max:80'],
            'district' => ['sometimes', 'string', 'max:80'],
            'reporting_manager_id' => ['sometimes', 'nullable', 'integer', 'exists:employees,id'],
            'joining_date' => ['sometimes', 'nullable', 'date'],
            'kyc_status' => ['sometimes', 'in:pending,verified,rejected'],
        ]);

        if (array_key_exists('name', $data) && $agent->user) {
            $agent->user->forceFill(['name' => $data['name']])->save();
        }

        if (array_key_exists('email', $data) && $agent->user) {
            $agent->user->forceFill(['email' => $data['email']])->save();
        }

        if (array_key_exists('mobile', $data) && $agent->user) {
            $agent->user->forceFill(['mobile' => $data['mobile']])->save();
        }

        $agent->update($data);

        $this->audit($request, 'field_agent.update', FieldAgent::class, $agent->id, 'Field agent '.$agent->agent_code.' updated', [], []);

        return $this->ok($this->presentAgent($agent->fresh()));
    }

    /**
     * Activate, suspend or deactivate a field agent.
     */
    public function updateAgentStatus(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'field_agents.suspend');

        $data = $request->validate([
            'status' => ['required', 'in:active,inactive,suspended'],
        ]);

        $agent = FieldAgent::findOrFail($id);

        $agent->forceFill(['status' => $data['status']])->save();

        if ($agent->user) {
            $agent->user->forceFill(['status' => $data['status'] === 'active' ? 'active' : 'suspended'])->save();
        }

        $this->audit($request, 'field_agent.status', FieldAgent::class, $agent->id, 'Field agent '.$agent->agent_code.' set to '.$data['status'], [], []);

        return $this->ok($this->presentAgent($agent->fresh()));
    }

    /**
     * The performance sheet of a single field agent.
     */
    public function agentPerformance(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'field_agents.view');

        $agent = FieldAgent::findOrFail($id);

        $registrations = CentreRegistration::where('field_agent_id', $agent->id);
        $approved = (clone $registrations)->where('status', CentreRegistration::STATUS_APPROVED)->count();
        $total = (clone $registrations)->count();

        return $this->ok([
            'agent' => $this->presentAgent($agent),
            'metrics' => [
                'total_centres' => $total,
                'approved_centres' => $approved,
                'approval_conversion_rate' => $total > 0 ? round(($approved / $total) * 100, 2) : 0.0,
                'visits' => \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id)->count(),
                'leads' => \App\Models\FieldAgentLead::where('field_agent_id', $agent->id)->count(),
                'incentives_earned' => Money::format(FieldAgentIncentive::where('field_agent_id', $agent->id)->sum('amount')),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Incentives
    |--------------------------------------------------------------------------
    */

    public function incentiveConfigs(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.configure');

        return $this->ok(FieldAgentIncentiveConfig::orderBy('incentive_type')->get());
    }

    public function storeIncentiveConfig(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.configure');

        $data = $request->validate([
            'incentive_type' => ['required', 'string', 'max:80'],
            'label' => ['required', 'string', 'max:160'],
            'amount' => ['required', 'numeric', 'min:0', 'max:100000'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $config = FieldAgentIncentiveConfig::create([
            'incentive_type' => $data['incentive_type'],
            'label' => $data['label'],
            'amount' => Money::normalise($data['amount']),
            'state' => $data['state'] ?? null,
            'district' => $data['district'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->audit($request, 'field_agent.incentive_config.create', FieldAgentIncentiveConfig::class, $config->id, 'Incentive configuration created', [], $config->toArray());

        return $this->ok($config, 201);
    }

    public function updateIncentiveConfig(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.configure');

        $data = $request->validate([
            'label' => ['sometimes', 'string', 'max:160'],
            'amount' => ['sometimes', 'numeric', 'min:0', 'max:100000'],
            'state' => ['sometimes', 'nullable', 'string', 'max:80'],
            'district' => ['sometimes', 'nullable', 'string', 'max:80'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('amount', $data)) {
            $data['amount'] = Money::normalise($data['amount']);
        }

        $config = FieldAgentIncentiveConfig::findOrFail($id);

        $config->update($data);

        return $this->ok($config->fresh());
    }

    public function incentives(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.view');

        $query = FieldAgentIncentive::query();

        if ($request->filled('field_agent_id')) {
            $query->where('field_agent_id', $request->input('field_agent_id'));
        }

        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        $all = FieldAgentIncentive::get(['amount', 'approval_status']);

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($i) => [
                ...$i->toArray(),
                'amount' => Money::normalise($i->amount),
                'agent_code' => $i->fieldAgent?->agent_code,
                'registration_id' => $i->registration?->registration_id,
                'partner_id' => $i->registration?->partner_code,
            ])->all(),
            'summary' => [
                'total' => Money::format(Money::sum($all->pluck('amount'))),
                'pending' => Money::format(Money::sum($all->where('approval_status', 'pending')->pluck('amount'))),
                'approved' => Money::format(Money::sum($all->whereIn('approval_status', ['approved', 'paid'])->pluck('amount'))),
                'paid' => Money::format(Money::sum($all->where('approval_status', 'paid')->pluck('amount'))),
                'rejected' => Money::format(Money::sum($all->whereIn('approval_status', ['rejected', 'reversed'])->pluck('amount'))),
            ],
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    public function approveIncentive(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.approve');

        $incentive = FieldAgentIncentive::findOrFail($id);

        if ($incentive->approval_status !== 'pending') {
            return $this->fail('This incentive has already been processed.', 422);
        }

        $incentive->forceFill([
            'approval_status' => 'approved',
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
        ])->save();

        $this->audit($request, 'field_agent.incentive.approve', FieldAgentIncentive::class, $incentive->id, 'Incentive '.$incentive->incentive_id.' approved', [], []);

        return $this->ok($incentive->fresh());
    }

    public function rejectIncentive(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.approve');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $incentive = FieldAgentIncentive::findOrFail($id);

        if ($incentive->approval_status !== 'pending') {
            return $this->fail('This incentive has already been processed.', 422);
        }

        $incentive->forceFill([
            'approval_status' => 'rejected',
            'reason' => $data['reason'],
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
        ])->save();

        return $this->ok($incentive->fresh());
    }

    /*
    |--------------------------------------------------------------------------
    | Payouts
    |--------------------------------------------------------------------------
    */

    public function payouts(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.pay');

        $query = FieldAgentPayout::query();

        if ($request->filled('field_agent_id')) {
            $query->where('field_agent_id', $request->input('field_agent_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($p) => [
                ...$p->toArray(),
                'amount' => Money::normalise($p->amount),
                'agent_code' => $p->fieldAgent?->agent_code,
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Pay the approved incentives of a field agent and record the payout.
     */
    public function storePayout(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'incentives.pay');

        $data = $request->validate([
            'field_agent_id' => ['required', 'integer', 'exists:field_agents,id'],
            'amount' => ['required', 'numeric', 'min:1'],
            'payment_mode' => ['nullable', 'string', 'max:40'],
            'transaction_reference' => ['nullable', 'string', 'max:120'],
            'payment_date' => ['nullable', 'date'],
        ]);

        $agent = FieldAgent::findOrFail($data['field_agent_id']);

        $payout = DB::transaction(function () use ($data, $agent) {
            $payout = FieldAgentPayout::create([
                'payout_id' => 'PO-'.now()->year.'-'.strtoupper(substr(md5((string) $agent->id.'|'.uniqid('', true)), 0, 10)),
                'field_agent_id' => $agent->id,
                'amount' => Money::normalise($data['amount']),
                'payment_mode' => $data['payment_mode'] ?? 'bank_transfer',
                'transaction_reference' => $data['transaction_reference'] ?? null,
                'status' => 'paid',
                'payment_date' => $data['payment_date'] ?? now()->toDateString(),
                'approved_by' => $request->user()?->id ?? null,
                'approved_at' => now(),
            ]);

            FieldAgentIncentive::where('field_agent_id', $agent->id)
                ->where('approval_status', 'approved')
                ->update([
                    'approval_status' => 'paid',
                    'payment_date' => $payout->payment_date,
                    'payout_id' => $payout->id,
                ]);

            return $payout;
        });

        $this->audit($request, 'field_agent.payout.create', FieldAgentPayout::class, $payout->id, 'Payout '.$payout->payout_id.' recorded', [], $payout->toArray());

        return $this->ok($payout, 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    protected function nextAgentCode(): string
    {
        $year = (int) date('Y');
        $base = sprintf('SS-AGT-%d-', $year);

        $max = 0;

        foreach (FieldAgent::where('agent_code', 'like', $base.'%')->pluck('agent_code') as $code) {
            $suffix = (int) substr((string) $code, strlen($base));

            if ($suffix > $max) {
                $max = $suffix;
            }
        }

        return $base.str_pad((string) ($max + 1), 5, '0', STR_PAD_LEFT);
    }

    /**
     * @return array<string, mixed>
     */
    protected function present(CentreRegistration $registration, bool $detailed = false): array
    {
        $data = [
            'id' => $registration->id,
            'registration_id' => $registration->registration_id,
            'centre_name' => $registration->centre_name,
            'owner_name' => $registration->owner_name,
            'owner_mobile' => $registration->owner_mobile,
            'state' => $registration->state,
            'district' => $registration->district,
            'status' => $registration->status,
            'payment_status' => $registration->payment_status,
            'application_fee' => Money::normalise($registration->application_fee),
            'partner_code' => $registration->partner_code,
            'wallet_credit_status' => $registration->wallet_credit_status,
            'wallet_credited_at' => $registration->wallet_credited_at?->toIso8601String(),
            'kyc_status' => $registration->kyc_status,
            'payment_reference' => $registration->payment_reference,
            'rejection_reason' => $registration->rejection_reason,
            'field_agent_id' => $registration->field_agent_id,
            'field_agent_code' => $registration->fieldAgent?->agent_code,
            'approved_at' => $registration->approved_at?->toIso8601String(),
            'rejected_at' => $registration->rejected_at?->toIso8601String(),
            'created_at' => $registration->created_at?->toIso8601String(),
        ];

        if ($detailed) {
            $data['alternate_mobile'] = $registration->alternate_mobile;
            $data['email'] = $registration->email;
            $data['owner_dob'] = $registration->owner_dob?->toDateString();
            $data['gender'] = $registration->gender;
            $data['subdivision'] = $registration->subdivision;
            $data['village_town'] = $registration->village_town;
            $data['address'] = $registration->address;
            $data['pincode'] = $registration->pincode;
            $data['centre_category'] = $registration->category?->name;
            $data['business_type'] = $registration->business_type;
            $data['services_offered'] = $registration->services_offered;
            $data['pan_number'] = \App\Support\Masking::pan($registration->pan_number);
            $data['aadhaar_last4'] = $registration->aadhaar_last4;
            $data['bank_name'] = $registration->bank_name;
            $data['bank_account_name'] = $registration->bank_account_name;
            $data['bank_ifsc'] = $registration->bank_ifsc;
            $data['latitude'] = $registration->latitude;
            $data['longitude'] = $registration->longitude;
            $data['location_consent_given'] = $registration->location_consent_given;
            $data['additional_info_requested'] = $registration->additional_info_requested;
            $data['admin_notes'] = $registration->admin_notes;
            $data['payment_verified_at'] = $registration->payment_verified_at?->toIso8601String();
            $data['submitted_at'] = $registration->submitted_at?->toIso8601String();
            $data['wallet_credit_error'] = $registration->wallet_credit_error;
            $data['wallet_transaction'] = $registration->walletTransaction?->only([
                'id', 'transaction_no', 'amount', 'balance_after', 'type', 'description', 'created_at',
            ]);
            $data['payment_order'] = $registration->paymentOrder?->only([
                'id', 'order_no', 'amount', 'status', 'gateway', 'gateway_order_id', 'created_at',
            ]);
            $data['partner'] = $registration->partner?->only([
                'id', 'partner_code', 'business_name', 'owner_name', 'mobile', 'email', 'status',
            ]);
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentAgent(FieldAgent $agent): array
    {
        return [
            'id' => $agent->id,
            'agent_code' => $agent->agent_code,
            'name' => $agent->user?->name,
            'email' => $agent->email ?? $agent->user?->email,
            'mobile' => $agent->mobile ?? $agent->user?->mobile,
            'assigned_area' => $agent->assigned_area,
            'state' => $agent->state,
            'district' => $agent->district,
            'reporting_manager_id' => $agent->reporting_manager_id,
            'joining_date' => $agent->joining_date?->toDateString(),
            'kyc_status' => $agent->kyc_status,
            'status' => $agent->status,
            'incentive_earned' => Money::normalise($agent->incentive_earned),
            'created_at' => $agent->created_at?->toIso8601String(),
        ];
    }
}
