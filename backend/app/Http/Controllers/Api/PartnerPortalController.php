<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\AgreementVersion;
use App\Models\Application;
use App\Models\ApplicationDraft;
use App\Models\Centre;
use App\Models\DocumentRule;
use App\Models\FieldAgent;
use App\Models\Partner;
use App\Models\PartnerAgreement;
use App\Models\PartnerDocument;
use App\Models\Product;
use App\Models\RelationshipManager;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * The Retail Partner's own portal.
 *
 * Every endpoint resolves the partner from the authenticated user's
 * `user_id`, so a partner can only ever read or write their own profile,
 * centre, documents, agreements, network contacts and drafts. A partner id
 * supplied by the frontend is never trusted.
 */
class PartnerPortalController extends Controller
{
    use InteractsWithApi;

    /**
     * Resolve the partner behind the authenticated user.
     */
    protected function partner(Request $request): Partner
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $partner = Partner::where('user_id', $user->id)->first();

        abort_if(! $partner, 403, 'This account is not linked to a partner profile.');

        return $partner;
    }

    /*
    |--------------------------------------------------------------------------
    | Profile & centre
    |--------------------------------------------------------------------------
    */

    /**
     * The partner's own profile, centre and linked account details.
     */
    public function profile(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        return $this->ok($this->presentProfile($partner));
    }

    /**
     * Update the editable parts of the partner profile and centre.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $data = $request->validate([
            'business_name' => ['sometimes', 'string', 'max:180'],
            'owner_name' => ['sometimes', 'string', 'max:180'],
            'mobile' => ['sometimes', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'alternate_mobile' => ['sometimes', 'nullable', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'email' => ['sometimes', 'nullable', 'email', 'max:180'],
            'centre_type' => ['sometimes', 'string', 'max:60'],
            'state' => ['sometimes', 'string', 'max:80'],
            'district' => ['sometimes', 'string', 'max:80'],
            'pincode' => ['sometimes', 'nullable', 'string', 'max:10'],
            'address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'pan_number' => ['sometimes', 'nullable', 'string', 'max:20'],
            'aadhaar_last4' => ['sometimes', 'nullable', 'string', 'max:4'],
            'bank_name' => ['sometimes', 'nullable', 'string', 'max:160'],
            'bank_account_number' => ['sometimes', 'nullable', 'string', 'max:40'],
            'bank_account_name' => ['sometimes', 'nullable', 'string', 'max:180'],
            'bank_ifsc' => ['sometimes', 'nullable', 'string', 'max:20'],
        ]);

        $updated = DB::transaction(function () use ($partner, $data, $request) {
            $before = $partner->only(array_keys($data));

            $partner->fill($data)->save();

            // A change to the bank details sends the account back for review.
            if (array_key_exists('bank_name', $data)
                || array_key_exists('bank_account_number', $data)
                || array_key_exists('bank_account_name', $data)
                || array_key_exists('bank_ifsc', $data)) {
                $partner->forceFill(['bank_status' => 'pending'])->save();
            }

            $centre = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->first();

            if ($centre) {
                if (array_key_exists('business_name', $data)) {
                    $centre->name = $data['business_name'];
                }
                if (array_key_exists('centre_type', $data)) {
                    $centre->type = $data['centre_type'];
                }
                foreach (['state', 'district', 'address', 'pincode'] as $field) {
                    if (array_key_exists($field, $data)) {
                        $centre->{$field} = $data[$field];
                    }
                }

                $centre->save();
            }

            // The account name and email follow the partner record so the
            // sign-in details never drift away from the registered centre.
            $user = $partner->user;

            if ($user) {
                $user->fill(array_filter([
                    'name' => $data['owner_name'] ?? $data['business_name'] ?? null,
                    'email' => $data['email'] ?? null,
                    'mobile' => $data['mobile'] ?? null,
                ], fn ($value) => $value !== null))->save();
            }

            $this->audit($request, 'partner.portal.profile.update', Partner::class, $partner->id, 'Partner profile updated', $before, $partner->fresh()->toArray());

            return $partner->fresh();
        });

        return $this->ok($this->presentProfile($updated));
    }

    /**
     * The partner's primary centre.
     */
    public function centre(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $centre = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->first();

        return $this->ok([
            'centre' => $centre,
            'centres' => Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->get(),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Documents
    |--------------------------------------------------------------------------
    */

    /**
     * The documents the partner has uploaded.
     */
    public function documents(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $documents = PartnerDocument::where('partner_id', $partner->id)
            ->orderByDesc('id')
            ->get();

        return $this->ok(
            $documents->map(fn (PartnerDocument $document) => $this->presentDocument($document))->values()
        );
    }

    /**
     * Upload a KYC or bank document for the partner.
     */
    public function uploadDocument(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $data = $request->validate([
            'doc_type' => ['required', 'string', 'max:60'],
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $file = $data['file'];

        $path = $file->storeAs(
            'partner-documents/'.$partner->id,
            Str::uuid()->toString().'.'.$file->guessExtension(),
            'private'
        );

        $document = PartnerDocument::create([
            'partner_id' => $partner->id,
            'doc_type' => $data['doc_type'],
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
        ]);

        // A fresh document puts the KYC and bank checks back into review.
        $partner->forceFill([
            'kyc_status' => 'pending',
        ])->save();

        $this->audit($request, 'partner.portal.document.upload', PartnerDocument::class, $document->id, 'Partner document uploaded: '.$document->doc_type, [], []);

        return $this->ok($this->presentDocument($document), 201);
    }

    /**
     * The document types a partner may upload.
     *
     * The list is read from the catalogue the admin team configured, so a
     * partner can never invent a document type the platform does not know.
     */
    public function documentTypes(Request $request): JsonResponse
    {
        $this->partner($request);

        $types = DocumentRule::query()
            ->select('doc_type')
            ->selectRaw('MIN(label) as label')
            ->groupBy('doc_type')
            ->orderBy('doc_type')
            ->get()
            ->map(fn (DocumentRule $rule) => [
                'doc_type' => $rule->doc_type,
                'label' => $rule->label,
            ])
            ->values();

        return $this->ok($types);
    }

    /**
     * Download one of the partner's own documents.
     */
    public function downloadDocument(Request $request, int $documentId)
    {
        $partner = $this->partner($request);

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

        return response()->download(
            $disk->path($document->file_path),
            $document->original_name ?: basename($document->file_path)
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Agreements
    |--------------------------------------------------------------------------
    */

    /**
     * The published agreement versions and this partner's acceptance state.
     */
    public function agreements(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $versions = AgreementVersion::where('is_active', true)
            ->orderByDesc('effective_from')
            ->orderByDesc('id')
            ->get();

        $acceptances = PartnerAgreement::where('partner_id', $partner->id)->get();

        $payload = $versions->map(function (AgreementVersion $version) use ($acceptances) {
            $acceptance = $acceptances->firstWhere('agreement_version_id', $version->id)
                ?? $acceptances->firstWhere('version', $version->version);

            return [
                'id' => $version->id,
                'version' => $version->version,
                'title' => $version->title,
                'summary' => $version->summary,
                'content' => $version->content,
                'effective_from' => $version->effective_from?->toDateString(),
                'is_active' => $version->is_active,
                'accepted' => $acceptance !== null && $acceptance->accepted_at !== null,
                'accepted_at' => $acceptance?->accepted_at?->toIso8601String(),
            ];
        })->values();

        return $this->ok([
            'agreements' => $payload,
            'accepted_version' => $acceptances
                ->whereNotNull('accepted_at')
                ->sortByDesc('accepted_at')
                ->first()?->version,
        ]);
    }

    /**
     * Accept the current agreement version.
     */
    public function acceptAgreement(Request $request, int $versionId): JsonResponse
    {
        $partner = $this->partner($request);

        $version = AgreementVersion::where('is_active', true)->findOrFail($versionId);

        $agreement = PartnerAgreement::updateOrCreate(
            [
                'partner_id' => $partner->id,
                'agreement_version_id' => $version->id,
            ],
            [
                'version' => $version->version,
                'content' => $version->content,
                'accepted_at' => now(),
            ]
        );

        $this->audit($request, 'partner.portal.agreement.accept', PartnerAgreement::class, $agreement->id, 'Partner accepted agreement '.$version->version, [], []);

        return $this->ok([
            'agreement' => [
                'id' => $agreement->id,
                'version' => $agreement->version,
                'accepted_at' => $agreement->accepted_at?->toIso8601String(),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Network contacts
    |--------------------------------------------------------------------------
    */

    /**
     * The field agent assigned to this partner.
     */
    public function fieldAgent(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $agent = $partner->field_agent_id ? FieldAgent::find($partner->field_agent_id) : null;

        return $this->ok([
            'field_agent' => $agent ? $this->presentFieldAgent($agent) : null,
            'assigned' => $agent !== null,
        ]);
    }

    /**
     * The relationship manager assigned to this partner.
     *
     * The explicit assignment is used when present. Otherwise the manager
     * who handled the partner's most recent application is used, so the
     * partner always sees who is handling their file.
     */
    public function relationshipManager(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $manager = $partner->assigned_rm_id
            ? RelationshipManager::find($partner->assigned_rm_id)
            : null;

        $source = 'partner_assignment';

        if (! $manager) {
            $application = Application::where('partner_id', $partner->id)
                ->whereNotNull('assigned_rm_id')
                ->orderByDesc('id')
                ->first();

            if ($application) {
                $manager = RelationshipManager::find($application->assigned_rm_id);
                $source = 'latest_application';
            }
        }

        return $this->ok([
            'relationship_manager' => $manager ? $this->presentRelationshipManager($manager) : null,
            'assigned' => $manager !== null,
            'source' => $manager ? $source : null,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Application drafts
    |--------------------------------------------------------------------------
    */

    /**
     * The partner's saved application drafts.
     */
    public function drafts(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $query = ApplicationDraft::where('partner_id', $partner->id);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('last_saved_at')->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (ApplicationDraft $draft) => $this->presentDraft($draft))->all(),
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
     * A single draft owned by the partner.
     */
    public function showDraft(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $draft = ApplicationDraft::where('partner_id', $partner->id)->findOrFail($id);

        return $this->ok($this->presentDraft($draft, true));
    }

    /**
     * Create a draft.
     */
    public function storeDraft(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $data = $this->validateDraft($request);

        $draft = ApplicationDraft::create([
            'partner_id' => $partner->id,
            'user_id' => $request->user()->id,
            'service_id' => $data['service_id'] ?? null,
            'product_id' => $data['product_id'] ?? null,
            'form_id' => $data['form_id'] ?? null,
            'title' => $data['title'] ?? null,
            'payload' => $data['payload'] ?? null,
            'status' => 'DRAFT',
            'last_saved_at' => now(),
        ]);

        $this->audit($request, 'partner.portal.draft.create', ApplicationDraft::class, $draft->id, 'Application draft created', [], []);

        return $this->ok($this->presentDraft($draft, true), 201);
    }

    /**
     * Update a draft.
     */
    public function updateDraft(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $draft = ApplicationDraft::where('partner_id', $partner->id)->findOrFail($id);

        $data = $this->validateDraft($request, false);

        $draft->fill([
            'service_id' => $data['service_id'] ?? $draft->service_id,
            'product_id' => $data['product_id'] ?? $draft->product_id,
            'form_id' => $data['form_id'] ?? $draft->form_id,
            'title' => $data['title'] ?? $draft->title,
            'payload' => $data['payload'] ?? $draft->payload,
            'status' => $data['status'] ?? $draft->status,
            'last_saved_at' => now(),
        ])->save();

        return $this->ok($this->presentDraft($draft->fresh(), true));
    }

    /**
     * Delete a draft.
     */
    public function destroyDraft(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $draft = ApplicationDraft::where('partner_id', $partner->id)->findOrFail($id);

        $draft->delete();

        $this->audit($request, 'partner.portal.draft.delete', ApplicationDraft::class, $id, 'Application draft deleted', [], []);

        return $this->ok(['deleted' => true]);
    }

    /*
    |--------------------------------------------------------------------------
    | Account
    |--------------------------------------------------------------------------
    */

    /**
     * The signed in user's account details.
     */
    public function account(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $user = $request->user();

        return $this->ok([
            'id' => $user->id,
            'uid' => $user->uid,
            'name' => $user->name,
            'email' => $user->email,
            'mobile' => $user->mobile,
            'status' => $user->status,
            'role' => $user->role?->slug,
            'last_login_at' => $user->last_login_at ?? null,
            'partner' => [
                'id' => $partner->id,
                'partner_code' => $partner->partner_code,
                'business_name' => $partner->business_name,
                'status' => $partner->status,
            ],
        ]);
    }

    /**
     * Change the signed in user's password.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            return $this->fail('The current password is incorrect.', 422, [
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->forceFill(['password' => $data['password']])->save();

        $this->audit($request, 'partner.portal.password.change', $user->getMorphClass(), $user->id, 'Password changed', [], []);

        return $this->ok(['message' => 'Your password has been updated.']);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /**
     * Validate a draft payload.
     *
     * @return array<string, mixed>
     */
    protected function validateDraft(Request $request, bool $creating = true): array
    {
        $required = $creating ? 'required' : 'sometimes';

        return $request->validate([
            'service_id' => [$required, 'nullable', 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'form_id' => ['nullable', 'integer', 'exists:application_forms,id'],
            'title' => ['nullable', 'string', 'max:180'],
            'status' => ['nullable', 'string', 'max:40'],
            'payload' => ['nullable', 'array'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentProfile(Partner $partner): array
    {
        $centre = Centre::where('partner_id', $partner->id)->orderByDesc('is_primary')->first();

        return [
            'partner' => [
                'id' => $partner->id,
                'partner_code' => $partner->partner_code,
                'centre_code' => $partner->centre_code,
                'business_name' => $partner->business_name,
                'owner_name' => $partner->owner_name,
                'mobile' => $partner->mobile,
                'alternate_mobile' => $partner->alternate_mobile,
                'email' => $partner->email,
                'centre_type' => $partner->centre_type,
                'state' => $partner->state,
                'district' => $partner->district,
                'pincode' => $partner->pincode,
                'address' => $partner->address,
                'latitude' => $partner->latitude,
                'longitude' => $partner->longitude,
                'pan_number' => $partner->pan_number,
                'aadhaar_last4' => $partner->aadhaar_last4,
                'status' => $partner->status,
                'kyc_status' => $partner->kyc_status,
                'bank_status' => $partner->bank_status,
                'approved_at' => $partner->approved_at?->toIso8601String(),
                'created_at' => $partner->created_at?->toIso8601String(),
            ],
            'centre' => $centre ? [
                'id' => $centre->id,
                'name' => $centre->name,
                'type' => $centre->type,
                'state' => $centre->state,
                'district' => $centre->district,
                'address' => $centre->address,
                'pincode' => $centre->pincode,
                'seats' => $centre->seats,
                'is_primary' => (bool) $centre->is_primary,
            ] : null,
            'bank' => [
                'bank_name' => $partner->bank_name,
                'bank_account_number' => $partner->bank_account_number,
                'bank_account_name' => $partner->bank_account_name,
                'bank_ifsc' => $partner->bank_ifsc,
                'status' => $partner->bank_status,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentDocument(PartnerDocument $document): array
    {
        return [
            'id' => $document->id,
            'doc_type' => $document->doc_type,
            'original_name' => $document->original_name,
            'mime_type' => $document->mime_type,
            'size_bytes' => $document->size_bytes,
            'status' => $document->status,
            'remarks' => $document->remarks,
            'verified_at' => $document->verified_at?->toIso8601String(),
            'download_url' => '/partner/portal/documents/'.$document->id.'/download',
            'created_at' => $document->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentFieldAgent(FieldAgent $agent): array
    {
        return [
            'id' => $agent->id,
            'agent_code' => $agent->agent_code,
            'name' => $agent->user?->name,
            'mobile' => $agent->mobile,
            'email' => $agent->email,
            'assigned_area' => $agent->assigned_area,
            'state' => $agent->state,
            'district' => $agent->district,
            'status' => $agent->status,
            'kyc_status' => $agent->kyc_status,
            'joining_date' => $agent->joining_date?->toDateString(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentRelationshipManager(RelationshipManager $manager): array
    {
        $employee = \App\Models\Employee::where('user_id', $manager->user_id)->first();

        return [
            'id' => $manager->id,
            'rm_code' => $manager->rm_code,
            'name' => $manager->user?->name,
            'mobile' => $manager->user?->mobile,
            'email' => $manager->user?->email,
            'designation' => $employee?->designation,
            'department' => $employee?->department,
            'states' => $manager->states,
            'districts' => $manager->districts,
            'workload_limit' => $manager->workload_limit,
            'status' => $manager->status,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentDraft(ApplicationDraft $draft, bool $detailed = false): array
    {
        $payload = [
            'id' => $draft->id,
            'title' => $draft->title,
            'status' => $draft->status,
            'service_id' => $draft->service_id,
            'product_id' => $draft->product_id,
            'form_id' => $draft->form_id,
            'service_name' => $draft->service?->name,
            'product_name' => $draft->product?->name,
            'last_saved_at' => $draft->last_saved_at?->toIso8601String(),
            'created_at' => $draft->created_at?->toIso8601String(),
            'updated_at' => $draft->updated_at?->toIso8601String(),
        ];

        if ($detailed) {
            $payload['payload'] = $draft->payload;
        }

        return $payload;
    }
}
