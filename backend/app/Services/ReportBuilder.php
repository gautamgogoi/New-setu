<?php

namespace App\Services;

use App\Models\Partner;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportBuilder
{
    /**
     * Report types supported by the API.
     *
     * @var array<int, string>
     */
    public const TYPES = [
        'partners',
        'applications',
        'service-charges',
        'wallet',
        'commission',
        'payouts',
        'disbursements',
        'rm-workload',
        'agents',
        'tickets',
    ];

    /**
     * Report types a Retail Partner is allowed to see.
     *
     * These are the reports that describe the partner's own book of business.
     * Network wide reports stay with the back office.
     *
     * @var array<int, string>
     */
    public const PARTNER_TYPES = [
        'applications',
        'service-charges',
        'wallet',
        'commission',
        'payouts',
        'disbursements',
        'tickets',
    ];

    /**
     * Human readable titles.
     *
     * @var array<string, string>
     */
    public const TITLES = [
        'partners' => 'Partner Network Report',
        'applications' => 'Applications Report',
        'service-charges' => 'Service Charges Report',
        'wallet' => 'Wallet Transactions Report',
        'commission' => 'Commission Report',
        'payouts' => 'Commission Payouts Report',
        'disbursements' => 'Loan Disbursements Report',
        'rm-workload' => 'Relationship Manager Workload Report',
        'agents' => 'Field Agents Report',
        'tickets' => 'Support Tickets Report',
    ];

    /**
     * Build a report from the live ledger tables.
     *
     * @return array{type:string, columns:array<int, array{key:string,label:string,type?:string}>, rows:array<int, array<string, mixed>>, totals:array<string, mixed>}
     */
    public function build(string $type, Request $request): array
    {
        $partnerId = $this->partnerScope($request);

        if ($partnerId !== null) {
            // A scoped reader can never widen their own scope by sending a
            // partner_id of their choosing, so the filter is dropped and the
            // session derived partner id is the only one that applies.
            $request->request->remove('partner_id');
        }

        return match ($type) {
            'partners' => $this->partners($request, $partnerId),
            'applications' => $this->applications($request, $partnerId),
            'service-charges' => $this->serviceCharges($request, $partnerId),
            'wallet' => $this->wallet($request, $partnerId),
            'commission' => $this->commission($request, $partnerId),
            'payouts' => $this->payouts($request, $partnerId),
            'disbursements' => $this->disbursements($request, $partnerId),
            'rm-workload' => $this->rmWorkload($request, $partnerId),
            'agents' => $this->agents($request, $partnerId),
            'tickets' => $this->tickets($request, $partnerId),
            default => abort(404, 'Unknown report type: '.$type),
        };
    }

    public function partnerScope(Request $request): ?int
    {
        $user = $request->user();

        if (! $user) {
            return null;
        }

        if ($user->hasRole('super_admin', 'admin_staff', 'finance_manager', 'relationship_manager', 'master_distributor', 'distributor', 'field_agent')) {
            return null;
        }

        $partner = Partner::where('user_id', $user->id)->first();

        return $partner ? (int) $partner->id : null;
    }

    private function partners(Request $request, ?int $partnerId): array
    {
        $query = DB::table('partners')
            ->select([
                'partners.id',
                'partners.partner_code',
                'partners.business_name',
                'partners.owner_name',
                'partners.mobile',
                'partners.state',
                'partners.district',
                'partners.kyc_status',
                'partners.bank_status',
                'partners.status',
                'partners.created_at',
            ])
            ->orderBy('partners.id');

        $this->applyDateRange($query, $request, 'partners.created_at');

        if ($request->filled('state')) {
            $query->where('partners.state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('partners.district', $request->input('district'));
        }

        if ($request->filled('partner_id')) {
            $query->where('partners.id', $request->input('partner_id'));
        } elseif ($partnerId !== null) {
            $query->where('partners.id', $partnerId);
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        return [
            'type' => 'partners',
            'columns' => [
                ['key' => 'partner_code', 'label' => 'Partner Code'],
                ['key' => 'business_name', 'label' => 'Business Name'],
                ['key' => 'owner_name', 'label' => 'Owner Name'],
                ['key' => 'mobile', 'label' => 'Mobile'],
                ['key' => 'state', 'label' => 'State'],
                ['key' => 'district', 'label' => 'District'],
                ['key' => 'kyc_status', 'label' => 'KYC Status'],
                ['key' => 'bank_status', 'label' => 'Bank Status'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'created_at', 'label' => 'Created At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'approved' => count(array_filter($rows, fn ($r) => $r['status'] === 'approved')),
                'pending' => count(array_filter($rows, fn ($r) => $r['status'] === 'pending')),
            ],
        ];
    }

    private function applications(Request $request, ?int $partnerId): array
    {
        $query = DB::table('applications')
            ->leftJoin('customers', 'customers.id', '=', 'applications.customer_id')
            ->leftJoin('services', 'services.id', '=', 'applications.service_id')
            ->leftJoin('partners', 'partners.id', '=', 'applications.partner_id')
            ->select([
                'applications.application_code',
                'applications.status',
                'applications.service_charge',
                'applications.customer_price',
                'applications.submitted_at',
                'applications.created_at',
                'customers.name as customer_name',
                'customers.state',
                'customers.district',
                'services.name as service_name',
                'partners.partner_code',
            ])
            ->orderBy('applications.id');

        $this->applyDateRange($query, $request, 'applications.created_at');

        if ($request->filled('state')) {
            $query->where('customers.state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('customers.district', $request->input('district'));
        }

        if ($request->filled('service_id')) {
            $query->where('applications.service_id', $request->input('service_id'));
        }

        if ($request->filled('rm_id')) {
            $query->where('applications.assigned_rm_id', $request->input('rm_id'));
        }

        if ($request->filled('agent_id')) {
            $query->where('applications.field_agent_id', $request->input('agent_id'));
        }

        if ($request->filled('partner_id')) {
            $query->where('applications.partner_id', $request->input('partner_id'));
        } elseif ($partnerId !== null) {
            $query->where('applications.partner_id', $partnerId);
        }

        if ($request->filled('status')) {
            $query->where('applications.status', $request->input('status'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        return [
            'type' => 'applications',
            'columns' => [
                ['key' => 'application_code', 'label' => 'Application Code'],
                ['key' => 'customer_name', 'label' => 'Customer'],
                ['key' => 'service_name', 'label' => 'Service'],
                ['key' => 'partner_code', 'label' => 'Partner'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'service_charge', 'label' => 'Service Charge', 'type' => 'decimal'],
                ['key' => 'customer_price', 'label' => 'Customer Price', 'type' => 'decimal'],
                ['key' => 'submitted_at', 'label' => 'Submitted At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'service_charge' => $this->sum($rows, 'service_charge'),
                'customer_price' => $this->sum($rows, 'customer_price'),
            ],
        ];
    }

    private function serviceCharges(Request $request, ?int $partnerId): array
    {
        $query = DB::table('applications')
            ->leftJoin('services', 'services.id', '=', 'applications.service_id')
            ->leftJoin('partners', 'partners.id', '=', 'applications.partner_id')
            ->select([
                'services.name as service_name',
                'applications.partner_id',
                'applications.customer_price',
                'applications.service_charge',
                'applications.created_at',
            ]);

        $this->applyDateRange($query, $request, 'applications.created_at');

        if ($request->filled('service_id')) {
            $query->where('applications.service_id', $request->input('service_id'));
        }

        if ($request->filled('partner_id')) {
            $query->where('applications.partner_id', $request->input('partner_id'));
        } elseif ($partnerId !== null) {
            $query->where('applications.partner_id', $partnerId);
        }

        if ($request->filled('rm_id')) {
            $query->where('applications.assigned_rm_id', $request->input('rm_id'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        $grouped = [];
        foreach ($rows as $row) {
            $key = $row['service_name'] ?? 'Unassigned service';
            if (! isset($grouped[$key])) {
                $grouped[$key] = [
                    'service_name' => $key,
                    'applications_count' => 0,
                    'service_charge' => '0.00',
                    'customer_price' => '0.00',
                ];
            }

            $grouped[$key]['applications_count']++;
            $grouped[$key]['service_charge'] = $this->addDecimals($grouped[$key]['service_charge'], $row['service_charge']);
            $grouped[$key]['customer_price'] = $this->addDecimals($grouped[$key]['customer_price'], $row['customer_price']);
        }

        $groupedRows = array_values($grouped);
        foreach ($groupedRows as &$row) {
            $row['margin'] = $this->subtractDecimals($row['customer_price'], $row['service_charge']);
        }
        unset($row);

        return [
            'type' => 'service-charges',
            'columns' => [
                ['key' => 'service_name', 'label' => 'Service'],
                ['key' => 'applications_count', 'label' => 'Applications', 'type' => 'number'],
                ['key' => 'service_charge', 'label' => 'Service Charge', 'type' => 'decimal'],
                ['key' => 'customer_price', 'label' => 'Customer Price', 'type' => 'decimal'],
                ['key' => 'margin', 'label' => 'Margin', 'type' => 'decimal'],
            ],
            'rows' => $groupedRows,
            'totals' => [
                'count' => count($rows),
                'applications_count' => count($rows),
                'service_charge' => $this->sum($groupedRows, 'service_charge'),
                'customer_price' => $this->sum($groupedRows, 'customer_price'),
                'margin' => $this->sum($groupedRows, 'margin'),
            ],
        ];
    }

    private function wallet(Request $request, ?int $partnerId): array
    {
        $query = DB::table('wallet_transactions')
            ->leftJoin('wallets', 'wallets.id', '=', 'wallet_transactions.wallet_id')
            ->select([
                'wallet_transactions.transaction_no',
                'wallet_transactions.direction',
                'wallet_transactions.type',
                'wallet_transactions.amount',
                'wallet_transactions.balance_after',
                'wallet_transactions.status',
                'wallet_transactions.reference_type',
                'wallet_transactions.reference_id',
                'wallet_transactions.created_at',
                'wallets.owner_type',
                'wallets.owner_id',
            ])
            ->orderBy('wallet_transactions.id');

        $this->applyDateRange($query, $request, 'wallet_transactions.created_at');

        if ($request->filled('status')) {
            $query->where('wallet_transactions.status', $request->input('status'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        if ($partnerId !== null) {
            $rows = array_values(array_filter($rows, fn ($row) => $row['owner_type'] === 'partner' && (int) $row['owner_id'] === $partnerId));
        }

        $credit = '0.00';
        $debit = '0.00';
        foreach ($rows as $row) {
            if ($row['direction'] === 'credit') {
                $credit = $this->addDecimals($credit, $row['amount']);
            } else {
                $debit = $this->addDecimals($debit, $row['amount']);
            }
        }

        return [
            'type' => 'wallet',
            'columns' => [
                ['key' => 'transaction_no', 'label' => 'Transaction No'],
                ['key' => 'direction', 'label' => 'Direction'],
                ['key' => 'type', 'label' => 'Type'],
                ['key' => 'amount', 'label' => 'Amount', 'type' => 'decimal'],
                ['key' => 'balance_after', 'label' => 'Balance After', 'type' => 'decimal'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'owner_type', 'label' => 'Owner Type'],
                ['key' => 'owner_id', 'label' => 'Owner ID', 'type' => 'number'],
                ['key' => 'created_at', 'label' => 'Created At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'credit' => $credit,
                'debit' => $debit,
                'net' => $this->subtractDecimals($credit, $debit),
            ],
        ];
    }

    private function commission(Request $request, ?int $partnerId): array
    {
        $query = DB::table('commission_transactions')
            ->leftJoin('applications', 'applications.id', '=', 'commission_transactions.application_id')
            ->leftJoin('partners', 'partners.id', '=', 'applications.partner_id')
            ->select([
                'commission_transactions.commission_no',
                'commission_transactions.beneficiary_type',
                'commission_transactions.beneficiary_id',
                'commission_transactions.base_amount',
                'commission_transactions.rate',
                'commission_transactions.amount',
                'commission_transactions.basis',
                'commission_transactions.status',
                'commission_transactions.created_at',
                'applications.application_code',
                'partners.partner_code',
            ])
            ->orderBy('commission_transactions.id');

        $this->applyDateRange($query, $request, 'commission_transactions.created_at');

        if ($request->filled('status')) {
            $query->where('commission_transactions.status', $request->input('status'));
        }

        if ($request->filled('partner_id')) {
            $query->where('applications.partner_id', $request->input('partner_id'));
        } elseif ($partnerId !== null) {
            $query->where('applications.partner_id', $partnerId);
        }

        if ($request->filled('service_id')) {
            $query->where('applications.service_id', $request->input('service_id'));
        }

        if ($request->filled('rm_id')) {
            $query->where('applications.assigned_rm_id', $request->input('rm_id'));
        }

        if ($request->filled('agent_id')) {
            $query->where('applications.field_agent_id', $request->input('agent_id'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        return [
            'type' => 'commission',
            'columns' => [
                ['key' => 'commission_no', 'label' => 'Commission No'],
                ['key' => 'application_code', 'label' => 'Application'],
                ['key' => 'partner_code', 'label' => 'Partner'],
                ['key' => 'beneficiary_type', 'label' => 'Beneficiary Type'],
                ['key' => 'beneficiary_id', 'label' => 'Beneficiary ID', 'type' => 'number'],
                ['key' => 'base_amount', 'label' => 'Base Amount', 'type' => 'decimal'],
                ['key' => 'rate', 'label' => 'Rate', 'type' => 'decimal'],
                ['key' => 'amount', 'label' => 'Commission Amount', 'type' => 'decimal'],
                ['key' => 'basis', 'label' => 'Basis'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'created_at', 'label' => 'Created At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'base_amount' => $this->sum($rows, 'base_amount'),
                'amount' => $this->sum($rows, 'amount'),
            ],
        ];
    }

    private function payouts(Request $request, ?int $partnerId): array
    {
        $query = DB::table('commission_payouts')
            ->leftJoin('wallets', 'wallets.id', '=', 'commission_payouts.wallet_id')
            ->select([
                'commission_payouts.payout_no',
                'commission_payouts.beneficiary_type',
                'commission_payouts.beneficiary_id',
                'commission_payouts.amount',
                'commission_payouts.bank_name',
                'commission_payouts.status',
                'commission_payouts.payment_reference',
                'commission_payouts.approved_at',
                'commission_payouts.paid_at',
                'commission_payouts.created_at',
                'wallets.owner_type',
                'wallets.owner_id',
            ])
            ->orderBy('commission_payouts.id');

        $this->applyDateRange($query, $request, 'commission_payouts.created_at');

        if ($request->filled('status')) {
            $query->where('commission_payouts.status', $request->input('status'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        if ($partnerId !== null) {
            $rows = array_values(array_filter($rows, fn ($row) => $row['owner_type'] === 'partner' && (int) $row['owner_id'] === $partnerId));
        }

        $paid = '0.00';
        foreach ($rows as $row) {
            if ($row['status'] === 'paid') {
                $paid = $this->addDecimals($paid, $row['amount']);
            }
        }

        return [
            'type' => 'payouts',
            'columns' => [
                ['key' => 'payout_no', 'label' => 'Payout No'],
                ['key' => 'beneficiary_type', 'label' => 'Beneficiary Type'],
                ['key' => 'beneficiary_id', 'label' => 'Beneficiary ID', 'type' => 'number'],
                ['key' => 'amount', 'label' => 'Amount', 'type' => 'decimal'],
                ['key' => 'bank_name', 'label' => 'Bank'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'payment_reference', 'label' => 'Payment Reference'],
                ['key' => 'approved_at', 'label' => 'Approved At', 'type' => 'date'],
                ['key' => 'paid_at', 'label' => 'Paid At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'amount' => $this->sum($rows, 'amount'),
                'paid_amount' => $paid,
            ],
        ];
    }

    private function disbursements(Request $request, ?int $partnerId): array
    {
        $query = DB::table('loan_disbursements')
            ->leftJoin('applications', 'applications.id', '=', 'loan_disbursements.application_id')
            ->leftJoin('partners', 'partners.id', '=', 'loan_disbursements.partner_id')
            ->select([
                'loan_disbursements.id',
                'loan_disbursements.requested_amount',
                'loan_disbursements.sanctioned_amount',
                'loan_disbursements.actual_disbursed_amount',
                'loan_disbursements.bank_lender',
                'loan_disbursements.disbursement_date',
                'loan_disbursements.verification_status',
                'loan_disbursements.transaction_reference',
                'loan_disbursements.created_at',
                'applications.application_code',
                'applications.customer_id',
                'applications.service_id',
                'applications.assigned_rm_id',
                'applications.field_agent_id',
                'partners.partner_code',
            ])
            ->orderBy('loan_disbursements.id');

        $this->applyDateRange($query, $request, 'loan_disbursements.created_at');

        if ($request->filled('status')) {
            $query->where('loan_disbursements.verification_status', $request->input('status'));
        }

        if ($request->filled('partner_id')) {
            $query->where('loan_disbursements.partner_id', $request->input('partner_id'));
        } elseif ($partnerId !== null) {
            $query->where('loan_disbursements.partner_id', $partnerId);
        }

        if ($request->filled('service_id')) {
            $query->where('applications.service_id', $request->input('service_id'));
        }

        if ($request->filled('rm_id')) {
            $query->where('applications.assigned_rm_id', $request->input('rm_id'));
        }

        if ($request->filled('agent_id')) {
            $query->where('applications.field_agent_id', $request->input('agent_id'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        return [
            'type' => 'disbursements',
            'columns' => [
                ['key' => 'application_code', 'label' => 'Application'],
                ['key' => 'partner_code', 'label' => 'Partner'],
                ['key' => 'requested_amount', 'label' => 'Requested Amount', 'type' => 'decimal'],
                ['key' => 'sanctioned_amount', 'label' => 'Sanctioned Amount', 'type' => 'decimal'],
                ['key' => 'actual_disbursed_amount', 'label' => 'Disbursed Amount', 'type' => 'decimal'],
                ['key' => 'bank_lender', 'label' => 'Bank / Lender'],
                ['key' => 'transaction_reference', 'label' => 'Reference'],
                ['key' => 'disbursement_date', 'label' => 'Disbursement Date', 'type' => 'date'],
                ['key' => 'verification_status', 'label' => 'Verification Status'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'requested_amount' => $this->sum($rows, 'requested_amount'),
                'sanctioned_amount' => $this->sum($rows, 'sanctioned_amount'),
                'actual_disbursed_amount' => $this->sum($rows, 'actual_disbursed_amount'),
            ],
        ];
    }

    private function rmWorkload(Request $request, ?int $partnerId): array
    {
        $query = DB::table('relationship_managers')
            ->leftJoin('users', 'users.id', '=', 'relationship_managers.user_id')
            ->leftJoin('applications', 'applications.assigned_rm_id', '=', 'relationship_managers.id')
            ->select([
                'relationship_managers.id',
                'relationship_managers.rm_code',
                'relationship_managers.workload_limit',
                'relationship_managers.status',
                'users.name as rm_name',
                'users.email',
                'users.state',
                'users.district',
                DB::raw('COUNT(applications.id) as total_applications'),
                DB::raw("SUM(CASE WHEN applications.status NOT IN ('COMPLETED','REJECTED','CLOSED') THEN 1 ELSE 0 END) as active_applications"),
                DB::raw("SUM(CASE WHEN applications.status = 'COMPLETED' THEN 1 ELSE 0 END) as completed_applications"),
            ])
            ->groupBy(
                'relationship_managers.id',
                'relationship_managers.rm_code',
                'relationship_managers.workload_limit',
                'relationship_managers.status',
                'users.name',
                'users.email',
                'users.state',
                'users.district'
            )
            ->orderBy('relationship_managers.id');

        if ($request->filled('rm_id')) {
            $query->where('relationship_managers.id', $request->input('rm_id'));
        }

        if ($request->filled('state')) {
            $query->where('users.state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('users.district', $request->input('district'));
        }

        if ($request->filled('status')) {
            $query->where('relationship_managers.status', $request->input('status'));
        }

        if ($request->filled('date_from') || $request->filled('date_to')) {
            $this->applyDateRange($query, $request, 'applications.created_at');
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        if ($partnerId !== null) {
            $rows = array_values(array_filter($rows, fn ($row) => $this->rmHasPartnerApplications((int) $row['id'], $partnerId)));
        }

        return [
            'type' => 'rm-workload',
            'columns' => [
                ['key' => 'rm_code', 'label' => 'RM Code'],
                ['key' => 'rm_name', 'label' => 'Name'],
                ['key' => 'email', 'label' => 'Email'],
                ['key' => 'state', 'label' => 'State'],
                ['key' => 'district', 'label' => 'District'],
                ['key' => 'total_applications', 'label' => 'Total Applications', 'type' => 'number'],
                ['key' => 'active_applications', 'label' => 'Active Applications', 'type' => 'number'],
                ['key' => 'completed_applications', 'label' => 'Completed Applications', 'type' => 'number'],
                ['key' => 'workload_limit', 'label' => 'Workload Limit', 'type' => 'number'],
                ['key' => 'status', 'label' => 'Status'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'total_applications' => $this->sum($rows, 'total_applications'),
                'active_applications' => $this->sum($rows, 'active_applications'),
                'completed_applications' => $this->sum($rows, 'completed_applications'),
            ],
        ];
    }

    private function rmHasPartnerApplications(int $rmId, int $partnerId): bool
    {
        return DB::table('applications')
            ->where('assigned_rm_id', $rmId)
            ->where('partner_id', $partnerId)
            ->exists();
    }

    private function agents(Request $request, ?int $partnerId): array
    {
        $query = DB::table('field_agents')
            ->leftJoin('users', 'users.id', '=', 'field_agents.user_id')
            ->select([
                'field_agents.id',
                'field_agents.agent_code',
                'field_agents.assigned_area',
                'field_agents.state',
                'field_agents.district',
                'field_agents.incentive_earned',
                'field_agents.status',
                'field_agents.created_at',
                'users.name as agent_name',
                'users.mobile',
                'users.email',
                DB::raw('(SELECT COUNT(*) FROM partners WHERE partners.field_agent_id = field_agents.id) as partners_count'),
                DB::raw('(SELECT COUNT(*) FROM applications WHERE applications.field_agent_id = field_agents.id) as applications_count'),
            ])
            ->orderBy('field_agents.id');

        $this->applyDateRange($query, $request, 'field_agents.created_at');

        if ($request->filled('agent_id')) {
            $query->where('field_agents.id', $request->input('agent_id'));
        }

        if ($request->filled('state')) {
            $query->where('field_agents.state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('field_agents.district', $request->input('district'));
        }

        if ($request->filled('status')) {
            $query->where('field_agents.status', $request->input('status'));
        }

        if ($request->filled('partner_id')) {
            $partnerId = (int) $request->input('partner_id');
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        if ($partnerId !== null) {
            $rows = array_values(array_filter($rows, fn ($row) => $this->agentServesPartner((int) $row['id'], $partnerId)));
        }

        return [
            'type' => 'agents',
            'columns' => [
                ['key' => 'agent_code', 'label' => 'Agent Code'],
                ['key' => 'agent_name', 'label' => 'Name'],
                ['key' => 'mobile', 'label' => 'Mobile'],
                ['key' => 'email', 'label' => 'Email'],
                ['key' => 'assigned_area', 'label' => 'Assigned Area'],
                ['key' => 'state', 'label' => 'State'],
                ['key' => 'district', 'label' => 'District'],
                ['key' => 'partners_count', 'label' => 'Partners', 'type' => 'number'],
                ['key' => 'applications_count', 'label' => 'Applications', 'type' => 'number'],
                ['key' => 'incentive_earned', 'label' => 'Incentive Earned', 'type' => 'decimal'],
                ['key' => 'status', 'label' => 'Status'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'partners_count' => $this->sum($rows, 'partners_count'),
                'applications_count' => $this->sum($rows, 'applications_count'),
                'incentive_earned' => $this->sum($rows, 'incentive_earned'),
            ],
        ];
    }

    private function agentServesPartner(int $agentId, int $partnerId): bool
    {
        return DB::table('partners')
            ->where('field_agent_id', $agentId)
            ->where('id', $partnerId)
            ->exists();
    }

    private function tickets(Request $request, ?int $partnerId): array
    {
        $query = DB::table('support_tickets')
            ->leftJoin('users', 'users.id', '=', 'support_tickets.assigned_to')
            ->select([
                'support_tickets.id',
                'support_tickets.ticket_no',
                'support_tickets.subject',
                'support_tickets.category',
                'support_tickets.priority',
                'support_tickets.status',
                'support_tickets.requester_type',
                'support_tickets.assigned_to',
                'support_tickets.created_at',
                'support_tickets.closed_at',
                'users.name as assigned_to_name',
            ])
            ->orderBy('support_tickets.id');

        $this->applyDateRange($query, $request, 'support_tickets.created_at');

        if ($request->filled('status')) {
            $query->where('support_tickets.status', $request->input('status'));
        }

        $rows = $query->get()->map(fn ($row) => (array) $row)->all();

        return [
            'type' => 'tickets',
            'columns' => [
                ['key' => 'ticket_no', 'label' => 'Ticket No'],
                ['key' => 'subject', 'label' => 'Subject'],
                ['key' => 'category', 'label' => 'Category'],
                ['key' => 'priority', 'label' => 'Priority'],
                ['key' => 'status', 'label' => 'Status'],
                ['key' => 'assigned_to_name', 'label' => 'Assigned To'],
                ['key' => 'created_at', 'label' => 'Created At', 'type' => 'date'],
                ['key' => 'closed_at', 'label' => 'Closed At', 'type' => 'date'],
            ],
            'rows' => $rows,
            'totals' => [
                'count' => count($rows),
                'open' => count(array_filter($rows, fn ($r) => $r['status'] === 'OPEN')),
                'resolved' => count(array_filter($rows, fn ($r) => $r['status'] === 'RESOLVED')),
                'closed' => count(array_filter($rows, fn ($r) => $r['status'] === 'CLOSED')),
            ],
        ];
    }

    private function applyDateRange(Builder $query, Request $request, string $column): void
    {
        if ($request->filled('date_from')) {
            $query->where($column, '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->where($column, '<=', $request->input('date_to'));
        }
    }

    private function sum(array $rows, string $key): string
    {
        $total = '0.00';

        foreach ($rows as $row) {
            if (isset($row[$key]) && is_numeric($row[$key])) {
                $total = $this->addDecimals($total, $row[$key]);
            }
        }

        return $total;
    }

    /**
     * Add two decimal amounts without using floating point maths.
     */
    private function addDecimals(mixed $left, mixed $right): string
    {
        return bcadd((string) $this->decimal($left), (string) $this->decimal($right), 2);
    }

    private function subtractDecimals(mixed $left, mixed $right): string
    {
        return bcsub((string) $this->decimal($left), (string) $this->decimal($right), 2);
    }

    private function decimal(mixed $value): string
    {
        if ($value === null || $value === '' || ! is_numeric($value)) {
            return '0';
        }

        return (string) $value;
    }
}
