<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Distributor;
use App\Models\MasterDistributor;
use App\Models\NetworkAssignment;
use App\Models\OnboardingApplication;
use App\Models\OnboardingDocument;
use App\Models\Partner;
use App\Models\User;
use App\Models\Wallet;
use App\Support\CodeGenerator;
use App\Support\PermissionHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * The Super Admin review of the onboarding applications a Master Distributor
 * raised for its own network.
 *
 * An application is only ever a request. The Distributor or the Retail
 * Partner account is created at the moment of the approval and never before,
 * so a Master Distributor can never activate an account on its own.
 */
class AdminMasterDistributorOnboardingController extends Controller
{
    use InteractsWithApi;

    /**
     * Every onboarding application of the network, newest first.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $query = OnboardingApplication::query()->with('masterDistributor');

        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }

        if ($request->filled('applicant_type')) {
            $query->where('applicant_type', $request->input('applicant_type'));
        }

        if ($request->filled('master_distributor_id')) {
            $query->where('master_distributor_id', $request->input('master_distributor_id'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('reference_no', 'like', '%'.$search.'%')
                ->orWhere('name', 'like', '%'.$search.'%')
                ->orWhere('business_name', 'like', '%'.$search.'%')
                ->orWhere('mobile', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (OnboardingApplication $row) => $this->present($row))->all(),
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
     * One application with its KYC documents.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $application = OnboardingApplication::with('masterDistributor')->findOrFail($id);

        return $this->ok([
            'application' => $this->present($application),
            'documents' => $application->documents()->orderBy('id')->get()->map(fn (OnboardingDocument $document) => [
                'id' => $document->id,
                'doc_type' => $document->doc_type,
                'original_name' => $document->original_name,
                'mime_type' => $document->mime_type,
                'size_bytes' => $document->size_bytes,
                'status' => $document->status,
                'remarks' => $document->remarks,
                'verified_at' => $document->verified_at?->toIso8601String(),
                'uploaded_at' => $document->created_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    /**
     * Approve an application and create the account it asked for.
     *
     * The Distributor or the Retail Partner is created here, with its own
     * unique code and its own login, and the KYC documents are marked as
     * verified in the same transaction.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.approve');

        $application = OnboardingApplication::with('documents')->findOrFail($id);

        if ($application->approval_status === 'approved') {
            return $this->fail('This application has already been approved.', 422);
        }

        if ($application->approval_status === 'rejected') {
            return $this->fail('A rejected application cannot be approved.', 422);
        }

        $master = MasterDistributor::findOrFail($application->master_distributor_id);

        $result = DB::transaction(function () use ($application, $master, $request) {
            $account = $application->applicant_type === 'retail_partner'
                ? $this->createRetailPartner($application, $master)
                : $this->createDistributor($application, $master);

            $application->forceFill([
                'approval_status' => 'approved',
                'status' => 'approved',
                'kyc_status' => 'verified',
                'approved_by' => $request->user()?->id,
                'approved_at' => now(),
                'rejection_reason' => null,
                'distributor_id' => $account['distributor_id'] ?? null,
            ])->save();

            foreach ($application->documents as $document) {
                $document->forceFill([
                    'status' => 'verified',
                    'verified_by' => $request->user()?->id,
                    'verified_at' => now(),
                ])->save();
            }

            return $account;
        });

        $this->audit(
            $request,
            'onboarding_application.approve',
            OnboardingApplication::class,
            $application->id,
            'Onboarding application '.$application->reference_no.' approved',
            [],
            []
        );

        return $this->ok([
            'application' => $this->present($application->fresh()->load('masterDistributor')),
            'account' => $result,
            'message' => 'Approved. The account has been created and its login is now active.',
        ]);
    }

    /**
     * Reject an application with a reason the Master Distributor can read.
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.approve');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        $application = OnboardingApplication::findOrFail($id);

        if ($application->approval_status === 'approved') {
            return $this->fail('An approved application cannot be rejected.', 422);
        }

        $application->forceFill([
            'approval_status' => 'rejected',
            'status' => 'rejected',
            'rejection_reason' => $data['reason'],
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
        ])->save();

        $this->audit(
            $request,
            'onboarding_application.reject',
            OnboardingApplication::class,
            $application->id,
            'Onboarding application '.$application->reference_no.' rejected',
            [],
            []
        );

        return $this->ok([
            'application' => $this->present($application->fresh()),
            'message' => 'The application has been rejected. No account was created.',
        ]);
    }

    /**
     * Mark the KYC documents of an application as verified or as rejected.
     */
    public function reviewDocuments(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'partners.view');

