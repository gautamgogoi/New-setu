<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\CommissionPayout;
use App\Models\CommissionTransaction;
use App\Models\Distributor;
use App\Models\MasterDistributor;
use App\Models\Partner;
use App\Models\Service;
use App\Models\WalletTransaction;
use App\Services\MasterDistributorNetwork;
use App\Services\PricingEngine;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The Master Distributor panel.
 *
 * Every endpoint resolves the Master Distributor from the signed in user and
 * scopes its data to that account, so one Master Distributor can never read
 * or change another one's network. The financial numbers are all computed
 * from the real ledger and application records.
 */
class MasterDistributorPanelController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly MasterDistributorNetwork $network,
        private readonly PricingEngine $pricing,
    ) {
    }

    /*
    |--------------------------------------------------------------------------
    | Dashboard
    |--------------------------------------------------------------------------
    */

    public function dashboard(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $distributors = $this->network->distributors($master->id);
        $directPartners = $this->network->directPartners($master->id);
        $allPartners = $this->network->allPartners($master->id);

        $applications = $this->network->applications($master->id);
        $applicationRows = $applications->get(['id', 'status', 'service_charge', 'created_at', 'completed_at']);

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id);

        $payouts = CommissionPayout::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id);

        $wallet = $this->network->wallet($master->id);
        $commissionWallet = $this->network->commissionWallet($master->id);

        $cards = [
            ['key' => 'total_distributors', 'label' => 'Total distributors', 'value' => $distributors->count()],
            ['key' => 'active_distributors', 'label' => 'Active distributors', 'value' => $distributors->where('status', 'approved')->count()],
            ['key' => 'pending_distributors', 'label' => 'Pending distributors', 'value' => $distributors->where('status', 'pending')->count()],
            ['key' => 'total_direct_partners', 'label' => 'Direct retail partners', 'value' => $directPartners->count()],
            ['key' => 'active_direct_partners', 'label' => 'Active direct partners', 'value' => $directPartners->where('status', 'approved')->count()],
            ['key' => 'total_applications', 'label' => 'Total applications', 'value' => $applicationRows->count()],
            ['key' => 'pending_applications', 'label' => 'Pending applications', 'value' => $applicationRows->whereIn('status', ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'ON_HOLD'])->count()],
            ['key' => 'completed_applications', 'label' => 'Completed applications', 'value' => $applicationRows->whereIn('status', ['COMPLETED', 'DISBURSED'])->count()],
            ['key' => 'network_service_revenue', 'label' => 'Network service revenue', 'value' => Money::normalise($applicationRows->sum('service_charge')), 'unit' => 'INR'],
            ['key' => 'total_eligible_commission', 'label' => 'Total eligible commission', 'value' => Money::normalise($commission->sum('amount')), 'unit' => 'INR'],
            ['key' => 'pending_commission', 'label' => 'Pending commission', 'value' => Money::normalise($commission->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount')), 'unit' => 'INR'],
            ['key' => 'approved_commission', 'label' => 'Approved commission', 'value' => Money::normalise($commission->whereIn('status', ['APPROVED', 'APPROVED_FOR_CREDIT'])->sum('amount')), 'unit' => 'INR'],
            ['key' => 'credited_commission', 'label' => 'Credited commission', 'value' => Money::normalise($commission->where('status', 'CREDITED')->sum('amount')), 'unit' => 'INR'],
            ['key' => 'available_commission_balance', 'label' => 'Available commission balance', 'value' => Money::normalise($commissionWallet?->balance ?? 0), 'unit' => 'INR'],
            ['key' => 'total_commission_paid', 'label' => 'Total commission paid', 'value' => Money::normalise($payouts->whereIn('status', ['paid', 'PAID'])->sum('amount')), 'unit' => 'INR'],
            ['key' => 'main_wallet_balance', 'label' => 'Main wallet balance', 'value' => Money::normalise($wallet?->balance ?? 0), 'unit' => 'INR'],
        ];

        return $this->ok([
            'master_distributor' => $this->masterPayload($master),
            'cards' => $cards,
            'charts' => $this->charts($master->id),
            'recent_activity' => $this->recentActivity($master->id),
        ]);
    }

    /**
     * The monthly series of the dashboard charts.
     *
     * @return array<string, array<int, array<string, mixed>>>
     */
    private function charts(int $masterId): array
    {
        $applications = $this->network->applications($masterId)->get(['status', 'service_charge', 'created_at', 'completed_at']);

        $monthly = $this->monthlySeries($applications);

        $partnerIds = $this->network->partnerIds($masterId);

        $distributorPerformance = Distributor::where('master_distributor_id', $masterId)
            ->get()
            ->map(function (Distributor $distributor) use ($partnerIds) {
                $count = $partnerIds === []
                    ? 0
                    : Application::whereIn('partner_id', $partnerIds)
                        ->whereHas('partner', fn ($q) => $q->where('distributor_id', $distributor->id))
                        ->count();

                return ['label' => $distributor->name, 'value' => $count];
            })
            ->values()
            ->all();

        $partnerPerformance = $this->network->allPartners($masterId)
            ->map(function (Partner $partner) use ($partnerIds) {
                $count = $partnerIds === [] ? 0 : Application::whereIn('partner_id', $partnerIds)->where('partner_id', $partner->id)->count();

                return ['label' => $partner->business_name, 'value' => $count];
            })
            ->sortByDesc('value')
            ->values()
            ->all();

        $categoryPerformance = $this->network->applications($masterId)
            ->with('service.category')
            ->get()
            ->groupBy(fn (Application $a) => $a->service?->category?->name ?: 'Uncategorised')
            ->map(fn ($group, $name) => ['label' => $name, 'value' => $group->count()])
            ->values()
            ->all();

        return [
            'applications' => $monthly['applications'],
            'transactions' => $monthly['transactions'],
            'commission' => $monthly['commission'],
            'distributors' => $distributorPerformance,
            'partners' => $partnerPerformance,
            'categories' => $categoryPerformance,
        ];
    }

    /**
     * The monthly application, transaction and commission series.
     *
     * @param  \Illuminate\Support\Collection<int, Application>  $applications
     * @return array<string, array<int, array<string, mixed>>>
     */
    private function monthlySeries($applications): array
    {
        $months = collect(range(11, 0))->map(function ($back) {
            $date = now()->subMonths($back);

            return ['key' => $date->format('Y-m'), 'label' => $date->format('M Y')];
        });

        $applicationCounts = $months->mapWithKeys(fn ($month) => [
            $month['key'] => $applications->filter(fn (Application $a) => $a->created_at?->format('Y-m') === $month['key'])->count(),
        ]);

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->get(['amount', 'created_at']);

        $commissionCounts = $months->mapWithKeys(fn ($month) => [
            $month['key'] => Money::normalise(
                $commission->filter(fn ($c) => $c->created_at?->format('Y-m') === $month['key'])->sum('amount')
            ),
        ]);

        return [
            'applications' => $months->map(fn ($month) => [
                'label' => $month['label'],
                'value' => $applicationCounts[$month['key']],
            ])->values()->all(),
            'transactions' => $months->map(fn ($month) => [
                'label' => $month['label'],
                'value' => Money::normalise(
                    $applications->filter(fn (Application $a) => $a->completed_at?->format('Y-m') === $month['key'])->sum('service_charge')
                ),
            ])->values()->all(),
            'commission' => $months->map(fn ($month) => [
                'label' => $month['label'],
                'value' => $commissionCounts[$month['key']],
            ])->values()->all(),
        ];
    }

    /**
     * The recent activity of the network.
     *
     * @return array<int, array<string, mixed>>
     */
    private function recentActivity(int $masterId): array
    {
        $activity = [];

        Distributor::where('master_distributor_id', $masterId)->latest('created_at')->limit(3)->get()
            ->each(fn (Distributor $d) => $activity[] = [
                'type' => 'distributor_onboarded',
                'title' => 'Distributor onboarded: '.$d->name,
                'at' => $d->created_at?->toIso8601String(),
            ]);

        $this->network->directPartners($masterId)
            ->sortByDesc('created_at')
            ->take(3)
            ->each(fn (Partner $p) => $activity[] = [
                'type' => 'partner_onboarded',
                'title' => 'Retail partner onboarded: '.$p->business_name,
                'at' => $p->created_at?->toIso8601String(),
            ]);

        $this->network->applications($masterId)->latest('created_at')->limit(4)->get()
            ->each(fn (Application $a) => $activity[] = [
                'type' => 'application',
                'title' => 'Application '.$a->application_code.' — '.$a->status,
                'at' => $a->created_at?->toIso8601String(),
            ]);

        $wallet = $this->network->wallet($masterId);

        if ($wallet) {
            WalletTransaction::where('wallet_id', $wallet->id)->latest('created_at')->limit(3)->get()
                ->each(fn (WalletTransaction $t) => $activity[] = [
                    'type' => 'wallet_transaction',
                    'title' => ucfirst((string) $t->direction).' of '.Money::format((string) $t->amount).' — '.$t->description,
                    'at' => $t->created_at?->toIso8601String(),
                ]);
        }

        CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $masterId)
            ->latest('created_at')
            ->limit(3)
            ->get()
            ->each(fn (CommissionTransaction $c) => $activity[] = [
                'type' => 'commission',
                'title' => 'Commission '.strtolower((string) $c->status).' — '.Money::format((string) $c->amount),
                'at' => $c->created_at?->toIso8601String(),
            ]);

        usort($activity, fn ($a, $b) => strcmp((string) ($b['at'] ?? ''), (string) ($a['at'] ?? '')));

        return array_slice($activity, 0, 10);
    }

    /*
    |--------------------------------------------------------------------------
    | My network
    |--------------------------------------------------------------------------
    */

    public function distributors(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = Distributor::query()->where('master_distributor_id', $master->id);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('distributor_code', 'like', '%'.$search.'%')
                ->orWhere('mobile', 'like', '%'.$search.'%')
                ->orWhere('email', 'like', '%'.$search.'%'));
        }

        $rows = $query->orderBy('id')->get();

        $partnerIds = $this->network->partnerIds($master->id);

        $payload = $rows->map(function (Distributor $distributor) use ($partnerIds) {
            $memberIds = $partnerIds === []
                ? []
                : Partner::whereIn('id', $partnerIds)->where('distributor_id', $distributor->id)->pluck('id')->map(fn ($id) => (int) $id)->all();

            $applications = $memberIds === []
                ? collect()
                : Application::whereIn('partner_id', $memberIds)->get(['id', 'service_charge', 'status']);

            $commission = CommissionTransaction::where('beneficiary_type', 'distributor')
                ->where('beneficiary_id', $distributor->id)
                ->get(['amount']);

            return [
                'id' => $distributor->id,
                'distributor_code' => $distributor->distributor_code,
                'name' => $distributor->name,
                'business_name' => $distributor->business_name,
                'owner_name' => $distributor->owner_name,
                'mobile' => $distributor->mobile,
                'email' => $distributor->email,
                'state' => $distributor->state,
                'district' => $distributor->district,
                'registration_date' => $distributor->created_at?->toIso8601String(),
                'retail_partners' => count($memberIds),
                'applications' => $applications->count(),
                'transactions' => Money::normalise($applications->sum('service_charge')),
                'commission_earnings' => Money::normalise($commission->sum('amount')),
                'status' => $distributor->status,
            ];
        })->values();

        return $this->ok($payload);
    }

    public function directPartners(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = Partner::query()
            ->where('master_distributor_id', $master->id)
            ->where(fn ($q) => $q->where('partner_type', 'DIRECT')->orWhereNull('distributor_id'));

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('business_name', 'like', '%'.$search.'%')
                ->orWhere('partner_code', 'like', '%'.$search.'%')
                ->orWhere('owner_name', 'like', '%'.$search.'%')
                ->orWhere('mobile', 'like', '%'.$search.'%'));
        }

        $rows = $query->orderBy('id')->get();

        $payload = $rows->map(function (Partner $partner) {
            $applications = Application::where('partner_id', $partner->id)->get(['id', 'service_charge', 'status']);
            $commission = CommissionTransaction::where('beneficiary_type', 'partner')
                ->where('beneficiary_id', $partner->id)
                ->get(['amount']);

            return [
                'id' => $partner->id,
                'partner_code' => $partner->partner_code,
                'business_name' => $partner->business_name,
                'owner_name' => $partner->owner_name,
                'mobile' => $partner->mobile,
                'state' => $partner->state,
                'district' => $partner->district,
                'registration_date' => $partner->created_at?->toIso8601String(),
                'applications' => $applications->count(),
                'transactions' => Money::normalise($applications->sum('service_charge')),
                'earnings' => Money::normalise($commission->sum('amount')),
                'status' => $partner->status,
            ];
        })->values();

        return $this->ok($payload);
    }

    /**
     * The network hierarchy tree of the Master Distributor.
     */
    public function hierarchy(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $distributors = $this->network->distributors($master->id);

        $tree = $distributors->map(function (Distributor $distributor) {
            $partners = Partner::where('distributor_id', $distributor->id)->get();

            return [
                'id' => $distributor->id,
                'type' => 'distributor',
                'code' => $distributor->distributor_code,
                'name' => $distributor->name,
                'status' => $distributor->status,
                'children' => $partners->map(fn (Partner $partner) => [
                    'id' => $partner->id,
                    'type' => 'retail_partner',
                    'code' => $partner->partner_code,
                    'name' => $partner->business_name,
                    'status' => $partner->status,
                    'children' => [],
                ])->values()->all(),
            ];
        })->values()->all();

        $direct = $this->network->directPartners($master->id)->map(fn (Partner $partner) => [
            'id' => $partner->id,
            'type' => 'retail_partner',
            'code' => $partner->partner_code,
            'name' => $partner->business_name,
            'status' => $partner->status,
            'children' => [],
        ])->values()->all();

        return $this->ok([
            'master_distributor' => $this->masterPayload($master),
            'tree' => $tree,
            'direct_partners' => $direct,
            'counts' => [
                'distributors' => count($tree),
                'distributor_partners' => Partner::whereIn('distributor_id', $distributors->pluck('id'))->count(),
                'direct_partners' => count($direct),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Applications and transactions
    |--------------------------------------------------------------------------
    */

    public function applications(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = $this->network->applications($master->id)->with(['partner', 'service', 'customer']);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('service_id')) {
            $query->where('service_id', $request->input('service_id'));
        }

        if ($request->filled('distributor_id')) {
            $distributorId = (int) $request->input('distributor_id');
            $memberIds = Partner::where('distributor_id', $distributorId)->pluck('id')->map(fn ($id) => (int) $id)->all();

            $query->whereIn('partner_id', $memberIds === [] ? [0] : $memberIds);
        }

        if ($request->filled('partner_id')) {
            $query->where('partner_id', $request->input('partner_id'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('application_code', 'like', '%'.$search.'%')
                ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', '%'.$search.'%')));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $rows = $query->orderByDesc('created_at')->get();

        $payload = $rows->map(function (Application $application) {
            $partner = $application->partner;

            return [
                'id' => $application->id,
                'application_code' => $application->application_code,
                'customer_name' => $application->customer?->name,
                'service' => $application->service?->name,
                'service_category' => $application->service?->category?->name,
                'partner' => $partner?->business_name,
                'partner_type' => $partner?->partner_type,
                'distributor' => $partner?->distributor?->name,
                'application_date' => $application->created_at?->toIso8601String(),
                'customer_charge' => Money::normalise($application->customer_price),
                'service_charge' => Money::normalise($application->service_charge),
                'commission_status' => $this->commissionStatus($application),
                'status' => $application->status,
            ];
        })->values();

        return $this->ok($payload);
    }

    /**
     * The commission state of one application for the Master Distributor.
     */
    private function commissionStatus(Application $application): string
    {
        $row = CommissionTransaction::where('application_id', $application->id)
            ->where('beneficiary_type', 'master_distributor')
            ->first();

        return $row ? (string) $row->status : 'NONE';
    }

    public function transactions(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = $this->network->applications($master->id)->with(['partner', 'service', 'customer']);

        if ($request->filled('service_id')) {
            $query->where('service_id', $request->input('service_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $rows = $query->orderByDesc('created_at')->get();

        $payload = $rows->map(function (Application $application) {
            $partner = $application->partner;

            $commission = CommissionTransaction::where('application_id', $application->id)->get(['beneficiary_type', 'beneficiary_id', 'amount', 'status']);

            $distributorAllocation = Money::normalise($commission->where('beneficiary_type', 'distributor')->sum('amount'));
            $retailerAllocation = Money::normalise($commission->where('beneficiary_type', 'partner')->sum('amount'));
            $masterAllocation = Money::normalise($commission->where('beneficiary_type', 'master_distributor')->sum('amount'));

            return [
                'transaction_id' => 'TXN-'.$application->application_code,
                'application_id' => $application->application_code,
                'service' => $application->service?->name,
                'customer' => $application->customer?->name,
                'retail_partner' => $partner?->business_name,
                'distributor' => $partner?->distributor?->name,
                'transaction_amount' => Money::normalise($application->customer_price),
                'customer_charge' => Money::normalise($application->customer_price),
                'eligible_payout' => Money::normalise($application->service_charge),
                'distributor_allocation' => $distributorAllocation,
                'retailer_allocation' => $retailerAllocation,
                'master_distributor_margin' => $masterAllocation,
                'payment_status' => $application->wallet_transaction_id ? 'completed' : 'pending',
                'commission_status' => $this->commissionStatus($application),
                'date' => $application->created_at?->toIso8601String(),
            ];
        })->values();

        return $this->ok($payload);
    }

    /*
    |--------------------------------------------------------------------------
    | Wallet, commission and payouts
    |--------------------------------------------------------------------------
    */

    public function wallet(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $wallet = $this->network->wallet($master->id);
        $commissionWallet = $this->network->commissionWallet($master->id);

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id);

        return $this->ok([
            'main_wallet' => $wallet ? [
                'balance' => Money::normalise($wallet->balance),
                'total_recharged' => Money::normalise($wallet->total_recharged),
                'total_deducted' => Money::normalise($wallet->total_deducted),
                'status' => $wallet->status,
            ] : null,
            'commission_wallet' => $commissionWallet ? [
                'balance' => Money::normalise($commissionWallet->balance),
                'total_credited' => Money::normalise($commissionWallet->total_credited_commission),
                'total_paid' => Money::normalise($commissionWallet->total_paid),
                'status' => $commissionWallet->status,
            ] : null,
            'commission_summary' => [
                'pending' => Money::normalise($commission->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount')),
                'approved' => Money::normalise($commission->whereIn('status', ['APPROVED', 'APPROVED_FOR_CREDIT'])->sum('amount')),
                'credited' => Money::normalise($commission->where('status', 'CREDITED')->sum('amount')),
                'reversed' => Money::normalise($commission->where('status', 'REVERSED')->sum('amount')),
                'rejected' => Money::normalise($commission->where('status', 'REJECTED')->sum('amount')),
            ],
        ]);
    }

    public function walletTransactions(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $wallet = $this->network->wallet($master->id);

        if (! $wallet) {
            return $this->ok([]);
        }

        $query = WalletTransaction::where('wallet_id', $wallet->id);

        if ($request->filled('type')) {
            $query->where('type', $request->input('type'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $rows = $query->orderByDesc('created_at')->limit(500)->get();

        return $this->ok($rows->map(fn (WalletTransaction $t) => [
            'id' => $t->id,
            'transaction_no' => $t->transaction_no,
            'direction' => $t->direction,
            'type' => $t->type,
            'amount' => Money::normalise($t->amount),
            'balance_after' => Money::normalise($t->balance_after),
            'description' => $t->description,
            'status' => $t->status,
            'date' => $t->created_at?->toIso8601String(),
        ])->values());
    }

    public function commissionTransactions(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id)
            ->with('application');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $rows = $query->orderByDesc('created_at')->limit(500)->get();

        return $this->ok($rows->map(fn (CommissionTransaction $c) => [
            'id' => $c->id,
            'commission_no' => $c->commission_no,
            'application_code' => $c->application?->application_code,
            'base_amount' => Money::normalise($c->base_amount),
            'rate' => (string) $c->rate,
            'amount' => Money::normalise($c->amount),
            'basis' => $c->basis,
            'status' => $c->status,
            'date' => $c->created_at?->toIso8601String(),
        ])->values());
    }

    public function payouts(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $rows = CommissionPayout::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id)
            ->orderByDesc('id')
            ->get();

        return $this->ok($rows->map(fn (CommissionPayout $p) => [
            'id' => $p->id,
            'payout_no' => $p->payout_no,
            'amount' => Money::normalise($p->amount),
            'bank_name' => $p->bank_name,
            'bank_account_number' => $p->bank_account_number,
            'bank_ifsc' => $p->bank_ifsc,
            'status' => $p->status,
            'payment_reference' => $p->payment_reference,
            'remarks' => $p->remarks,
            'requested_at' => $p->created_at?->toIso8601String(),
            'paid_at' => $p->paid_at?->toIso8601String(),
        ])->values());
    }

    /**
     * Raise a payout request from the commission wallet.
     */
    public function requestPayout(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1'],
        ]);

        $wallet = $this->network->commissionWallet($master->id);

        abort_if(! $wallet, 422, 'Your commission wallet has not been created yet.');

        $available = Money::normalise($wallet->balance);
        $amount = Money::normalise($data['amount']);

        if (bccomp($amount, $available, 2) > 0) {
            return $this->fail('The requested amount is more than your available commission balance of '.Money::format($available).'.', 422, [
                'amount' => ['The requested amount is more than your available commission balance of '.Money::format($available).'.'],
            ]);
        }

        $payout = DB::transaction(function () use ($master, $wallet, $amount) {
            $payout = CommissionPayout::create([
                'payout_no' => 'SS-MDP-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 8)),
                'beneficiary_type' => 'master_distributor',
                'beneficiary_id' => $master->id,
                'wallet_id' => $wallet->id,
                'amount' => $amount,
                'bank_name' => $master->bank_name,
                'bank_account_number' => $master->bank_account_number,
                'bank_ifsc' => $master->bank_ifsc,
                'status' => 'requested',
            ]);

            return $payout;
        });

        return $this->ok([
            'id' => $payout->id,
            'payout_no' => $payout->payout_no,
            'amount' => Money::normalise($payout->amount),
            'status' => $payout->status,
        ], 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Commission summary and reports
    |--------------------------------------------------------------------------
    */

    /**
     * The commission picture of the Master Distributor.
     *
     * Every figure is computed from the commission ledger of this account.
     */
    public function commissionSummary(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id)
            ->with('application.service');

        $rows = $commission->orderByDesc('created_at')->limit(500)->get();

        $statusTotals = [
            'pending' => $rows->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount'),
            'approved' => $rows->whereIn('status', ['APPROVED', 'APPROVED_FOR_CREDIT'])->sum('amount'),
            'credited' => $rows->where('status', 'CREDITED')->sum('amount'),
            'reversed' => $rows->where('status', 'REVERSED')->sum('amount'),
            'rejected' => $rows->where('status', 'REJECTED')->sum('amount'),
        ];

        $byService = $rows
            ->filter(fn (CommissionTransaction $row) => $row->application !== null)
            ->groupBy(fn (CommissionTransaction $row) => $row->application?->service?->name ?: 'Uncategorised')
            ->map(fn ($group, $name) => [
                'label' => $name,
                'value' => Money::normalise($group->sum('amount')),
                'count' => $group->count(),
            ])
            ->sortByDesc('value')
            ->values()
            ->all();

        $commissionWallet = $this->network->commissionWallet($master->id);

        return $this->ok([
            'summary' => [
                'total' => Money::normalise($rows->sum('amount')),
                'pending' => Money::normalise($statusTotals['pending']),
                'approved' => Money::normalise($statusTotals['approved']),
                'credited' => Money::normalise($statusTotals['credited']),
                'reversed' => Money::normalise($statusTotals['reversed']),
                'rejected' => Money::normalise($statusTotals['rejected']),
                'count' => $rows->count(),
            ],
            'wallet_balance' => Money::normalise($commissionWallet?->balance ?? 0),
            'monthly' => $this->commissionMonthlySeries($rows),
            'by_service' => $byService,
            'recent' => $rows->take(10)->map(fn (CommissionTransaction $row) => [
                'id' => $row->id,
                'commission_no' => $row->commission_no,
                'application_code' => $row->application?->application_code,
                'service' => $row->application?->service?->name,
                'base_amount' => Money::normalise($row->base_amount),
                'rate' => (string) $row->rate,
                'amount' => Money::normalise($row->amount),
                'basis' => $row->basis,
                'status' => $row->status,
                'date' => $row->created_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    /**
     * The monthly commission series of the last twelve months.
     *
     * @param  \Illuminate\Support\Collection<int, CommissionTransaction>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function commissionMonthlySeries($rows): array
    {
        return collect(range(11, 0))->map(function ($back) use ($rows) {
            $date = now()->subMonths($back);
            $key = $date->format('Y-m');

            $monthRows = $rows->filter(fn (CommissionTransaction $row) => $row->created_at?->format('Y-m') === $key);

            return [
                'label' => $date->format('M Y'),
                'value' => Money::normalise($monthRows->sum('amount')),
                'count' => $monthRows->count(),
            ];
        })->values()->all();
    }

    /**
     * The network report of the Master Distributor.
     */
    public function reports(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = $this->network->applications($master->id)->with(['partner.distributor', 'service.category']);

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $applications = $query->get();

        $partnerIds = $this->network->partnerIds($master->id);

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id);

        $distributorRows = $this->network->distributors($master->id);

        $partnerRows = $this->network->allPartners($master->id);

        $distributorPerformance = $distributorRows->map(function (Distributor $distributor) use ($partnerIds) {
            $memberIds = $partnerIds === []
                ? []
                : Partner::whereIn('id', $partnerIds)->where('distributor_id', $distributor->id)->pluck('id')->map(fn ($id) => (int) $id)->all();

            $rows = $memberIds === []
                ? collect()
                : Application::whereIn('partner_id', $memberIds)->get(['service_charge', 'status']);

            return [
                'id' => $distributor->id,
                'name' => $distributor->business_name ?? $distributor->name,
                'applications' => $rows->count(),
                'completed' => $rows->whereIn('status', ['COMPLETED', 'DISBURSED'])->count(),
                'revenue' => Money::normalise($rows->sum('service_charge')),
                'status' => $distributor->status,
            ];
        })->values()->all();

        $partnerPerformance = $partnerRows->map(function (Partner $partner) {
            $rows = Application::where('partner_id', $partner->id)->get(['service_charge', 'status']);

            return [
                'id' => $partner->id,
                'name' => $partner->business_name,
                'type' => $partner->partner_type,
                'applications' => $rows->count(),
                'completed' => $rows->whereIn('status', ['COMPLETED', 'DISBURSED'])->count(),
                'revenue' => Money::normalise($rows->sum('service_charge')),
                'status' => $partner->status,
            ];
        })->values()->all();

        $byCategory = $applications
            ->groupBy(fn (Application $application) => $application->service?->category?->name ?: 'Uncategorised')
            ->map(fn ($group, $name) => [
                'label' => $name,
                'applications' => $group->count(),
                'revenue' => Money::normalise($group->sum('service_charge')),
            ])
            ->values()
            ->all();

        return $this->ok([
            'summary' => [
                'applications' => $applications->count(),
                'completed' => $applications->whereIn('status', ['COMPLETED', 'DISBURSED'])->count(),
                'pending' => $applications->whereIn('status', ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'ON_HOLD'])->count(),
                'revenue' => Money::normalise($applications->sum('service_charge')),
                'customer_charge' => Money::normalise($applications->sum('customer_price')),
                'commission' => Money::normalise($commission->sum('amount')),
                'credited_commission' => Money::normalise($commission->where('status', 'CREDITED')->sum('amount')),
                'distributors' => $distributorRows->count(),
                'retail_partners' => $partnerRows->count(),
            ],
            'monthly' => $this->applicationsMonthlySeries($applications),
            'distributors' => $distributorPerformance,
            'partners' => $partnerPerformance,
            'categories' => $byCategory,
        ]);
    }

    /**
     * The monthly application and revenue series of the last twelve months.
     *
     * @param  \Illuminate\Support\Collection<int, Application>  $applications
     * @return array<int, array<string, mixed>>
     */
    private function applicationsMonthlySeries($applications): array
    {
        return collect(range(11, 0))->map(function ($back) use ($applications) {
            $date = now()->subMonths($back);
            $key = $date->format('Y-m');

            $monthRows = $applications->filter(fn (Application $application) => $application->created_at?->format('Y-m') === $key);

            return [
                'label' => $date->format('M Y'),
                'applications' => $monthRows->count(),
                'revenue' => Money::normalise($monthRows->sum('service_charge')),
            ];
        })->values()->all();
    }

    /*
    |--------------------------------------------------------------------------
    | Profile
    |--------------------------------------------------------------------------
    */

    public function profile(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        return $this->ok($this->masterPayload($master));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'business_name' => ['nullable', 'string', 'max:190'],
            'owner_name' => ['nullable', 'string', 'max:150'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:190'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'address' => ['nullable', 'string', 'max:1000'],
            'business_type' => ['nullable', 'string', 'max:80'],
        ]);

        // The bank details are verified separately and are never edited from
        // the profile screen.
        unset($data['bank_name'], $data['bank_account_number'], $data['bank_ifsc'], $data['pan_number']);

        $before = $master->only(array_keys($data));

        $master->fill($data)->save();

        $this->audit($request, 'master_distributor.profile.update', MasterDistributor::class, $master->id, 'Master distributor profile updated', $before, $master->fresh()->toArray());

        return $this->ok($this->masterPayload($master->fresh()));
    }

    /**
     * The public view of a Master Distributor.
     *
     * @return array<string, mixed>
     */
    private function masterPayload(MasterDistributor $master): array
    {
        return [
            'id' => $master->id,
            'code' => $master->master_distributor_code,
            'name' => $master->name,
            'business_name' => $master->business_name,
            'owner_name' => $master->owner_name,
            'mobile' => $master->mobile,
            'email' => $master->email,
            'state' => $master->state,
            'district' => $master->district,
            'pincode' => $master->pincode,
            'address' => $master->address,
            'business_type' => $master->business_type,
            'bank_name' => $master->bank_name,
            'bank_account_number' => $master->bank_account_number ? '••••'.substr((string) $master->bank_account_number, -4) : null,
            'bank_ifsc' => $master->bank_ifsc,
            'kyc_status' => $master->kyc_status,
            'bank_status' => $master->bank_status,
            'status' => $master->status,
            'registered_on' => $master->created_at?->toIso8601String(),
        ];
    }
}
