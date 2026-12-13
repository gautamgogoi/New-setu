<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\OnboardingApplication;
use App\Models\OnboardingDocument;
use App\Services\MasterDistributorNetwork;
use App\Support\CodeGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The Master Distributor's onboarding workflow.
 *
 * A Master Distributor submits an onboarding application for a distributor or
 * for a direct retail partner. The submission is only ever a request: the
 * account is created when the Super Admin approves it, never before. The
 * KYC documents are stored on the private disk and are never served from a
 * public URL.
 */
class MasterDistributorOnboardingController extends Controller
{
    use InteractsWithApi;

    public function __construct(private readonly MasterDistributorNetwork $network)
    {
    }

    /**
     * The onboarding applications raised by the Master Distributor.
     */
    public function index(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = OnboardingApplication::where('master_distributor_id', $master->id);

        if ($request->filled('applicant_type')) {
            $query->where('applicant_type', $request->input('applicant_type'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('business_name', 'like', '%'.$search.'%')
                ->orWhere('mobile', 'like', '%'.$search.'%')
                ->orWhere('reference_no', 'like', '%'.$search.'%'));
        }

        $rows = $query->orderByDesc('id')->get();

        return $this->ok($rows->map(fn (OnboardingApplication $row) => $this->present($row))->values());
    }

    /**
     * One onboarding application with its documents.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $master = $this->network->require($request->user());

        $application = OnboardingApplication::where('master_distributor_id', $master->id)->findOrFail($id);

        return $this->ok([
            'application' => $this->present($application),
            'documents' => $application->documents->map(fn (OnboardingDocument $document) => [
                'id' => $document->id,
                'doc_type' => $document->doc_type,
                'original_name' => $document->original_name,
                'status' => $document->status,
                'remarks' => $document->remarks,
                'verified_at' => $document->verified_at?->toIso8601String(),
                'uploaded_at' => $document->created_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    /**
     * Submit an onboarding application for a distributor.
     */
    public function storeDistributor(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'business_name' => ['nullable', 'string', 'max:190'],
            'owner_name' => ['nullable', 'string', 'max:150'],
            'mobile' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:190'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'address' => ['nullable', 'string', 'max:1000'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'pan_number' => ['nullable', 'string', 'max:20'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_account_name' => ['nullable', 'string', 'max:120'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'documents' => ['nullable', 'array'],
            'documents.*' => ['file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $application = DB::transaction(function () use ($data, $request, $master) {
            $application = OnboardingApplication::create([
                'reference_no' => CodeGenerator::next('onboarding_applications', 'reference_no', 'SS-ONB'),
                'applicant_type' => 'distributor',
                'master_distributor_id' => $master->id,
                'name' => $data['name'],
                'business_name' => $data['business_name'] ?? $data['name'],
                'owner_name' => $data['owner_name'] ?? null,
                'mobile' => $data['mobile'],
                'email' => $data['email'] ?? null,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
                'pincode' => $data['pincode'] ?? null,
                'address' => $data['address'] ?? null,
                'business_type' => $data['business_type'] ?? null,
                'pan_number' => $data['pan_number'] ?? null,
                'bank_name' => $data['bank_name'] ?? null,
                'bank_account_number' => $data['bank_account_number'] ?? null,
                'bank_account_name' => $data['bank_account_name'] ?? null,
                'bank_ifsc' => $data['bank_ifsc'] ?? null,
                'kyc_status' => 'pending',
                'status' => 'pending',
                'approval_status' => 'pending',
                'submitted_by' => $request->user()?->id,
            ]);

            $this->storeDocuments($request, $application);

            $this->audit($request, 'master_distributor.onboarding.distributor', OnboardingApplication::class, $application->id, 'Distributor onboarding submitted: '.$application->reference_no, [], $application->toArray());

            return $application;
        });

        return $this->ok($this->present($application->fresh()), 201);
    }

    /**
     * Submit an onboarding application for a direct retail partner.
     */
    public function storeDirectPartner(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'business_name' => ['required', 'string', 'max:190'],
            'owner_name' => ['nullable', 'string', 'max:150'],
            'mobile' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:190'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'address' => ['nullable', 'string', 'max:1000'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'pan_number' => ['nullable', 'string', 'max:20'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_account_name' => ['nullable', 'string', 'max:120'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'documents' => ['nullable', 'array'],
            'documents.*' => ['file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $application = DB::transaction(function () use ($data, $request, $master) {
            $application = OnboardingApplication::create([
                'reference_no' => CodeGenerator::next('onboarding_applications', 'reference_no', 'SS-ONB'),
                'applicant_type' => 'retail_partner',
                'master_distributor_id' => $master->id,
                'name' => $data['name'],
                'business_name' => $data['business_name'],
                'owner_name' => $data['owner_name'] ?? null,
                'mobile' => $data['mobile'],
                'email' => $data['email'] ?? null,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
                'pincode' => $data['pincode'] ?? null,
                'address' => $data['address'] ?? null,
                'business_type' => $data['business_type'] ?? null,
                'pan_number' => $data['pan_number'] ?? null,
                'bank_name' => $data['bank_name'] ?? null,
                'bank_account_number' => $data['bank_account_number'] ?? null,
                'bank_account_name' => $data['bank_account_name'] ?? null,
                'bank_ifsc' => $data['bank_ifsc'] ?? null,
                'kyc_status' => 'pending',
                'status' => 'pending',
                'approval_status' => 'pending',
                'submitted_by' => $request->user()?->id,
            ]);

            $this->storeDocuments($request, $application);

            $this->audit($request, 'master_distributor.onboarding.partner', OnboardingApplication::class, $application->id, 'Direct retail partner onboarding submitted: '.$application->reference_no, [], $application->toArray());

            return $application;
        });

        return $this->ok($this->present($application->fresh()), 201);
    }

    /**
     * Upload a KYC document against an onboarding application.
     */
    public function uploadDocument(Request $request, int $id): JsonResponse
    {
        $master = $this->network->require($request->user());

        $application = OnboardingApplication::where('master_distributor_id', $master->id)->findOrFail($id);

        $data = $request->validate([
            'doc_type' => ['required', 'string', 'max:60'],
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $file = $data['file'];

        $path = $file->storeAs(
            'onboarding-documents/'.$application->id,
            Str::uuid()->toString().'.'.$file->guessExtension(),
            'private'
        );

        $document = OnboardingDocument::create([
            'onboarding_application_id' => $application->id,
            'doc_type' => $data['doc_type'],
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
        ]);

        $application->forceFill(['kyc_status' => 'pending'])->save();

        $this->audit($request, 'master_distributor.onboarding.document', OnboardingDocument::class, $document->id, 'Onboarding document uploaded: '.$document->doc_type, [], []);

        return $this->ok([
            'id' => $document->id,
            'doc_type' => $document->doc_type,
            'original_name' => $document->original_name,
            'status' => $document->status,
        ], 201);
    }

    /**
     * The KYC status of the network, per onboarding application.
     */
    public function kycStatus(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $rows = OnboardingApplication::where('master_distributor_id', $master->id)
            ->orderByDesc('id')
            ->get();

        $summary = [
            'total' => $rows->count(),
            'pending' => $rows->where('approval_status', 'pending')->count(),
            'approved' => $rows->where('approval_status', 'approved')->count(),
            'rejected' => $rows->where('approval_status', 'rejected')->count(),
            'kyc_pending' => $rows->where('kyc_status', 'pending')->count(),
            'kyc_verified' => $rows->where('kyc_status', 'verified')->count(),
        ];

        return $this->ok([
            'summary' => $summary,
            'applications' => $rows->map(fn (OnboardingApplication $row) => $this->present($row))->values(),
        ]);
    }

    /**
     * Store the uploaded KYC documents of an onboarding application.
     */
    private function storeDocuments(Request $request, OnboardingApplication $application): void
    {
        $files = $request->file('documents', []);
        $meta = $request->input('documents', []);

        if (! is_array($files)) {
            return;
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
                'onboarding-documents/'.$application->id,
                Str::uuid()->toString().'.'.$file->guessExtension(),
                'private'
            );

            OnboardingDocument::create([
                'onboarding_application_id' => $application->id,
                'doc_type' => $docType ?: 'other',
                'file_path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
                'status' => 'pending',
            ]);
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
            'name' => $application->name,
            'business_name' => $application->business_name,
            'owner_name' => $application->owner_name,
            'mobile' => $application->mobile,
            'email' => $application->email,
            'state' => $application->state,
            'district' => $application->district,
            'pincode' => $application->pincode,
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
