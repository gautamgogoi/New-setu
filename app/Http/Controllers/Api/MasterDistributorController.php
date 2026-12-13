<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\CommissionPayout;
use App\Models\CommissionTransaction;
use App\Models\Distributor;
use App\Models\FieldAgent;
use App\Models\MasterDistributor;
use App\Models\Role;
use App\Models\User;
use App\Models\NetworkAssignment;
use App\Models\Partner;
use App\Support\CodeGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MasterDistributorController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        // The registry of Master Distributors is a back-office view.
        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can list every Master Distributor.');

        $query = MasterDistributor::query();

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('mobile', 'like', '%'.$search.'%')
                ->orWhere('email', 'like', '%'.$search.'%'));
        }

        $query->orderByDesc('id');

        return $this->paginated($query->paginate($this->perPage($request)));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can read a Master Distributor record.');

        $master = MasterDistributor::findOrFail($id);

        $network = $this->networkMembers($master->id);

        $commission = CommissionTransaction::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id)
            ->get(['amount', 'status']);

        $payouts = CommissionPayout::where('beneficiary_type', 'master_distributor')
            ->where('beneficiary_id', $master->id)
            ->latest()
            ->get();

        return $this->ok([
            'master_distributor' => $master,
            'network' => $network,
            'team_performance' => $this->teamPerformance($network),
            'commission' => [
                'total' => $this->money($commission->sum('amount')),
                'credited' => $this->money($commission->whereIn('status', ['CREDITED', 'credited', 'approved'])->sum('amount')),
                'transactions_count' => $commission->count(),
            ],
            'payouts' => $payouts,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.create');

        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can register a Master Distributor.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['required', 'email', 'max:180'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $master = DB::transaction(function () use ($data, $request) {
            $user = User::where('email', $data['email'])->first();
            $temporaryPassword = null;

            if ($user && ! $user->hasRole('master_distributor')) {
                abort(422, 'This email is already registered with a different account role.');
            }

            if (! $user) {
                $temporaryPassword = Str::password(14);
                $user = User::create([
                    'uid' => 'SS-USR-'.Str::upper(Str::random(10)),
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'mobile' => $data['mobile'] ?? null,
                    'password' => $temporaryPassword,
                    'status' => 'pending',
                    'role_id' => Role::where('slug', 'master_distributor')->value('id'),
                ]);
            }

            if (! $user->role_id) {
                abort(422, 'The master distributor role is not configured.');
            }

            $existingOwner = MasterDistributor::where('user_id', $user->id)->exists();
            if ($existingOwner) {
                abort(422, 'This account is already linked to a master distributor record.');
            }

            $master = MasterDistributor::create([
                'user_id' => $user->id,
                'master_distributor_code' => CodeGenerator::next('master_distributors', 'master_distributor_code', 'SS-MD'),
                'name' => $data['name'],
                'mobile' => $data['mobile'] ?? null,
                'email' => $data['email'] ?? null,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
                'bank_name' => $data['bank_name'] ?? null,
                'bank_account_number' => $data['bank_account_number'] ?? null,
                'bank_ifsc' => $data['bank_ifsc'] ?? null,
                'status' => 'pending',
            ]);

            $this->audit($request, 'master_distributor.create', MasterDistributor::class, $master->id, 'Master distributor created: '.$master->name, [], $master->toArray());

            return ['record' => $master, 'temporary_password' => $temporaryPassword];
        });

        return $this->ok([
            'master_distributor' => $master['record'],
            'temporary_password' => $master['temporary_password'],
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.edit');

        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can edit a Master Distributor.');

        $master = MasterDistributor::findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:180'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:pending,approved,rejected,suspended'],
        ]);

        $before = $master->only(array_keys($data));

        $master->fill($data)->save();

        $this->audit($request, 'master_distributor.update', MasterDistributor::class, $master->id, 'Master distributor updated: '.$master->name, $before, $master->fresh()->toArray());

        return $this->ok($master->fresh());
    }

    public function network(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can read the network of a Master Distributor.');

        $master = MasterDistributor::findOrFail($id);

        return $this->ok($this->networkMembers($master->id));
    }

    /**
     * The full network under a master distributor: distributors, partners and agents.
     */
    protected function networkMembers(int $masterId): array
    {
        $distributors = Distributor::where('master_distributor_id', $masterId)->get();

        $assignments = NetworkAssignment::where('parent_type', 'master_distributor')
            ->where('parent_id', $masterId)
            ->get();

        $partners = Partner::whereIn('id', $assignments->where('member_type', 'partner')->pluck('member_id'))->get();
        $agents = FieldAgent::whereIn('id', $assignments->where('member_type', 'field_agent')->pluck('member_id'))->get();

        // Partners and agents that roll up through the distributors of this master.
        $distributorIds = $distributors->pluck('id');

        $distributorAssignments = NetworkAssignment::where('parent_type', 'distributor')
            ->whereIn('parent_id', $distributorIds)
            ->get();

        $partners = $partners->merge(Partner::whereIn('id', $distributorAssignments->where('member_type', 'partner')->pluck('member_id'))->get())->unique('id')->values();
        $agents = $agents->merge(FieldAgent::whereIn('id', $distributorAssignments->where('member_type', 'field_agent')->pluck('member_id'))->get())->unique('id')->values();

        return [
            'distributors' => $distributors,
            'partners' => $partners,
            'field_agents' => $agents,
            'distributors_count' => $distributors->count(),
            'partners_count' => $partners->count(),
            'field_agents_count' => $agents->count(),
        ];
    }

    protected function teamPerformance(array $network): array
    {
        $partnerIds = $network['partners']->pluck('id');

        $applications = Application::whereIn('partner_id', $partnerIds)->get();

        $commission = CommissionTransaction::whereIn('beneficiary_id', $partnerIds)
            ->where('beneficiary_type', 'partner')
            ->get(['amount', 'status']);

        return [
            'distributors_count' => $network['distributors_count'],
            'partners_count' => $network['partners_count'],
            'field_agents_count' => $network['field_agents_count'],
            'applications_total' => $applications->count(),
            'applications_completed' => $applications->whereIn('status', ['COMPLETED', 'completed', 'APPROVED', 'approved'])->count(),
            'service_charge_total' => $this->money($applications->sum('service_charge')),
            'commission_total' => $this->money($commission->sum('amount')),
            'commission_credited' => $this->money($commission->whereIn('status', ['CREDITED', 'credited', 'approved'])->sum('amount')),
        ];
    }
}
