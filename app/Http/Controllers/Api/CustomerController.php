<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\CustomerIndexRequest;
use App\Http\Requests\StoreCustomerRequest;
use App\Http\Requests\UpdateCustomerRequest;
use App\Models\Application;
use App\Models\Customer;
use App\Models\CustomerConsent;
use App\Models\CustomerContact;
use App\Support\AuditLogger;
use App\Support\Masking;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    use ChecksPermissions;

    private const PER_PAGE = 20;

    public function index(CustomerIndexRequest $request): JsonResponse
    {
        $this->authorize($request, 'customers.view');

        $query = Customer::query();

        $this->applyScope($request, $query);
        $this->applyFilters($request, $query);

        $perPage = (int) ($request->input('per_page') ?: self::PER_PAGE);
        $page = $query->orderByDesc('id')->paginate($perPage);

        $page->setCollection($page->getCollection()->map(fn (Customer $c) => $this->mask($c)));

        return response()->json([
            'data' => $page->getCollection(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'customers.view');

        $customer = Customer::find($id);
        if (! $customer) {
            return response()->json(['message' => 'Customer not found.'], 404);
        }

        $this->ensureVisible($request, $customer);

        $consents = CustomerConsent::where('customer_id', $customer->id)->orderByDesc('id')->get();
        $applications = Application::where('customer_id', $customer->id)->orderByDesc('id')->get();
        $contacts = CustomerContact::where('customer_id', $customer->id)->orderByDesc('id')->get();

        return response()->json([
            'data' => array_merge($this->mask($customer)->toArray(), [
                'consent_history' => $consents,
                'applications' => $applications,
                'contacts' => $contacts,
            ]),
        ]);
    }

    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $this->authorize($request, 'customers.create');

        $data = $request->validated();

        // A partner can only attach a customer to their own centre. The
        // partner id is resolved from the session, never from the payload.
        $data['partner_id'] = $this->resolvePartnerId($request, $data['partner_id'] ?? null);

        $customer = DB::transaction(function () use ($data, $request) {
            $customer = new Customer();
            $customer->customer_code = $this->generateCustomerCode();
            $customer->fill($data);
            $customer->status = $data['status'] ?? 'active';
            $customer->save();

            AuditLogger::record(
                $request,
                'customer.create',
                Customer::class,
                $customer->id,
                null,
                $customer->only(['customer_code', 'name', 'mobile', 'state', 'district', 'partner_id', 'status'])
            );

            return $customer;
        });

        return response()->json(['message' => 'Customer created.', 'data' => $customer], 201);
    }

    public function update(UpdateCustomerRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'customers.edit');

        $customer = Customer::find($id);
        if (! $customer) {
            return response()->json(['message' => 'Customer not found.'], 404);
        }

        $this->ensureVisible($request, $customer);

        $old = $customer->only(['name', 'mobile', 'alternate_mobile', 'email', 'state', 'district', 'pincode', 'address', 'partner_id', 'status']);

        $data = $request->validated();

        // A partner can never move a customer to another centre.
        if (array_key_exists('partner_id', $data)) {
            $data['partner_id'] = $this->resolvePartnerId($request, $data['partner_id']);
        }

        $customer = DB::transaction(function () use ($customer, $old, $data, $request) {
            $customer->fill($data);
            $customer->save();

            AuditLogger::record(
                $request,
                'customer.update',
                Customer::class,
                $customer->id,
                $old,
                $customer->only(array_keys($old))
            );

            return $customer;
        });

        return response()->json(['message' => 'Customer updated.', 'data' => $customer]);
    }

    public function applications(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'customers.view');

        $customer = Customer::find($id);
        if (! $customer) {
            return response()->json(['message' => 'Customer not found.'], 404);
        }

        $this->ensureVisible($request, $customer);

        $query = Application::where('customer_id', $customer->id)->orderByDesc('id');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = (int) ($request->input('per_page') ?: self::PER_PAGE);
        $page = $query->paginate($perPage);

        return response()->json([
            'data' => $page->getCollection(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    /**
     * Resolve the partner id a customer may be attached to.
     *
     * Back office roles keep whatever they send. A partner role is always
     * pinned to their own partner id, so a partner can never attach a
     * customer to somebody else's centre.
     */
    private function resolvePartnerId(Request $request, ?int $requested): ?int
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager', 'master_distributor', 'distributor', 'field_agent')) {
            return $requested;
        }

        return $this->partnerIdFor($user);
    }

    /**
     * Limit a partner role to its own customers. Admins / RMs / field agents see all.
     */
    private function applyScope(Request $request, $query): void
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager', 'master_distributor', 'distributor', 'field_agent')) {
            return;
        }

        $partnerId = $this->partnerIdFor($user);
        if ($partnerId) {
            $query->where('partner_id', $partnerId);
        }
    }

    private function ensureVisible(Request $request, Customer $customer): void
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager', 'master_distributor', 'distributor', 'field_agent')) {
            return;
        }

        $partnerId = $this->partnerIdFor($user);

        if ($partnerId && (int) $customer->partner_id !== $partnerId) {
            abort(403, 'Forbidden: customer belongs to another partner.');
        }
    }

    private function partnerIdFor($user): ?int
    {
        $partner = \App\Models\Partner::where('user_id', $user->id)->first();

        return $partner ? (int) $partner->id : null;
    }

    private function applyFilters(CustomerIndexRequest $request, $query): void
    {
        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('mobile', 'like', "%{$search}%")
                    ->orWhere('alternate_mobile', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('customer_code', 'like', "%{$search}%");
            });
        }

        if ($request->filled('partner_id')) {
            $query->where('partner_id', $request->input('partner_id'));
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
    }

    private function mask(Customer $customer): Customer
    {
        $customer->pan_number = Masking::pan($customer->pan_number);
        $customer->aadhaar_last4 = Masking::aadhaar($customer->aadhaar_last4);

        return $customer;
    }

    private function generateCustomerCode(): string
    {
        do {
            $code = 'CUS-'.str_pad((string) (Customer::max('id') + 1), 6, '0', STR_PAD_LEFT);
        } while (Customer::where('customer_code', $code)->exists());

        return $code;
    }
}
