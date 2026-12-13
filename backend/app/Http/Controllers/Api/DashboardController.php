<?php

namespace App\Http\Controllers\Api;

use App\Models\Application;
use App\Models\CommissionTransaction;
use App\Models\Customer;
use App\Models\Employee;
use App\Models\FieldAgent;
use App\Models\LoanDisbursement;
use App\Models\MasterDistributor;
use App\Models\Partner;
use App\Models\RelationshipManager;
use App\Models\WalletTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $role = $user->role?->slug;

        return match ($role) {
            'relationship_manager' => $this->rm($request),
            'field_agent' => $this->fieldAgent($request),
            'master_distributor', 'distributor' => $this->distributor($request),
            'retail_partner' => $this->partner($request),
            'super_admin', 'admin_staff', 'finance_manager' => $this->admin($request),
            // Any other role (a customer, for instance) has no back-office
            // dashboard. It gets the customer view and never the totals of
            // the whole platform.
            default => $this->customer($request),
        };
    }

    public function charts(Request $request): JsonResponse
    {
        // The charts are platform-wide aggregates, so they belong to the
        // back office only.
        abort_unless(
            $request->user()?->hasRole('super_admin', 'admin_staff', 'finance_manager'),
            403,
            'Forbidden: the dashboard charts are only available to the back office.'
        );

        $range = $request->query('range', 'monthly');
        $days = match ($range) {
            'daily' => 30,
            'weekly' => 180,
            'monthly' => 365,
            'yearly' => 1095,
            default => 365,
        };

        $since = now()->subDays($days);

        $applications = Application::where('created_at', '>=', $since)->get();
        $charges = WalletTransaction::where('type', 'service_charge')
            ->where('direction', 'debit')
            ->where('created_at', '>=', $since)
            ->get();
        $recharges = WalletTransaction::where('type', 'recharge')
            ->where('created_at', '>=', $since)
            ->get();

        $statusCounts = $applications->groupBy('status')->map(fn ($items) => $items->count());

        $partnerPerformance = Partner::withCount('applications')
            ->orderByDesc('applications_count')
            ->limit(10)
            ->get()
            ->map(fn (Partner $p) => [
                'label' => $p->business_name,
                'partner_code' => $p->partner_code,
                'value' => $p->applications_count,
            ]);

        return response()->json([
            'range' => $range,
            'applications' => $this->series($applications, 'created_at', $range),
            'revenue' => $this->series($charges, 'created_at', $range, 'amount'),
            'recharges' => $this->series($recharges, 'created_at', $range, 'amount'),
            'status_distribution' => $statusCounts->map(fn ($count, $status) => [
                'status' => $status,
                'count' => $count,
            ])->values(),
            'partners' => $partnerPerformance,
        ]);
    }

    private function admin(Request $request): JsonResponse
    {
        $totalServiceCharges = WalletTransaction::where('type', 'service_charge')->where('direction', 'debit')->sum('amount');
        $totalRecharge = WalletTransaction::where('type', 'recharge')->sum('amount');
        $commissionGenerated = CommissionTransaction::sum('amount');
        $commissionPending = CommissionTransaction::whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount');
        $commissionApproved = CommissionTransaction::whereIn('status', ['APPROVED', 'CREDITED'])->sum('amount');
        $commissionPaid = \App\Models\CommissionPayout::where('status', 'paid')->sum('amount');

        $cards = [
            ['key' => 'total_partners', 'label' => 'Total partners', 'value' => Partner::count()],
            ['key' => 'active_partners', 'label' => 'Active partners', 'value' => Partner::where('status', 'approved')->count()],
            ['key' => 'pending_partners', 'label' => 'Pending approvals', 'value' => Partner::where('status', 'pending')->count()],
            ['key' => 'rejected_partners', 'label' => 'Rejected partners', 'value' => Partner::where('status', 'rejected')->count()],
            ['key' => 'field_agents', 'label' => 'Field agents', 'value' => FieldAgent::count()],
            ['key' => 'distributors', 'label' => 'Distributors', 'value' => \App\Models\Distributor::count()],
            ['key' => 'master_distributors', 'label' => 'Master distributors', 'value' => MasterDistributor::count()],
            ['key' => 'employees', 'label' => 'Employees', 'value' => Employee::count()],
            ['key' => 'relationship_managers', 'label' => 'Relationship managers', 'value' => RelationshipManager::count()],
            ['key' => 'total_customers', 'label' => 'Customers', 'value' => Customer::count()],
            ['key' => 'total_applications', 'label' => 'Applications', 'value' => Application::count()],
            ['key' => 'pending_applications', 'label' => 'Pending applications', 'value' => Application::whereNotIn('status', ['COMPLETED', 'REJECTED', 'CANCELLED'])->count()],
            ['key' => 'completed_applications', 'label' => 'Completed applications', 'value' => Application::where('status', 'COMPLETED')->count()],
            ['key' => 'total_service_charges', 'label' => 'Service charges collected', 'value' => $totalServiceCharges, 'unit' => 'INR'],
            ['key' => 'total_wallet_recharge', 'label' => 'Wallet recharge', 'value' => $totalRecharge, 'unit' => 'INR'],
            ['key' => 'commission_generated', 'label' => 'Commission generated', 'value' => $commissionGenerated, 'unit' => 'INR'],
            ['key' => 'commission_pending', 'label' => 'Pending commission', 'value' => $commissionPending, 'unit' => 'INR'],
            ['key' => 'commission_approved', 'label' => 'Approved commission', 'value' => $commissionApproved, 'unit' => 'INR'],
            ['key' => 'commission_paid', 'label' => 'Commission paid out', 'value' => $commissionPaid, 'unit' => 'INR'],
            ['key' => 'verified_disbursements', 'label' => 'Verified disbursements', 'value' => LoanDisbursement::where('verification_status', 'verified')->sum('actual_disbursed_amount'), 'unit' => 'INR'],
        ];

        return response()->json([
            'cards' => $cards,
            'charts' => $this->chartsPayload(),
            'recent_activity' => $this->recentActivity(),
            'pending_approvals' => [
                'partners' => Partner::where('status', 'pending')->count(),
                'applications' => Application::where('status', 'NEW')->count(),
                'commission' => CommissionTransaction::whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->count(),
                'payouts' => \App\Models\CommissionPayout::where('status', 'requested')->count(),
                'tickets' => \App\Models\SupportTicket::whereIn('status', ['OPEN', 'ASSIGNED'])->count(),
            ],
        ]);
    }

    private function partner(Request $request): JsonResponse
    {
        $partner = Partner::where('user_id', $request->user()->id)->first();

        if (! $partner) {
            return response()->json(['message' => 'No partner record found for this account.'], 404);
        }

        $applications = Application::where('partner_id', $partner->id)->get();
        $mainWallet = \App\Models\Wallet::where('owner_type', 'partner')->where('owner_id', $partner->id)->where('wallet_type', 'main')->first();
        $commissionWallet = \App\Models\Wallet::where('owner_type', 'partner')->where('owner_id', $partner->id)->where('wallet_type', 'commission')->first();

        $cards = [
            ['key' => 'total_applications', 'label' => 'Total applications', 'value' => $applications->count()],
            ['key' => 'new_applications', 'label' => 'New', 'value' => $applications->where('status', 'NEW')->count()],
            ['key' => 'pending_applications', 'label' => 'Pending', 'value' => $applications->whereNotIn('status', ['COMPLETED', 'REJECTED', 'CANCELLED'])->count()],
            ['key' => 'approved_applications', 'label' => 'Approved', 'value' => $applications->whereIn('status', ['APPROVED', 'IN_PROCESS', 'DISBURSED'])->count()],
            ['key' => 'rejected_applications', 'label' => 'Rejected', 'value' => $applications->where('status', 'REJECTED')->count()],
            ['key' => 'completed_applications', 'label' => 'Completed', 'value' => $applications->where('status', 'COMPLETED')->count()],
            ['key' => 'main_wallet_balance', 'label' => 'Main wallet balance', 'value' => $mainWallet?->balance ?? '0.00', 'unit' => 'INR'],
            ['key' => 'commission_wallet_balance', 'label' => 'Commission wallet', 'value' => $commissionWallet?->balance ?? '0.00', 'unit' => 'INR'],
            ['key' => 'pending_commission', 'label' => 'Pending commission', 'value' => CommissionTransaction::where('beneficiary_type', 'partner')->where('beneficiary_id', $partner->id)->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount'), 'unit' => 'INR'],
            ['key' => 'approved_commission', 'label' => 'Approved commission', 'value' => CommissionTransaction::where('beneficiary_type', 'partner')->where('beneficiary_id', $partner->id)->whereIn('status', ['APPROVED', 'CREDITED'])->sum('amount'), 'unit' => 'INR'],
            ['key' => 'total_commission_paid', 'label' => 'Commission paid', 'value' => \App\Models\CommissionPayout::where('beneficiary_type', 'partner')->where('beneficiary_id', $partner->id)->where('status', 'paid')->sum('amount'), 'unit' => 'INR'],
        ];

        return response()->json([
            'cards' => $cards,
            'charts' => [],
            'recent_activity' => $applications->sortByDesc('updated_at')->take(8)->map(fn ($a) => [
                'action' => 'Application '.$a->status,
                'module' => 'applications',
                'description' => $a->application_code,
                'created_at' => $a->updated_at?->toIso8601String(),
            ])->all(),
            'pending_approvals' => [
                'partners' => 0,
                'applications' => $applications->where('status', 'NEW')->count(),
                'commission' => 0,
                'payouts' => 0,
                'tickets' => 0,
            ],
        ]);
    }

    private function customer(Request $request): JsonResponse
    {
        $applications = Application::where('customer_id', $request->user()->id)
            ->orWhere('created_by', $request->user()->id)
            ->get();

        return response()->json([
            'cards' => [
                ['key' => 'total_applications', 'label' => 'My applications', 'value' => $applications->count()],
                ['key' => 'new_applications', 'label' => 'New', 'value' => $applications->where('status', 'NEW')->count()],
                ['key' => 'in_process', 'label' => 'In progress', 'value' => $applications->whereIn('status', ['UNDER_REVIEW', 'IN_PROCESS', 'DOCUMENT_REQUIRED'])->count()],
                ['key' => 'completed', 'label' => 'Completed', 'value' => $applications->where('status', 'COMPLETED')->count()],
            ],
            'charts' => [],
            'recent_activity' => $applications->sortByDesc('updated_at')->take(8)->map(fn ($a) => [
                'action' => 'Application '.$a->status,
                'module' => 'applications',
                'description' => $a->application_code,
                'created_at' => $a->updated_at?->toIso8601String(),
            ])->all(),
            'pending_approvals' => ['partners' => 0, 'applications' => 0, 'commission' => 0, 'payouts' => 0, 'tickets' => 0],
        ]);
    }

    private function rm(Request $request): JsonResponse
    {
        $rm = RelationshipManager::where('user_id', $request->user()->id)->first();

        $query = Application::query();

        if ($rm) {
            $query->where('assigned_rm_id', $rm->id);
        }

        $applications = $query->get();

        $cards = [
            ['key' => 'assigned', 'label' => 'Assigned applications', 'value' => $applications->count()],
            ['key' => 'new', 'label' => 'New', 'value' => $applications->where('status', 'NEW')->count()],
            ['key' => 'under_review', 'label' => 'Under review', 'value' => $applications->where('status', 'UNDER_REVIEW')->count()],
            ['key' => 'document_required', 'label' => 'Document required', 'value' => $applications->where('status', 'DOCUMENT_REQUIRED')->count()],
            ['key' => 'in_process', 'label' => 'In process', 'value' => $applications->where('status', 'IN_PROCESS')->count()],
            ['key' => 'approved', 'label' => 'Approved', 'value' => $applications->where('status', 'APPROVED')->count()],
            ['key' => 'completed', 'label' => 'Completed', 'value' => $applications->where('status', 'COMPLETED')->count()],
            ['key' => 'rejected', 'label' => 'Rejected', 'value' => $applications->where('status', 'REJECTED')->count()],
        ];

        return response()->json([
            'cards' => $cards,
            'charts' => [],
            'recent_activity' => [],
            'pending_approvals' => [
                'partners' => 0,
                'applications' => $applications->whereIn('status', ['NEW', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED'])->count(),
                'commission' => 0,
                'payouts' => 0,
                'tickets' => 0,
            ],
        ]);
    }

    private function fieldAgent(Request $request): JsonResponse
    {
        $agent = FieldAgent::where('user_id', $request->user()->id)->first();

        if (! $agent) {
            return response()->json(['message' => 'No field agent record found.'], 404);
        }

        $partners = Partner::where('field_agent_id', $agent->id)->get();

        $cards = [
            ['key' => 'assigned_centres', 'label' => 'Assigned centres', 'value' => $partners->count()],
            ['key' => 'approved_centres', 'label' => 'Approved centres', 'value' => $partners->where('status', 'approved')->count()],
            ['key' => 'pending_centres', 'label' => 'Pending centres', 'value' => $partners->where('status', 'pending')->count()],
            ['key' => 'rejected_centres', 'label' => 'Rejected centres', 'value' => $partners->where('status', 'rejected')->count()],
            ['key' => 'incentive_earned', 'label' => 'Incentives earned', 'value' => $agent->incentive_earned, 'unit' => 'INR'],
            ['key' => 'commission_pending', 'label' => 'Pending commission', 'value' => CommissionTransaction::where('beneficiary_type', 'field_agent')->where('beneficiary_id', $agent->id)->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount'), 'unit' => 'INR'],
        ];

        return response()->json([
            'cards' => $cards,
            'charts' => [],
            'recent_activity' => [],
            'pending_approvals' => ['partners' => 0, 'applications' => 0, 'commission' => 0, 'payouts' => 0, 'tickets' => 0],
        ]);
    }

    private function distributor(Request $request): JsonResponse
    {
        $user = $request->user();
        $role = $user->role?->slug;

        $distributor = \App\Models\Distributor::where('user_id', $user->id)->first();
        $master = MasterDistributor::where('user_id', $user->id)->first();

        $partnerIds = collect();

        if ($distributor) {
            $partnerIds = Partner::where('distributor_id', $distributor->id)->pluck('id');
        } elseif ($master) {
            $distributorIds = \App\Models\Distributor::where('master_distributor_id', $master->id)->pluck('id');
            $partnerIds = Partner::whereIn('distributor_id', $distributorIds)->pluck('id');
        }

        $applications = Application::whereIn('partner_id', $partnerIds)->get();

        $cards = [
            ['key' => 'network_partners', 'label' => 'Network partners', 'value' => $partnerIds->count()],
            ['key' => 'total_applications', 'label' => 'Applications', 'value' => $applications->count()],
            ['key' => 'completed_applications', 'label' => 'Completed', 'value' => $applications->where('status', 'COMPLETED')->count()],
            ['key' => 'commission_pending', 'label' => 'Pending commission', 'value' => CommissionTransaction::where('beneficiary_type', $role)->where('beneficiary_id', $distributor?->id ?? $master?->id ?? 0)->whereIn('status', ['ELIGIBLE', 'PENDING', 'UNDER_VERIFICATION'])->sum('amount'), 'unit' => 'INR'],
            ['key' => 'commission_credited', 'label' => 'Credited commission', 'value' => CommissionTransaction::where('beneficiary_type', $role)->where('beneficiary_id', $distributor?->id ?? $master?->id ?? 0)->where('status', 'CREDITED')->sum('amount'), 'unit' => 'INR'],
        ];

        return response()->json([
            'cards' => $cards,
            'charts' => [],
            'recent_activity' => [],
            'pending_approvals' => ['partners' => 0, 'applications' => 0, 'commission' => 0, 'payouts' => 0, 'tickets' => 0],
        ]);
    }

    private function chartsPayload(): array
    {
        $applications = Application::where('created_at', '>=', now()->subYear())->get();
        $charges = WalletTransaction::where('type', 'service_charge')->where('created_at', '>=', now()->subYear())->get();

        return [
            'applications' => $this->series($applications, 'created_at', 'monthly'),
            'revenue' => $this->series($charges, 'created_at', 'monthly', 'amount'),
            'status_distribution' => $applications->groupBy('status')->map(fn ($items) => $items->count())
                ->map(fn ($count, $status) => ['status' => $status, 'count' => $count])->values(),
            'partners' => Partner::withCount('applications')->orderByDesc('applications_count')->limit(10)->get()
                ->map(fn (Partner $p) => ['label' => $p->business_name, 'value' => $p->applications_count])->all(),
        ];
    }

    private function recentActivity(): array
    {
        return \App\Models\ActivityLog::query()
            ->orderByDesc('id')
            ->limit(10)
            ->get()
            ->map(fn ($log) => [
                'action' => $log->action,
                'module' => $log->module,
                'description' => $log->description,
                'created_at' => $log->created_at?->toIso8601String(),
            ])->all();
    }

    private function series($records, string $dateField, string $range, ?string $valueField = null): array
    {
        $format = match ($range) {
            'daily' => 'Y-m-d',
            'weekly' => 'Y-\WW',
            'monthly' => 'Y-m',
            'yearly' => 'Y',
            default => 'Y-m',
        };

        return $records
            ->groupBy(fn ($r) => $r->{$dateField}?->format($format))
            ->map(fn ($items, $label) => [
                'label' => $label,
                'value' => $valueField ? (float) $items->sum($valueField) : $items->count(),
            ])
            ->sortBy('label')
            ->values()
            ->all();
    }
}