        $data = $request->validate([
            'status' => ['required', 'in:pending,verified,rejected'],
            'remarks' => ['nullable', 'string', 'max:2000'],
        ]);

        $application = OnboardingApplication::findOrFail($id);

        $application->documents()->update([
            'status' => $data['status'],
            'remarks' => $data['remarks'] ?? null,
            'verified_by' => $data['status'] === 'pending' ? null : $request->user()?->id,
            'verified_at' => $data['status'] === 'pending' ? null : now(),
            'updated_at' => now(),
        ]);

        $application->forceFill([
            'kyc_status' => $data['status'] === 'verified' ? 'verified' : 'pending',
        ])->save();

        return $this->ok([
            'application' => $this->present($application->fresh()),
            'message' => 'The KYC documents have been updated.',
        ]);
    }

    /**
     * Download a KYC document of an application.
     *
     * The file lives on the private disk, so it is streamed through the API
     * and is never reachable from a public URL.
     */
    public function downloadDocument(Request $request, int $id, int $documentId)
    {
        $this->authorizePermission($request, 'partners.download');

        $application = OnboardingApplication::findOrFail($id);

        $document = OnboardingDocument::where('onboarding_application_id', $application->id)
            ->where('id', $documentId)
            ->firstOrFail();

        if (! Storage::disk('private')->exists($document->file_path)) {
            return $this->fail('The document file is missing on the server.', 404);
        }

        $this->audit(
            $request,
            'onboarding_application.document_download',
            OnboardingDocument::class,
            $document->id,
            'KYC document downloaded for '.$application->reference_no,
            [],
            []
        );

        return Storage::disk('private')->download(
            $document->file_path,
            $document->original_name ?: basename($document->file_path)
        );
    }

    /**
     * Create the Distributor that the application asked for.
     *
     * @return array<string, mixed>
     */
    private function createDistributor(OnboardingApplication $application, MasterDistributor $master): array
    {
        $user = $this->createUser(
            $application->business_name ?? $application->name,
            $application->email,
            $application->mobile,
            'distributor'
        );

        $distributor = Distributor::create([
            'user_id' => $user?->id,
            'master_distributor_id' => $master->id,
            'distributor_code' => CodeGenerator::next('distributors', 'distributor_code', 'SS-DST'),
            'name' => $application->business_name ?? $application->name,
            'business_name' => $application->business_name,
            'owner_name' => $application->owner_name,
            'mobile' => $application->mobile,
            'email' => $application->email,
            'state' => $application->state,
            'district' => $application->district,
            'pincode' => $application->pincode,
            'address' => $application->address,
            'business_type' => $application->business_type,
            'pan_number' => $application->pan_number,
            'bank_name' => $application->bank_name,
            'bank_account_number' => $application->bank_account_number,
            'bank_account_name' => $application->bank_account_name,
            'bank_ifsc' => $application->bank_ifsc,
            'kyc_status' => 'verified',
            'bank_status' => 'verified',
            'status' => 'approved',
            'registration_source' => 'master_distributor',
        ]);

        $this->linkToMaster($master, 'distributor', $distributor->id);

        $this->ensureWallets('distributor', $distributor->id);

        return [
            'type' => 'distributor',
            'id' => $distributor->id,
            'code' => $distributor->distributor_code,
            'login' => $user ? [
                'email' => $user->email,
                'uid' => $user->uid,
                'temporary_password' => $user['_temporary_password'] ?? null,
            ] : null,
        ];
    }

    /**
     * Create the direct Retail Partner that the application asked for.
     *
     * @return array<string, mixed>
     */
    private function createRetailPartner(OnboardingApplication $application, MasterDistributor $master): array
    {
        $user = $this->createUser(
            $application->business_name ?? $application->name,
            $application->email,
            $application->mobile,
            'retail_partner'
        );

        $partner = Partner::create([
            'user_id' => $user?->id,
            'partner_code' => CodeGenerator::next('partners', 'partner_code', 'SS-PTR'),
            'centre_code' => CodeGenerator::next('partners', 'centre_code', 'SS-CTR'),
            'business_name' => $application->business_name ?? $application->name,
            'owner_name' => $application->owner_name ?? $application->name,
            'mobile' => $application->mobile,
            'email' => $application->email,
            'centre_type' => $application->business_type ?? 'retail_partner',
            'state' => $application->state,
            'district' => $application->district,
            'pincode' => $application->pincode,
            'address' => $application->address,
            'bank_name' => $application->bank_name,
            'bank_account_number' => $application->bank_account_number,
            'bank_account_name' => $application->bank_account_name,
            'bank_ifsc' => $application->bank_ifsc,
            'pan_number' => $application->pan_number,
            'master_distributor_id' => $master->id,
            'partner_type' => 'DIRECT',
            'registration_source' => 'master_distributor',
            'kyc_status' => 'verified',
            'bank_status' => 'verified',
            'status' => 'approved',
            'approved_at' => now(),
        ]);

        $this->linkToMaster($master, 'partner', $partner->id);

        $this->ensureWallets('partner', $partner->id);

        return [
            'type' => 'retail_partner',
            'id' => $partner->id,
            'code' => $partner->partner_code,
            'login' => $user ? [
                'email' => $user->email,
                'uid' => $user->uid,
                'temporary_password' => $user['_temporary_password'] ?? null,
            ] : null,
        ];
    }

    /**
     * Record the network relationship of a new account.
     */
    private function linkToMaster(MasterDistributor $master, string $memberType, int $memberId): void
    {
        NetworkAssignment::updateOrCreate(
            [
                'member_type' => $memberType,
                'member_id' => $memberId,
                'parent_type' => 'master_distributor',
                'parent_id' => $master->id,
            ],
            [
                'assigned_at' => now(),
                'assigned_by' => null,
            ]
        );
    }

    /**
     * Create the login of a newly approved account.
     *
     * @return \App\Models\User|null
     */
    private function createUser(string $name, ?string $email, string $mobile, string $roleSlug): ?User
    {
        if (! $email) {
            return null;
        }

        if (User::where('email', $email)->exists()) {
            return null;
        }

        $password = Str::password(12);

        $user = User::create([
            'uid' => 'USR'.Str::upper(Str::random(10)),
            'name' => $name,
            'email' => $email,
            'mobile' => $mobile,
            'password' => $password,
            'status' => 'active',
            'role_id' => PermissionHelper::resolveRole($roleSlug)->id,
            'email_verified_at' => now(),
        ]);

        $user->setAttribute('_temporary_password', $password);

        return $user;
    }

    /**
     * The wallets every network account carries.
     */
    private function ensureWallets(string $ownerType, int $ownerId): void
    {
        foreach (['main', 'commission'] as $walletType) {
            Wallet::firstOrCreate(
                [
                    'owner_type' => $ownerType,
                    'owner_id' => $ownerId,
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

    /**
     * The public view of an onboarding application.
     *
     * @return array<string, mixed>
     */
    private function present(OnboardingApplication $application): array
    {
        return [
            'id' => $application->id,
            'reference_no' => $application->reference_no,
            'applicant_type' => $application->applicant_type,
            'master_distributor_id' => $application->master_distributor_id,
            'master_distributor' => $application->masterDistributor ? [
                'id' => $application->masterDistributor->id,
                'name' => $application->masterDistributor->business_name ?? $application->masterDistributor->name,
                'code' => $application->masterDistributor->master_distributor_code,
            ] : null,
            'name' => $application->name,
            'business_name' => $application->business_name,
            'owner_name' => $application->owner_name,
            'mobile' => $application->mobile,
            'email' => $application->email,
            'state' => $application->state,
            'district' => $application->district,
            'pincode' => $application->pincode,
            'address' => $application->address,
            'business_type' => $application->business_type,
            'pan_number' => $application->pan_number,
            'bank_name' => $application->bank_name,
            'bank_account_number' => $application->bank_account_number ? '••••'.substr((string) $application->bank_account_number, -4) : null,
            'bank_ifsc' => $application->bank_ifsc,
            'kyc_status' => $application->kyc_status,
            'status' => $application->status,
            'approval_status' => $application->approval_status,
            'rejection_reason' => $application->rejection_reason,
            'documents_count' => $application->documents()->count(),
            'submitted_at' => $application->created_at?->toIso8601String(),
            'approved_at' => $application->approved_at?->toIso8601String(),
        ];
    }
}
