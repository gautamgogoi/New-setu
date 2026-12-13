<?php

namespace App\Http\Controllers\Api;

use App\Models\CommissionApproval;
use App\Models\CommissionConfiguration;
use App\Models\CommissionPayout;
use App\Models\CommissionTransaction;
use App\Models\PayoutItem;
use App\Models\Wallet;
use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Services\CommissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CommissionController
{
    use InteractsWithApi;

    public function __construct(private readonly CommissionService $commissionService) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = CommissionTransaction::with(['application', 'loanDisbursement'])->orderByDesc('id');

        if (! $user->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            $owner = $this->resolveOwner($user->id);

            if (! $owner) {
                return response()->json(['data' => [], 'meta' => $this->meta(1, 1, 0, 25)]);
            }

            $query->where('beneficiary_type', $owner['type'])->where('beneficiary_id', $owner['id']);
        } elseif ($request->query('beneficiary_type')) {
            $query->where('beneficiary_type', $request->query('beneficiary_type'));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $paginator = $query->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (CommissionTransaction $c) => [
                'id' => $c->id,
                'commission_no' => $c->commission_no,
                'application_id' => $c->application_id,
                'application_code' => $c->application?->application_code,
                'beneficiary_type' => $c->beneficiary_type,
                'beneficiary_id' => $c->beneficiary_id,
                'base_amount' => $c->base_amount,
                'rate' => $c->rate,
                'amount' => $c->amount,
                'basis' => $c->basis,
                'status' => $c->status,
                'created_at' => $c->created_at?->toIso8601String(),
                'credited_at' => $c->credited_at?->toIso8601String(),
            ])->all(),
            'meta' => $this->meta(
                $paginator->currentPage(),
                $paginator->lastPage(),
                $paginator->total(),
                $paginator->perPage(),
            ),
        ]);
    }

    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = CommissionTransaction::query();

        if (! $user->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            $owner = $this->resolveOwner($user->id);

            if ($owner) {
                $query->where('beneficiary_type', $owner['type'])->where('beneficiary_id', $owner['id']);
            }
        }

        return response()->json([
            'generated' => (string) (clone $query)->sum('amount'),
            'pending' => (string) (clone $query)->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount'),
            'approved' => (string) (clone $query)->where('status', 'APPROVED')->sum('amount'),
            'credited' => (string) (clone $query)->where('status', 'CREDITED')->sum('amount'),
            'paid_out' => (string) CommissionPayout::where('status', 'paid')->sum('amount'),
            'reversed' => (string) (clone $query)->where('status', 'REVERSED')->sum('amount'),
        ]);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.approve', ['super_admin', 'admin_staff', 'finance_manager']);

        $data = $request->validate([
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        $commission = CommissionTransaction::find($id);

        if (! $commission) {
            return response()->json(['message' => 'Commission not found.'], 404);
        }

        if (! in_array($commission->status, ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'], true)) {
            return response()->json(['message' => 'This commission is not awaiting approval.'], 422);
        }

        DB::transaction(function () use ($commission, $data, $request) {
            $commission->forceFill(['status' => 'APPROVED'])->save();

            CommissionApproval::create([
                'commission_transaction_id' => $commission->id,
                'action' => 'approved',
                'approved_by' => $request->user()->id,
                'remarks' => $data['remarks'] ?? null,
            ]);

            $this->commissionService->credit($commission);
        });

        return response()->json(['message' => 'Commission approved and credited to the commission wallet.']);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.approve', ['super_admin', 'admin_staff', 'finance_manager']);

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $commission = CommissionTransaction::find($id);

        if (! $commission) {
            return response()->json(['message' => 'Commission not found.'], 404);
        }

        if (in_array($commission->status, ['CREDITED', 'REVERSED'], true)) {
            return response()->json(['message' => 'A credited commission cannot be rejected. Use a reversal instead.'], 422);
        }

        DB::transaction(function () use ($commission, $data, $request) {
            $commission->forceFill(['status' => 'REJECTED'])->save();

            CommissionApproval::create([
                'commission_transaction_id' => $commission->id,
                'action' => 'rejected',
                'approved_by' => $request->user()->id,
                'remarks' => $data['reason'],
            ]);
        });

        return response()->json(['message' => 'Commission rejected.']);
    }

    public function reverse(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.reverse', ['super_admin', 'admin_staff', 'finance_manager']);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $commission = CommissionTransaction::find($id);

        if (! $commission) {
            return response()->json(['message' => 'Commission not found.'], 404);
        }

        if (bccomp((string) $data['amount'], (string) $commission->amount, 2) > 0) {
            return response()->json(['message' => 'The reversal amount cannot exceed the commission amount.'], 422);
        }

        $this->commissionService->reverse($commission, number_format((float) $data['amount'], 2, '.', ''), $data['reason']);

        return response()->json(['message' => 'Commission reversed. A new ledger entry has been created.']);
    }

    public function configurations(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'commission.configure', ['super_admin', 'admin_staff']);

        $configs = CommissionConfiguration::with('beneficiaries')->orderByDesc('id')->get();

        return response()->json([
            'data' => $configs->map(fn (CommissionConfiguration $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'service_id' => $c->service_id,
                'product_id' => $c->product_id,
                'basis' => $c->basis,
                'amount' => $c->amount,
                'rate' => $c->rate,
                'cap_amount' => $c->cap_amount,
                'requires_approval' => $c->requires_approval,
                'effective_from' => $c->effective_from?->format('Y-m-d'),
                'effective_to' => $c->effective_to?->format('Y-m-d'),
                'is_active' => $c->is_active,
                'beneficiaries' => $c->beneficiaries->map(fn ($b) => [
                    'id' => $b->id,
                    'beneficiary_type' => $b->beneficiary_type,
                    'share_percent' => $b->share_percent,
                    'tier' => $b->tier,
                ])->all(),
            ])->all(),
        ]);
    }

    public function storeConfiguration(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'commission.configure', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'basis' => ['required', 'in:fixed,percentage,loan_disbursement'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'cap_amount' => ['nullable', 'numeric', 'min:0'],
            'requires_approval' => ['nullable', 'boolean'],
            'effective_from' => ['nullable', 'date'],
            'effective_to' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
            'beneficiaries' => ['nullable', 'array'],
            'beneficiaries.*.beneficiary_type' => ['required', 'in:partner,field_agent,distributor,master_distributor'],
            'beneficiaries.*.share_percent' => ['required', 'numeric', 'min:0', 'max:100'],
            'beneficiaries.*.tier' => ['nullable', 'integer', 'min:1'],
        ]);

        $config = DB::transaction(function () use ($data) {
            $config = CommissionConfiguration::create([
                'name' => $data['name'],
                'service_id' => $data['service_id'] ?? null,
                'product_id' => $data['product_id'] ?? null,
                'basis' => $data['basis'],
                'amount' => $data['amount'] ?? 0,
                'rate' => $data['rate'] ?? 0,
                'cap_amount' => $data['cap_amount'] ?? null,
                'requires_approval' => $data['requires_approval'] ?? true,
                'effective_from' => $data['effective_from'] ?? null,
                'effective_to' => $data['effective_to'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            foreach ($data['beneficiaries'] ?? [] as $beneficiary) {
                $config->beneficiaries()->create([
                    'beneficiary_type' => $beneficiary['beneficiary_type'],
                    'share_percent' => $beneficiary['share_percent'],
                    'tier' => $beneficiary['tier'] ?? 1,
                ]);
            }

            return $config;
        });

        return response()->json([
            'message' => 'Commission configuration saved.',
            'configuration' => $config->load('beneficiaries'),
        ], 201);
    }

    public function updateConfiguration(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.configure', ['super_admin', 'admin_staff']);

        $config = CommissionConfiguration::find($id);

        if (! $config) {
            return response()->json(['message' => 'Configuration not found.'], 404);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'basis' => ['sometimes', 'in:fixed,percentage,loan_disbursement'],
            'amount' => ['sometimes', 'numeric', 'min:0'],
            'rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'cap_amount' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'requires_approval' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'beneficiaries' => ['sometimes', 'array'],
        ]);

        DB::transaction(function () use ($config, $data) {
            $config->fill(collect($data)->except('beneficiaries')->all())->save();

            if (isset($data['beneficiaries'])) {
                $config->beneficiaries()->delete();
                $config->beneficiaries()->createMany($data['beneficiaries']);
            }
        });

        return response()->json(['message' => 'Configuration updated.', 'configuration' => $config->load('beneficiaries')]);
    }

    public function payouts(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = CommissionPayout::orderByDesc('id');

        if (! $user->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            $owner = $this->resolveOwner($user->id);

            if ($owner) {
                $query->where('beneficiary_type', $owner['type'])->where('beneficiary_id', $owner['id']);
            }
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $paginator = $query->paginate(min($request->integer('per_page', 25), 100));

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (CommissionPayout $p) => [
                'id' => $p->id,
                'payout_no' => $p->payout_no,
                'beneficiary_type' => $p->beneficiary_type,
                'beneficiary_id' => $p->beneficiary_id,
                'amount' => $p->amount,
                'status' => $p->status,
                'bank_name' => $p->bank_name,
                'bank_account_number' => $p->bank_account_number,
                'payment_reference' => $p->payment_reference,
                'created_at' => $p->created_at?->toIso8601String(),
            ])->all(),
            'meta' => $this->meta(
                $paginator->currentPage(),
                $paginator->lastPage(),
                $paginator->total(),
                $paginator->perPage(),
            ),
        ]);
    }

    public function approvePayout(Request $request, int $id): JsonResponse
    {
        // A payout is a financial record. Only the back office may mark one
        // as paid, and a partner can never approve their own.
        $this->authorize($request, 'payouts.approve');

        if (! $request->user()->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            abort(403, 'Only authorised staff can approve a commission payout.');
        }

        $data = $request->validate([
            'payment_reference' => ['nullable', 'string', 'max:120'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        $payout = CommissionPayout::find($id);

        if (! $payout) {
            return response()->json(['message' => 'Payout not found.'], 404);
        }

        if ($payout->status !== 'requested') {
            return response()->json(['message' => 'This payout is not awaiting approval.'], 422);
        }

        DB::transaction(function () use ($payout, $data, $request) {
            $payout->forceFill([
                'status' => 'paid',
                'payment_reference' => $data['payment_reference'] ?? null,
                'remarks' => $data['remarks'] ?? null,
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
                'paid_at' => now(),
            ])->save();

            $wallet = Wallet::where('id', $payout->wallet_id)->lockForUpdate()->first();

            if ($wallet) {
                $wallet->decrement('balance', $payout->amount);
                $wallet->increment('total_paid', $payout->amount);
                $wallet->save();

                \App\Models\WalletTransaction::create([
                    'wallet_id' => $wallet->id,
                    'transaction_no' => 'SS-POUT-'.$payout->payout_no,
                    'direction' => 'debit',
                    'type' => 'payout',
                    'amount' => $payout->amount,
                    'balance_after' => $wallet->balance,
                    'reference_type' => 'commission_payout',
                    'reference_id' => $payout->id,
                    'description' => 'Commission payout '.$payout->payout_no,
                    'status' => 'completed',
                    'created_by' => $request->user()->id,
                ]);
            }
        });

        return response()->json(['message' => 'Payout approved and marked as paid.']);
    }

    public function rejectPayout(Request $request, int $id): JsonResponse
    {
        // A payout is a financial record. Only the back office may reject one.
        $this->authorize($request, 'payouts.approve');

        if (! $request->user()->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            abort(403, 'Only authorised staff can reject a commission payout.');
        }

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $payout = CommissionPayout::find($id);

        if (! $payout) {
            return response()->json(['message' => 'Payout not found.'], 404);
        }

        $payout->forceFill(['status' => 'rejected', 'remarks' => $data['reason']])->save();

        return response()->json(['message' => 'Payout rejected.']);
    }

    public function walletStatement(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = \App\Models\WalletTransaction::where('type', 'commission_credit')->orderBy('id');

        if (! $user->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            $owner = $this->resolveOwner($user->id);

            if ($owner) {
                $query->whereHas('wallet', fn ($w) => $w
                    ->where('owner_type', $owner['type'])
                    ->where('owner_id', $owner['id'])
                    ->where('wallet_type', 'commission'));
            }
        } else {
            $query->whereHas('wallet', fn ($w) => $w->where('wallet_type', 'commission'));
        }

        if ($from = $request->query('from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $rows = $query->get();

        return response()->json([
            'opening_balance' => '0.00',
            'closing_balance' => (string) $rows->last()?->balance_after ?? '0.00',
            'rows' => $rows->map(fn ($t) => [
                'transaction_no' => $t->transaction_no,
                'date' => $t->created_at?->format('Y-m-d H:i:s'),
                'amount' => $t->amount,
                'balance_after' => $t->balance_after,
                'description' => $t->description,
            ])->all(),
        ]);
    }

    private function resolveOwner(int $userId): ?array
    {
        $partner = \App\Models\Partner::where('user_id', $userId)->first();

        if ($partner) {
            return ['type' => 'partner', 'id' => $partner->id];
        }

        $agent = \App\Models\FieldAgent::where('user_id', $userId)->first();

        if ($agent) {
            return ['type' => 'field_agent', 'id' => $agent->id];
        }

        $distributor = \App\Models\Distributor::where('user_id', $userId)->first();

        if ($distributor) {
            return ['type' => 'distributor', 'id' => $distributor->id];
        }

        $master = \App\Models\MasterDistributor::where('user_id', $userId)->first();

        if ($master) {
            return ['type' => 'master_distributor', 'id' => $master->id];
        }

        return null;
    }

    private function meta(int $current, int $last, int $total, int $perPage): array
    {
        return [
            'current_page' => $current,
            'last_page' => $last,
            'per_page' => $perPage,
            'total' => $total,
        ];
    }
}
