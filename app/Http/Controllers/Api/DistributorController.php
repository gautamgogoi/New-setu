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
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DistributorController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $query = Distributor::query();

        $query = $this->applyScope($request, $query);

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

        $distributor = $this->findScopedDistributor($request, $id);

        $network = $this->networkMembers($distributor->id, 'distributor');

        $commission = CommissionTransaction::where('beneficiary_type', 'distributor')
            ->where('beneficiary_id', $distributor->id)
            ->get(['amount', 'status']);

        $payouts = CommissionPayout::where('beneficiary_type', 'distributor')
            ->where('beneficiary_id', $distributor->id)
            ->latest()
            ->get();

        return $this->ok([
            'distributor' => $distributor,
            'network' => $network,
            'team_performance' => $this->aggregateTeamPerformance($network),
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

        // Registering a distributor is a back-office decision. A Master
        // Distributor raises an onboarding application instead.
        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can register a distributor.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['required', 'email', 'max:180'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'master_distributor_id' => ['required', 'integer', 'exists:master_distributors,id'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $distributor = DB::transaction(function () use ($data, $request) {
            $user = User::where('email', $data['email'])->first();
            $temporaryPassword = null;

            if ($user && ! $user->hasRole('distributor')) {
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
                    'role_id' => Role::where('slug', 'distributor')->value('id'),
                ]);
            }

            if (! $user->role_id) {
                abort(422, 'The distributor role is not configured.');
            }

            $existingOwner = Distributor::where('user_id', $user->id)->exists();
            if ($existingOwner) {
                abort(422, 'This account is already linked to a distributor record.');
            }

            $distributor = Distributor::create([
                'user_id' => $user->id,
                'master_distributor_id' => $data['master_distributor_id'] ?? null,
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

            $this->audit($request, 'distributor.create', Distributor::class, $distributor->id, 'Distributor created: '.$distributor->name, [], $distributor->toArray());

            return ['record' => $distributor, 'temporary_password' => $temporaryPassword];
        });

        return $this->ok([
            'distributor' => $distributor['record'],
            'temporary_password' => $distributor['temporary_password'],
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.edit');

        $this->authorizeRoles($request, ['super_admin', 'admin_staff'], 'Only the back office can edit a distributor.');

        $distributor = $this->findScopedDistributor($request, $id);

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:180'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'master_distributor_id' => ['nullable', 'integer', 'exists:master_distributors,id'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:pending,approved,rejected,suspended'],
        ]);

        $before = $distributor->only(array_keys($data));

        $distributor->fill($data)->save();

        $this->audit($request, 'distributor.update', Distributor::class, $distributor->id, 'Distributor updated: '.$distributor->name, $before, $distributor->fresh()->toArray());

        return $this->ok($distributor->fresh());
    }

    public function storeMember(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.assign');

        $distributor = $this->findScopedDistributor($request, $id);

        $data = $request->validate([
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'field_agent_id' => ['nullable', 'integer', 'exists:field_agents,id'],
        ]);

        if (empty($data['partner_id']) && empty($data['field_agent_id'])) {
            return $this->fail(
                'Either partner_id or field_agent_id is required.',
                422,
                ['member' => ['Either partner_id or field_agent_id is required.']]
            );
        }

        $member = DB::transaction(function () use ($distributor, $data, $request) {
            if (! empty($data['partner_id'])) {
                $member = Partner::findOrFail($data['partner_id']);
                $memberType = 'partner';

                NetworkAssignment::updateOrCreate(
                    ['member_type' => $memberType, 'member_id' => $member->id, 'parent_type' => 'distributor', 'parent_id' => $distributor->id],
                    ['assigned_at' => now(), 'assigned_by' => $request->user()->id]
                );

                $member->distributor_id = $distributor->id;
                $member->save();
            } else {
                $member = FieldAgent::findOrFail($data['field_agent_id']);
                $memberType = 'field_agent';

                NetworkAssignment::updateOrCreate(
                    ['member_type' => $memberType, 'member_id' => $member->id, 'parent_type' => 'distributor', 'parent_id' => $distributor->id],
                    ['assigned_at' => now(), 'assigned_by' => $request->user()->id]
                );

                $member->distributor_id = $distributor->id;
                $member->save();
            }

            $this->audit($request, 'distributor.member.assign', Distributor::class, $distributor->id, 'Member assigned to distributor '.$distributor->name, [], [
                'member_type' => $memberType,
                'member_id' => $member->id,
            ]);

            return $member;
        });

        return $this->ok($member, 201);
    }

    public function teamPerformance(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $distributor = $this->findScopedDistributor($request, $id);

        $network = $this->networkMembers($distributor->id, 'distributor');

        return $this->ok($this->aggregateTeamPerformance($network));
    }

    /**
     * Restrict the query to the distributors the current user may read.
     *
     * A Master Distributor only ever sees the distributors of its own
     * network and a Distributor only ever sees itself.
     */
    protected function applyScope(Request $request, $query)
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'finance_manager', 'relationship_manager')) {
            return $query;
        }

        if ($user->hasRole('master_distributor')) {
            $master = MasterDistributor::where('user_id', $user->id)->first();

            if (! $master) {
                return $query->whereRaw('1 = 0');
            }

            return $query->where('master_distributor_id', $master->id);
        }

        if ($user->hasRole('distributor')) {
            $distributor = Distributor::where('user_id', $user->id)->first();

            if (! $distributor) {
                return $query->whereRaw('1 = 0');
            }

            return $query->where('id', $distributor->id);
        }

        return $query;
    }

    protected function findScopedDistributor(Request $request, int $id): Distributor
    {
        return $this->applyScope($request, Distributor::query())->findOrFail($id);
    }

    /**
     * Members (partners / field agents) attached to a distributor or master distributor.
     */
    protected function networkMembers(int $parentId, string $parentType): array
    {
        $assignments = NetworkAssignment::where('parent_type', $parentType)
            ->where('parent_id', $parentId)
            ->get();

        $partners = Partner::whereIn('id', $assignments->where('member_type', 'partner')->pluck('member_id'))->get();
        $agents = FieldAgent::whereIn('id', $assignments->where('member_type', 'field_agent')->pluck('member_id'))->get();

        return [
            'partners' => $partners,
            'field_agents' => $agents,
            'partners_count' => $partners->count(),
            'field_agents_count' => $agents->count(),
        ];
    }

    protected function aggregateTeamPerformance(array $network): array
    {
        $partnerIds = $network['partners']->pluck('id');

        $applications = Application::whereIn('partner_id', $partnerIds)->get();

        $commission = CommissionTransaction::whereIn('beneficiary_id', $partnerIds)
            ->where('beneficiary_type', 'partner')
            ->get(['amount', 'status']);

        return [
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
