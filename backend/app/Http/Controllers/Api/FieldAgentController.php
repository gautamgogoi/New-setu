<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Centre;
use App\Models\CommissionTransaction;
use App\Models\FieldAgent;
use App\Models\FieldAgentVisit;
use App\Models\Partner;
use App\Models\Wallet;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FieldAgentController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $query = FieldAgent::query();

        // A field agent only ever reads its own record.
        if ($request->user()->hasRole('field_agent')) {
            $agent = FieldAgent::where('user_id', $request->user()->id)->first();

            $query->where('id', $agent?->id ?? 0);
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('agent_code', 'like', '%'.$search.'%')
                    ->orWhereIn('user_id', \App\Models\User::where('name', 'like', '%'.$search.'%')
                        ->orWhere('mobile', 'like', '%'.$search.'%')
                        ->orWhere('email', 'like', '%'.$search.'%')
                        ->pluck('id'));
            });
        }

        $query->orderByDesc('id');

        $paginator = $query->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(fn ($agent) => $this->withUser($agent))->all();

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

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $query = FieldAgent::query();

        // A field agent only ever reads its own record.
        if ($request->user()->hasRole('field_agent')) {
            $own = FieldAgent::where('user_id', $request->user()->id)->first();

            $query->where('id', $own?->id ?? 0);
        }

        $agent = $this->withUser($query->findOrFail($id));

        $partners = Partner::where('field_agent_id', $agent->id)->get();

        $centres = Centre::whereIn('partner_id', $partners->pluck('id'))->get();

        $visits = FieldAgentVisit::where('field_agent_id', $agent->id)->latest()->limit(50)->get();

        $commission = CommissionTransaction::where('beneficiary_type', 'field_agent')
            ->where('beneficiary_id', $agent->id)
            ->get(['amount', 'status']);

        $commissionWallet = Wallet::where('owner_type', 'field_agent')
            ->where('owner_id', $agent->id)
            ->where('wallet_type', 'commission')
            ->first();

        return $this->ok([
            'field_agent' => $agent,
            'assigned_partners' => $partners,
            'assigned_centres' => $centres,
            'visits' => $visits,
            'visits_count' => FieldAgentVisit::where('field_agent_id', $agent->id)->count(),
            'incentive_summary' => [
                'incentive_earned' => $this->money($agent->incentive_earned),
                'commission_total' => $this->money($commission->sum('amount')),
                'commission_credited' => $this->money($commission->whereIn('status', ['CREDITED', 'credited', 'approved'])->sum('amount')),
                'wallet_balance' => $this->money($commissionWallet?->balance),
            ],
            'commission' => $commission,
        ]);
    }

    public function storeVisit(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.create', ['field_agent']);

        $agent = FieldAgent::findOrFail($id);

        $data = $request->validate([
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'consent_given' => ['required', 'boolean'],
            'report' => ['nullable', 'string', 'max:5000'],
        ]);

        $visit = DB::transaction(function () use ($agent, $data, $request) {
            $visit = FieldAgentVisit::create([
                'field_agent_id' => $agent->id,
                'partner_id' => $data['partner_id'] ?? null,
                'check_in_at' => now(),
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'consent_given' => (bool) $data['consent_given'],
                'report' => $data['report'] ?? null,
                'status' => 'submitted',
            ]);

            $this->audit($request, 'field_agent.visit.create', FieldAgentVisit::class, $visit->id, 'Field agent visit recorded for agent '.$agent->agent_code, [], $visit->toArray());

            return $visit;
        });

        return $this->ok($visit, 201);
    }

    public function incentives(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.view');

        $agent = FieldAgent::findOrFail($id);

        $wallet = Wallet::where('owner_type', 'field_agent')
            ->where('owner_id', $agent->id)
            ->where('wallet_type', 'commission')
            ->first();

        $commission = CommissionTransaction::where('beneficiary_type', 'field_agent')
            ->where('beneficiary_id', $agent->id)
            ->get();

        return $this->ok([
            'field_agent_id' => $agent->id,
            'agent_code' => $agent->agent_code,
            'wallet' => $wallet,
            'wallet_balance' => $this->money($wallet?->balance),
            'incentive_earned' => $this->money($agent->incentive_earned),
            'commission_total' => $this->money($commission->sum('amount')),
            'commission_credited' => $this->money($commission->whereIn('status', ['CREDITED', 'credited', 'approved'])->sum('amount')),
            'commission_pending' => $this->money($commission->whereIn('status', ['ELIGIBLE', 'eligible', 'pending'])->sum('amount')),
            'transactions_count' => $commission->count(),
        ]);
    }

    public function commission(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.view');

        $agent = FieldAgent::findOrFail($id);

        $paginator = CommissionTransaction::where('beneficiary_type', 'field_agent')
            ->where('beneficiary_id', $agent->id)
            ->latest()
            ->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(fn ($tx) => [
            ...$tx->toArray(),
            'amount' => $this->money($tx->amount),
            'base_amount' => $this->money($tx->base_amount),
        ])->all();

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
}
