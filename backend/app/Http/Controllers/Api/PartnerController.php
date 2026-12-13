<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\PartnerActionRequest;
use App\Http\Requests\PartnerAssignRequest;
use App\Http\Requests\PartnerRequest;
use App\Models\Application;
use App\Models\Centre;
use App\Models\CommissionTransaction;
use App\Models\Customer;
use App\Models\Distributor;
use App\Models\FieldAgent;
use App\Models\MasterDistributor;
use App\Models\NetworkAssignment;
use App\Models\Partner;
use App\Models\PartnerDocument;
use App\Models\Product;
use App\Models\Service;
use App\Models\Wallet;
use App\Support\CodeGenerator;
use App\Support\PermissionHelper;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PartnerController extends Controller
{
    use InteractsWithApi;

    /**
     * Roles that are allowed to access partner records without a specific permission.
     */
    protected array $partnerRoles = ['retail_partner', 'field_agent'];

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view', $this->partnerRoles);

        $query = Partner::query();

        $query = $this->applyScope($request, $query);

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function (Builder $q) use ($search) {
                $q->where('partner_code', 'like', '%'.$search.'%')
                    ->orWhere('business_name', 'like', '%'.$search.'%')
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

        if ($request->filled('centre_type')) {
            $query->where('centre_type', $request->input('centre_type'));
        }

        if ($request->filled('field_agent_id')) {
            $query->where('field_agent_id', $request->input('field_agent_id'));
        }

        $query->orderByDesc('id');

        $paginator = $query->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(fn ($partner) => $this->presentPartner($partner))->all();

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

    protected function presentPartner(Partner $partner): array
    {
        $data = $partner->toArray();

        $data['centre'] = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->first();
        $data['field_agent'] = $partner->field_agent_id ? FieldAgent::find($partner->field_agent_id) : null;
        $data['distributor'] = $partner->distributor_id ? Distributor::find($partner->distributor_id) : null;
        $data['master_distributor'] = $partner->master_distributor_id ? MasterDistributor::find($partner->master_distributor_id) : null;

        return $data;
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view', $this->partnerRoles);

        $partner = $this->findScopedPartner($request, $id);

        $centres = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->get();
        $documents = PartnerDocument::where('partner_id', $partner->id)->latest()->get();
        $wallets = Wallet::where('owner_type', 'partner')->where('owner_id', $partner->id)->get();
        $applications = Application::where('partner_id', $partner->id)->latest()->limit(50)->get();

        $commissionRows = CommissionTransaction::where('beneficiary_type', 'partner')
            ->where('beneficiary_id', $partner->id)
            ->get(['amount', 'status']);

        $commissionWallet = $wallets->firstWhere('wallet_type', 'commission');

        return $this->ok([
            'partner' => $this->presentPartner($partner),
            'centre' => $centres->first(),
            'centres' => $centres,
            'documents' => $documents,
            'wallet' => [
                'wallets' => $wallets,
                'main_balance' => $this->money($wallets->firstWhere('wallet_type', 'main')?->balance),
                'commission_balance' => $this->money($commissionWallet?->balance),
            ],
            'applications' => $applications,
            'application_count' => Application::where('partner_id', $partner->id)->count(),
            'commission' => [
                'total' => $this->money($commissionRows->sum('amount')),
                'credited' => $this->money($commissionRows->whereIn('status', ['CREDITED', 'credited', 'approved'])->sum('amount')),
                'eligible' => $this->money($commissionRows->whereIn('status', ['ELIGIBLE', 'eligible', 'pending'])->sum('amount')),
                'transactions_count' => $commissionRows->count(),
                'wallet_balance' => $this->money($commissionWallet?->balance),
            ],
        ]);
    }

    public function store(PartnerRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.create');

        $data = $request->validated();

        // A field agent only ever registers a centre against their own
        // account, so the network assignment cannot be pointed at another
        // agent from the request body.
        if ($request->user()->hasRole('field_agent')) {
            $agent = FieldAgent::where('user_id', $request->user()->id)->first();

            $data['field_agent_id'] = $agent?->id;
            unset($data['distributor_id'], $data['master_distributor_id']);
        }

        $result = DB::transaction(function () use ($data, $request) {
            $partnerCode = CodeGenerator::next('partners', 'partner_code', 'SS-PTR');
            $centreCode = CodeGenerator::next('partners', 'centre_code', 'SS-CTR');

            $user = null;
            $temporaryPassword = null;

            if (! empty($data['email'])) {
                $user = $this->createPartnerUser($data['name'] ?? $data['business_name'], $data['email'], $data['mobile']);
                $temporaryPassword = $user['_temporary_password'] ?? null;
                $user = $user['_user'] ?? null;
            }

            $partner = Partner::create([
                'user_id' => $user?->id,
                'partner_code' => $partnerCode,
                'centre_code' => $centreCode,
                'business_name' => $data['business_name'],
                'owner_name' => $data['owner_name'],
                'mobile' => $data['mobile'],
                'alternate_mobile' => $data['alternate_mobile'] ?? null,
                'email' => $data['email'] ?? null,
                'centre_type' => $data['centre_type'],
                'state' => $data['state'],
                'district' => $data['district'],
                'pincode' => $data['pincode'] ?? null,
                'address' => $data['address'] ?? null,
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'bank_name' => $data['bank_name'] ?? null,
                'bank_account_number' => $data['bank_account_number'] ?? null,
                'bank_account_name' => $data['bank_account_name'] ?? null,
                'bank_ifsc' => $data['bank_ifsc'] ?? null,
                'pan_number' => $data['pan_number'] ?? null,
                'aadhaar_last4' => $data['aadhaar_last4'] ?? null,
                'field_agent_id' => $data['field_agent_id'] ?? null,
                'kyc_status' => 'pending',
                'bank_status' => 'pending',
                'status' => 'pending',
            ]);

            Centre::create([
                'partner_id' => $partner->id,
                'name' => $data['business_name'],
                'type' => $data['centre_type'],
                'state' => $data['state'],
                'district' => $data['district'],
                'address' => $data['address'] ?? null,
                'pincode' => $data['pincode'] ?? null,
                'seats' => 1,
                'is_primary' => true,
            ]);

            $this->storeDocuments($request, $partner);

            $this->audit($request, 'partner.create', Partner::class, $partner->id, 'Partner created: '.$partner->partner_code, [], $partner->toArray());

            return [
                'partner' => $partner->fresh(),
                'temporary_password' => $temporaryPassword,
            ];
        });

        return $this->ok($result, 201);
    }

    public function update(PartnerRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.edit', ['retail_partner']);

        $partner = $this->findScopedPartner($request, $id);

        $data = $request->validated();

        $updated = DB::transaction(function () use ($partner, $data, $request) {
            $before = $partner->only(array_keys($data));

            $partner->fill(array_intersect_key($data, array_flip([
                'business_name', 'owner_name', 'mobile', 'alternate_mobile', 'email', 'centre_type',
                'state', 'district', 'pincode', 'address', 'latitude', 'longitude', 'bank_name',
                'bank_account_number', 'bank_account_name', 'bank_ifsc', 'pan_number', 'aadhaar_last4',
            ])))->save();

            $centre = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->first();

            if ($centre) {
                $centre->update([
                    'name' => $data['business_name'] ?? $centre->name,
                    'type' => $data['centre_type'] ?? $centre->type,
                    'state' => $data['state'] ?? $centre->state,
                    'district' => $data['district'] ?? $centre->district,
                    'address' => $data['address'] ?? $centre->address,
                    'pincode' => $data['pincode'] ?? $centre->pincode,
                ]);
            }

            $this->storeDocuments($request, $partner);

            $this->audit($request, 'partner.update', Partner::class, $partner->id, 'Partner updated: '.$partner->partner_code, $before, $partner->fresh()->toArray());

            return $partner->fresh();
        });

        return $this->ok($updated);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.approve');

        $partner = $this->findScopedPartner($request, $id);

        $updated = DB::transaction(function () use ($partner, $request) {
            $partner->status = 'approved';
            $partner->approved_at = now();
            $partner->approved_by = $request->user()->id;
            $partner->rejection_reason = null;
            $partner->save();

            $this->ensureWallets($partner);

            Centre::firstOrCreate(
                ['partner_id' => $partner->id, 'is_primary' => true],
                [
                    'name' => $partner->business_name,
                    'type' => $partner->centre_type,
                    'state' => $partner->state,
                    'district' => $partner->district,
                    'address' => $partner->address,
                    'pincode' => $partner->pincode,
                    'seats' => 1,
                ]
            );

            $this->audit($request, 'partner.approve', Partner::class, $partner->id, 'Partner approved: '.$partner->partner_code, ['status' => $partner->status], ['status' => 'approved']);

            return $partner->fresh();
        });

        return $this->ok($updated);
    }

    public function reject(PartnerActionRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.approve');

        $partner = $this->findScopedPartner($request, $id);

        $partner->status = 'rejected';
        $partner->rejection_reason = $request->validated()['reason'];
        $partner->save();

        $this->audit($request, 'partner.reject', Partner::class, $partner->id, 'Partner rejected: '.$partner->partner_code, ['status' => $partner->status], ['status' => 'rejected']);

        return $this->ok($partner->fresh());
    }

    public function suspend(PartnerActionRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.suspend');

        $partner = $this->findScopedPartner($request, $id);

        $partner->status = 'suspended';
        $partner->rejection_reason = $request->validated()['reason'];
        $partner->save();

        $this->audit($request, 'partner.suspend', Partner::class, $partner->id, 'Partner suspended: '.$partner->partner_code, ['status' => $partner->status], ['status' => 'suspended']);

        return $this->ok($partner->fresh());
    }

    public function reactivate(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.suspend');

        $partner = $this->findScopedPartner($request, $id);

        $partner->status = $partner->approved_at ? 'approved' : 'pending';
        $partner->rejection_reason = null;
        $partner->save();

        $this->audit($request, 'partner.reactivate', Partner::class, $partner->id, 'Partner reactivated: '.$partner->partner_code, ['status' => $partner->status], ['status' => $partner->status]);

        return $this->ok($partner->fresh());
    }

    public function assign(PartnerAssignRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.assign');

        $partner = $this->findScopedPartner($request, $id);
        $data = $request->validated();

        $updated = DB::transaction(function () use ($partner, $data, $request) {
            if (array_key_exists('field_agent_id', $data)) {
                $partner->field_agent_id = $data['field_agent_id'];

                if ($data['field_agent_id']) {
                    $this->writeAssignment($request, 'partner', $partner->id, 'field_agent', $data['field_agent_id']);
                }
            }

            if (array_key_exists('distributor_id', $data)) {
                $partner->distributor_id = $data['distributor_id'];

                if ($data['distributor_id']) {
                    $this->writeAssignment($request, 'partner', $partner->id, 'distributor', $data['distributor_id']);
                }
            }

            if (array_key_exists('master_distributor_id', $data)) {
                $partner->master_distributor_id = $data['master_distributor_id'];

                if ($data['master_distributor_id']) {
                    $this->writeAssignment($request, 'partner', $partner->id, 'master_distributor', $data['master_distributor_id']);
                }
            }

            $partner->save();

            $this->audit($request, 'partner.assign', Partner::class, $partner->id, 'Partner network assignment updated: '.$partner->partner_code, [], [
                'field_agent_id' => $partner->field_agent_id,
                'distributor_id' => $partner->distributor_id,
                'master_distributor_id' => $partner->master_distributor_id,
            ]);

            return $partner->fresh();
        });

        return $this->ok($updated);
    }

    public function wallet(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'wallet.view', $this->partnerRoles);

        $partner = $this->findScopedPartner($request, $id);

        $wallets = Wallet::where('owner_type', 'partner')->where('owner_id', $partner->id)->get();

        return $this->ok([
            'partner_id' => $partner->id,
            'partner_code' => $partner->partner_code,
            'wallets' => $wallets,
            'main_balance' => $this->money($wallets->firstWhere('wallet_type', 'main')?->balance),
            'commission_balance' => $this->money($wallets->firstWhere('wallet_type', 'commission')?->balance),
        ]);
    }

    public function commission(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'commission.view', $this->partnerRoles);

        $partner = $this->findScopedPartner($request, $id);

        $transactions = CommissionTransaction::where('beneficiary_type', 'partner')
            ->where('beneficiary_id', $partner->id)
            ->latest()
            ->paginate($this->perPage($request));

        $commissionWallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'commission')
            ->first();

        $items = $transactions->getCollection()->map(fn ($t) => [
            ...$t->toArray(),
            'amount' => $this->money($t->amount),
            'base_amount' => $this->money($t->base_amount),
        ])->values()->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'per_page' => $transactions->perPage(),
                'total' => $transactions->total(),
                'from' => $transactions->firstItem(),
                'to' => $transactions->lastItem(),
            ],
            'wallet_balance' => $this->money($commissionWallet?->balance),
            'total_amount' => $this->money($transactions->getCollection()->sum('amount')),
        ]);
    }

    public function applications(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'applications.view', $this->partnerRoles);

        $partner = $this->findScopedPartner($request, $id);

        $applications = Application::where('partner_id', $partner->id)
            ->latest()
            ->paginate($this->perPage($request));

        $items = collect($applications->items())->map(function (Application $application) {
            $data = $application->toArray();
            $data['service'] = Service::find($application->service_id);
            $data['product'] = $application->product_id ? Product::find($application->product_id) : null;
            $data['customer'] = Customer::find($application->customer_id);

            return $data;
        })->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $applications->currentPage(),
                'last_page' => $applications->lastPage(),
                'per_page' => $applications->perPage(),
                'total' => $applications->total(),
                'from' => $applications->firstItem(),
                'to' => $applications->lastItem(),
            ],
        ]);
    }

    /**
     * Stream a stored KYC document and record the access in file_access_logs.
     */
    public function downloadDocument(Request $request, int $id, int $documentId)
    {
        // KYC files are only reachable through this authorised endpoint.
        abort_unless($request->user()->hasPermission('partners.download'), 403);

        $partner = $this->findScopedPartner($request, $id);

        $document = PartnerDocument::where('partner_id', $partner->id)->findOrFail($documentId);

        $disk = Storage::disk('private');

        abort_unless($disk->exists($document->file_path), 404, 'Document file is missing.');

        DB::table('file_access_logs')->insert([
            'user_id' => $request->user()->id,
            'file_path' => $document->file_path,
            'action' => 'download',
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->audit($request, 'partner.document.download', PartnerDocument::class, $document->id, 'Partner document downloaded: '.$document->file_path);

        return response()->download(
            $disk->path($document->file_path),
            $document->original_name ?: basename($document->file_path)
        );
    }

    /**
     * Restrict the query to the records the current user is allowed to see.
     */
    protected function applyScope(Request $request, Builder $query): Builder
    {
        $user = $request->user();

        if ($user->hasRole('super_admin')) {
            return $query;
        }

        if ($user->hasRole('retail_partner')) {
            return $query->where('partners.user_id', $user->id);
        }

        if ($user->hasRole('field_agent')) {
            $agent = FieldAgent::where('user_id', $user->id)->first();

            return $query->where('partners.field_agent_id', $agent?->id ?? 0);
        }

        if ($user->hasRole('master_distributor')) {
            // A Master Distributor only ever reads the partners of its own
            // network: the direct retail partners it onboarded and the ones
            // that roll up through its distributors.
            $master = MasterDistributor::where('user_id', $user->id)->first();

            if (! $master) {
                return $query->whereRaw('1 = 0');
            }

            $distributorIds = Distributor::where('master_distributor_id', $master->id)->pluck('id');

            return $query->where(function (Builder $q) use ($master, $distributorIds) {
                $q->where('partners.master_distributor_id', $master->id);

                if ($distributorIds->isNotEmpty()) {
                    $q->orWhereIn('partners.distributor_id', $distributorIds);
                }
            });
        }

        if ($user->hasRole('distributor')) {
            // A Distributor only ever reads the partners attached to it.
            $distributor = Distributor::where('user_id', $user->id)->first();

            if (! $distributor) {
                return $query->whereRaw('1 = 0');
            }

            return $query->where('partners.distributor_id', $distributor->id);
        }

        return $query;
    }

    protected function findScopedPartner(Request $request, int $id): Partner
    {
        $query = Partner::query();

        $partner = $this->applyScope($request, $query)->findOrFail($id);

        return $partner;
    }

    protected function ensureWallets(Partner $partner): void
    {
        foreach (['main', 'commission'] as $walletType) {
            Wallet::firstOrCreate(
                [
                    'owner_type' => 'partner',
                    'owner_id' => $partner->id,
                    'wallet_type' => $walletType,
                ],
                [
                    'balance' => '0.00',
                    'total_recharged' => '0.00',
                    'total_deducted' => '0.00',
                    'total_credited_commission' => '0.00',
                    'total_paid' => '0.00',
                    'status' => 'active',
                ]
            );
        }
    }

    protected function writeAssignment(Request $request, string $memberType, int $memberId, string $parentType, int $parentId): void
    {
        NetworkAssignment::updateOrCreate(
            [
                'member_type' => $memberType,
                'member_id' => $memberId,
                'parent_type' => $parentType,
                'parent_id' => $parentId,
            ],
            [
                'assigned_at' => now(),
                'assigned_by' => $request->user()->id,
            ]
        );
    }

    /**
     * @return array{_user: ?\App\Models\User, _temporary_password: ?string}
     */
    protected function createPartnerUser(string $name, string $email, string $mobile): array
    {
        if (\App\Models\User::where('email', $email)->exists()) {
            return ['_user' => null, '_temporary_password' => null];
        }

        $password = Str::password(12);

        $user = \App\Models\User::create([
            'uid' => 'USR'.Str::upper(Str::random(10)),
            'name' => $name,
            'email' => $email,
            'mobile' => $mobile,
            'password' => $password,
            'status' => 'pending',
            'role_id' => PermissionHelper::resolveRole('retail_partner')->id,
        ]);

        return ['_user' => $user, '_temporary_password' => $password];
    }

    protected function storeDocuments(Request $request, Partner $partner): void
    {
        // Multipart uploads put the file in the file bag and the metadata
        // (doc_type) in the input bag; merge both back together.
        $files = $request->file('documents', []);
        $meta = $request->input('documents', []);

        if (! is_array($files)) {
            $files = [];
        }

        if (! is_array($meta)) {
            $meta = [];
        }

        foreach ($files as $index => $document) {
            $file = null;
            $docType = null;

            if ($document instanceof UploadedFile) {
                $file = $document;
            } elseif (is_array($document)) {
                $file = $document['file'] ?? null;
                $docType = $document['doc_type'] ?? null;
            }

            if (! $file instanceof UploadedFile) {
                continue;
            }

            if (! $docType && isset($meta[$index]['doc_type'])) {
                $docType = $meta[$index]['doc_type'];
            }

            $path = $file->storeAs(
                'partner-documents/'.$partner->id,
                Str::uuid()->toString().'.'.$file->guessExtension(),
                'private'
            );

            PartnerDocument::create([
                'partner_id' => $partner->id,
                'doc_type' => $docType ?: 'other',
                'file_path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
                'status' => 'pending',
            ]);
        }
    }
}
