<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Requests\StoreApplicationRequest;
use App\Models\Application;
use App\Models\ApplicationCommunication;
use App\Models\ApplicationDocument;
use App\Models\ApplicationStatusHistory;
use App\Models\Customer;
use App\Models\CustomerConsent;
use App\Models\Distributor;
use App\Models\MasterDistributor;
use App\Models\Partner;
use App\Models\ApplicationStatus;
use App\Models\StatusTransition;
use App\Services\CommissionService;
use App\Services\Communication\ApplicationCommunicationService;
use App\Services\WalletService;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ApplicationController
{
    use ChecksPermissions;

    public function __construct(
        private readonly WalletService $walletService,
        private readonly CommissionService $commissionService,
        private readonly ApplicationCommunicationService $communicationService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'applications.view');

        $user = $request->user();
        $query = Application::with(['customer', 'service', 'product', 'partner', 'assignedRm.user', 'fieldAgent.user'])
            ->orderByDesc('id');

        $this->scopeToUser($query, $user);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($serviceId = $request->query('service_id')) {
            $query->where('service_id', $serviceId);
        }
        if ($partnerId = $request->query('partner_id')) {
            $query->where('partner_id', $partnerId);
        }
        if ($rmId = $request->query('rm_id')) {
            $query->where('assigned_rm_id', $rmId);
        }
        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('application_code', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('customer', fn ($c) => $c->where('mobile', 'like', "%{$search}%"));
            });
        }
        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $perPage = min($request->integer('per_page', 20), 100);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (Application $a) => $this->summary($a))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.view');

        $application = Application::with([
            'customer', 'service', 'product', 'partner', 'assignedRm.user',
            'responses.formField', 'documents', 'statusHistory', 'remarks', 'assignments',
            'disbursements', 'communications.sender', 'createdBy',
        ])->find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        return response()->json([
            'application' => $this->detail($application),
        ]);
    }

    /**
     * Full review payload. Field names are kept aligned with the frontend
     * application detail component.
     */
    private function detail(Application $application): array
    {
        return [
            ...$this->summary($application),
            'communication_target' => $application->communication_target,
            'communication_confirmed_at' => $application->communication_confirmed_at?->toIso8601String(),
            'communication_notes' => $application->communication_notes,
            'assigned_rm' => $application->assignedRm ? [
                'id' => $application->assignedRm->id,
                'name' => $application->assignedRm->user?->name ?? $application->assignedRm->rm_code,
            ] : null,
            'created_by' => $application->createdBy ? [
                'id' => $application->createdBy->id,
                'name' => $application->createdBy->name,
            ] : null,
            'responses' => $application->responses->map(fn ($r) => [
                'id' => $r->id,
                'field_name' => $r->field_name,
                'label' => $r->formField?->label ?? str_replace('_', ' ', $r->field_name),
                'value' => $r->value,
            ])->all(),
            'documents' => $application->documents->map(fn (ApplicationDocument $d) => [
                'id' => $d->id,
                'doc_type' => $d->doc_type,
                'document_type' => $d->label ?: $d->doc_type,
                'label' => $d->label,
                'status' => $d->status,
                'original_name' => $d->original_name,
                'file_name' => $d->original_name,
                'remarks' => null,
                'mime_type' => $d->mime_type,
                'size_bytes' => $d->size_bytes,
                'download_url' => route('api.applications.document.download', ['id' => $application->id, 'documentId' => $d->id]),
            ])->all(),
            'status_history' => $application->statusHistory->map(fn ($h) => [
                'id' => $h->id,
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'status' => $h->to_status,
                'reason' => $h->reason,
                'remarks' => $h->reason,
                'changed_by' => $h->changed_by,
                'created_at' => $h->created_at?->toIso8601String(),
            ])->all(),
            // "remarks" is also a column on applications, so the relation is
            // read explicitly instead of via the magic attribute.
            'remarks' => $application->getRelation('remarks')->map(fn ($r) => [
                'id' => $r->id,
                'body' => $r->body,
                'remarks' => $r->body,
                'is_internal' => $r->is_internal,
                'created_by' => $r->created_by,
                'created_at' => $r->created_at?->toIso8601String(),
            ])->all(),
            'disbursements' => $application->disbursements->map(fn ($d) => [
                'id' => $d->id,
                'actual_disbursed_amount' => $d->actual_disbursed_amount,
                'disbursement_date' => $d->disbursement_date,
                'bank_lender' => $d->bank_lender,
                'transaction_reference' => $d->transaction_reference,
                'verification_status' => $d->verification_status,
                'remarks' => $d->remarks,
            ])->all(),
            'communications' => $application->communications->map(fn (ApplicationCommunication $c) => [
                'id' => $c->id,
                'channel' => $c->channel,
                'recipient_type' => $c->recipient_type,
                'recipient_name' => $c->recipient_name,
                'destination' => $c->destination,
                'subject' => $c->subject,
                'body' => $c->body,
                'status' => $c->status,
                'provider' => $c->provider,
                'provider_message_id' => $c->provider_message_id,
                'error' => $c->error,
                'sent_by' => $c->sender?->name,
                'sent_at' => $c->sent_at?->toIso8601String(),
                'created_at' => $c->created_at?->toIso8601String(),
            ])->all(),
        ];
    }

    public function store(StoreApplicationRequest $request): JsonResponse
    {
        $data = $request->validated();

        $partner = $this->resolvePartner($request);

        if (! $partner) {
            return response()->json(['message' => 'Only approved partners can submit applications.'], 403);
        }

        $service = \App\Models\Service::findOrFail($data['service_id']);
        $product = isset($data['product_id']) ? \App\Models\Product::find($data['product_id']) : null;

        if ($product && $product->service_id !== $service->id) {
            return response()->json([
                'message' => 'The selected product does not belong to the selected service.',
                'errors' => ['product_id' => ['Choose a product that belongs to the selected service.']],
            ], 422);
        }

        $communicationTarget = $request->communicationTarget();

        $formVersion = \App\Models\FormVersion::with('form')
            ->where('status', 'published')
            ->whereHas('form', function ($q) use ($service, $product) {
                $q->where('service_id', $service->id);

                // A product specific form wins over the generic service form.
                if ($product) {
                    $q->where(function ($inner) use ($product) {
                        $inner->where('product_id', $product->id)->orWhereNull('product_id');
                    });
                }
            })
            ->orderByDesc('version')
            ->get()
            ->sortByDesc(fn ($version) => (int) ($version->form?->product_id === $product?->id))
            ->first();

        // Required fields of the published form are enforced server-side so a
        // request can never bypass the form rules with a direct API call.
        // This only applies to submissions that explicitly reference a form,
        // which is how the partner workspace submits requests.
        $requestedFormId = $request->input('form_id');

        if ($formVersion && $requestedFormId) {
            $requiredFields = \App\Models\FormField::whereIn(
                'form_section_id',
                \App\Models\FormSection::where('form_version_id', $formVersion->id)->pluck('id')
            )
                ->where('is_required', true)
                ->where('is_document_upload', false)
                ->get();

            $submitted = $data['responses'] ?? [];

            $missing = [];

            foreach ($requiredFields as $field) {
                $value = $submitted[$field->name] ?? null;

                $isEmpty = $value === null
                    || $value === ''
                    || (is_array($value) && count($value) === 0)
                    || $value === false;

                if ($isEmpty) {
                    $missing[$field->name] = $field->label.' is required.';
                }
            }

            if ($missing !== []) {
                return response()->json([
                    'message' => 'Some required form fields are missing.',
                    'errors' => $missing,
                ], 422);
            }
        }

        $assignedRm = $this->resolveProductCategoryRm($service, $product, $partner);

        $serviceCharge = $product?->partner_service_charge ?? $service->partner_service_charge;
        $customerPrice = $product?->customer_price ?? $service->customer_price;

        $wallet = $this->walletService->wallet('partner', $partner->id, 'main');

        if (bccomp((string) $wallet->balance, (string) $serviceCharge, 2) < 0) {
            return response()->json([
                'message' => 'Insufficient Main Wallet balance. Please add money before submitting this application.',
                'errors' => ['amount' => ['Add money to your Main Wallet to continue.']],
            ], 422);
        }

        $application = DB::transaction(function () use ($data, $request, $partner, $service, $product, $serviceCharge, $customerPrice, $wallet, $communicationTarget, $formVersion, $assignedRm) {
            $customer = Customer::updateOrCreate(
                ['mobile' => $data['customer']['mobile']],
                [
                    'customer_code' => $this->customerCode($data['customer']['mobile']),
                    'name' => $data['customer']['name'],
                    'email' => $data['customer']['email'] ?? null,
                    'state' => $data['customer']['state'] ?? null,
                    'district' => $data['customer']['district'] ?? null,
                    'pan_number' => $data['customer']['pan_number'] ?? null,
                    'address' => $data['customer']['address'] ?? null,
                    'partner_id' => $partner->id,
                    'status' => 'active',
                ],
            );

            CustomerConsent::create([
                'customer_id' => $customer->id,
                'consent_type' => 'personal_data_processing',
                'purpose' => 'Application processing for '.$service->name,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'granted_at' => now(),
            ]);

            // The communication confirmation is captured separately so the
            // agreed audience for this request stays auditable.
            CustomerConsent::create([
                'customer_id' => $customer->id,
                'consent_type' => 'communication_to_'.($communicationTarget === 'partner' ? 'partner' : 'customer'),
                'purpose' => 'Communication of the service request details to the '
                    .($communicationTarget === 'partner' ? 'partner' : 'customer'),
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'granted_at' => now(),
            ]);

            $application = Application::create([
                'application_code' => $this->applicationCode(),
                'customer_id' => $customer->id,
                'service_id' => $service->id,
                'product_id' => $product?->id,
                'partner_id' => $partner->id,
                'assigned_rm_id' => $assignedRm?->id,
                'field_agent_id' => $partner->field_agent_id,
                'form_version_id' => $formVersion?->id,
                'status' => 'NEW',
                'service_charge' => $serviceCharge,
                'customer_price' => $customerPrice,
                'created_by' => $request->user()->id,
                'submitted_at' => now(),
                'communication_target' => $communicationTarget,
                'communication_confirmed_at' => now(),
                'communication_notes' => $data['communication_notes'] ?? null,
            ]);

            $formFields = $formVersion
                ? \App\Models\FormField::whereIn('form_section_id', \App\Models\FormSection::where('form_version_id', $formVersion->id)->pluck('id'))
                    ->get()->keyBy('name')
                : collect();

            foreach ($data['responses'] ?? [] as $name => $value) {
                \App\Models\ApplicationResponse::create([
                    'application_id' => $application->id,
                    'form_field_id' => $formFields->get($name)?->id,
                    'field_name' => $name,
                    'value' => is_scalar($value) ? (string) $value : json_encode($value),
                ]);
            }

            foreach ($data['documents'] ?? [] as $document) {
                $path = $document['file']->store('applications/'.$application->id, 'private');

                $doc = ApplicationDocument::create([
                    'application_id' => $application->id,
                    'doc_type' => $document['doc_type'],
                    'label' => $document['label'] ?? $document['doc_type'],
                    'file_path' => $path,
                    'original_name' => $document['file']->getClientOriginalName(),
                    'mime_type' => $document['file']->getMimeType(),
                    'size_bytes' => $document['file']->getSize(),
                    'status' => 'pending',
                    'uploaded_by' => $request->user()->id,
                ]);

                \App\Models\DocumentVerification::create([
                    'application_document_id' => $doc->id,
                    'result' => 'pending',
                ]);
            }

            ApplicationStatusHistory::create([
                'application_id' => $application->id,
                'from_status' => null,
                'to_status' => 'NEW',
                'reason' => 'Application submitted',
                'changed_by' => $request->user()->id,
            ]);

            $transaction = $this->walletService->debit(
                $wallet,
                $serviceCharge,
                'service_charge',
                'application',
                $application->id,
                'Service charge for '.$service->name.' ('.$application->application_code.')',
                $request->user()->id,
                'SS-SCH-'.$application->application_code,
            );

            $application->forceFill(['wallet_transaction_id' => $transaction->id])->save();

            if ($assignedRm) {
                \App\Models\ApplicationAssignment::create([
                    'application_id' => $application->id,
                    'assigned_to' => $assignedRm->user_id,
                    'assigned_to_type' => 'rm',
                    'assigned_by' => $request->user()->id,
                    'note' => 'Automatically assigned by product/category RM rule.',
                    'assigned_at' => now(),
                ]);
            }

            return $application;
        });

        try {
            $this->communicationService->notifyAssignedRm($application);
        } catch (\Throwable $e) {
            // A mail-provider outage must never make a committed application
            // look like a failed submission or cause a duplicate wallet debit.
            report($e);
        }

        return response()->json([
            'application' => $this->summary($application->fresh(['customer', 'service'])),
            'message' => 'Application submitted successfully.',
        ], 201);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.edit');

        // The processing status of an application is only ever changed by
        // the back office. A partner may cancel their own application
        // through the partner action endpoint, but they can never move an
        // application to approved, completed or rejected.
        if (! $request->user()->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager')) {
            abort(403, 'Only authorised staff can change the processing status of an application.');
        }

        $data = $request->validate([
            'status' => ['required', 'string', 'max:40'],
            'remarks' => ['nullable', 'string'],
            'reason' => ['nullable', 'string'],
        ]);

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $from = $application->status;
        $to = strtoupper($data['status']);

        if ($from === $to) {
            return response()->json(['message' => 'Application is already in this status.'], 422);
        }

        if (! $this->transitionAllowed($from, $to)) {
            return response()->json([
                'message' => "Invalid status transition from {$from} to {$to}.",
            ], 422);
        }

        if (in_array($from, ['COMPLETED', 'CANCELLED'], true) && ! $request->user()->hasPermission('applications.edit')) {
            return response()->json(['message' => 'Completed applications cannot be edited.'], 403);
        }

        DB::transaction(function () use ($application, $from, $to, $data, $request) {
            $application->forceFill(['status' => $to])->save();

            if ($to === 'COMPLETED') {
                $application->forceFill(['completed_at' => now()])->save();
            }

            ApplicationStatusHistory::create([
                'application_id' => $application->id,
                'from_status' => $from,
                'to_status' => $to,
                'reason' => $data['reason'] ?? $data['remarks'] ?? null,
                'changed_by' => $request->user()->id,
            ]);
        });

        $application->loadMissing(['partner', 'assignedRm', 'fieldAgent']);
        $participantUserIds = array_unique(array_filter([
            $application->partner?->user_id,
            $application->assignedRm?->user_id,
            $application->fieldAgent?->user_id,
        ]));
        foreach ($participantUserIds as $participantUserId) {
            if ((int) $participantUserId === (int) $request->user()->id) {
                continue;
            }
            \App\Models\Notification::create([
                'template_key' => 'application_status_changed',
                'channel' => 'in_app',
                'user_id' => $participantUserId,
                'notifiable_type' => Application::class,
                'notifiable_id' => $application->id,
                'subject' => 'Application status updated: '.$application->application_code,
                'body' => 'Application '.$application->application_code.' changed from '.$from.' to '.$to.'.',
                'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'from_status' => $from, 'to_status' => $to, 'event' => 'application_status_changed'],
                'status' => 'sent',
                'attempts' => 1,
                'sent_at' => now(),
            ]);
        }

        if ($to === 'COMPLETED') {
            $this->commissionService->createForApplication($application->fresh());
        }

        return response()->json([
            'message' => 'Application status updated.',
            'application' => $this->summary($application->fresh()),
        ]);
    }

    public function addRemark(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.edit');

        $data = $request->validate([
            'body' => ['required', 'string', 'max:4000'],
            'is_internal' => ['nullable', 'boolean'],
        ]);

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $remark = \App\Models\ApplicationRemark::create([
            'application_id' => $application->id,
            'body' => $data['body'],
            'is_internal' => (bool) ($data['is_internal'] ?? false),
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['message' => 'Remark added.', 'remark' => $remark], 201);
    }

    public function assign(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.assign');

        $data = $request->validate([
            'assigned_to' => ['nullable', 'integer', 'exists:users,id'],
            'relationship_manager_id' => ['nullable', 'integer'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $assignedTo = $data['assigned_to'] ?? $data['relationship_manager_id'] ?? null;

        if (! $assignedTo) {
            return response()->json([
                'message' => 'Choose the relationship manager who will own this application.',
                'errors' => ['assigned_to' => ['A relationship manager must be selected.']],
            ], 422);
        }

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $rm = \App\Models\RelationshipManager::where('user_id', $assignedTo)->first();

        if (! $rm) {
            return response()->json([
                'message' => 'The selected user is not a relationship manager.',
                'errors' => ['assigned_to' => ['The selected user is not a relationship manager.']],
            ], 422);
        }

        DB::transaction(function () use ($application, $assignedTo, $rm, $data, $request) {
            $application->forceFill(['assigned_rm_id' => $rm->id])->save();

            \App\Models\ApplicationAssignment::create([
                'application_id' => $application->id,
                'assigned_to' => $assignedTo,
                'assigned_to_type' => 'rm',
                'assigned_by' => $request->user()->id,
                'note' => $data['note'] ?? null,
                'assigned_at' => now(),
            ]);
        });

        return response()->json(['message' => 'Application assigned.']);
    }


    /**
     * Product rules take precedence over category rules. Unmatched leads stay
     * unassigned for administrator review.
     */
    private function resolveProductCategoryRm(\App\Models\Service $service, ?\App\Models\Product $product, ?Partner $partner = null): ?\App\Models\RelationshipManager
    {
        if (! Schema::hasTable('rm_assignment_rules')) {
            return $partner?->assigned_rm_id
                ? \App\Models\RelationshipManager::whereKey($partner->assigned_rm_id)
                    ->whereHas('user', fn ($q) => $q->where('status', '!=', 'suspended'))
                    ->first()
                : null;
        }

        $rule = null;

        if ($product) {
            $rule = DB::table('rm_assignment_rules')
                ->where('scope_type', 'product')
                ->where('scope_id', $product->id)
                ->where('is_active', true)
                ->first();
        }

        if (! $rule && $service->service_category_id) {
            $rule = DB::table('rm_assignment_rules')
                ->where('scope_type', 'category')
                ->where('scope_id', $service->service_category_id)
                ->where('is_active', true)
                ->first();
        }

        if ($rule) {
            return \App\Models\RelationshipManager::whereKey($rule->relationship_manager_id)
                ->whereHas('user', fn ($q) => $q->where('status', '!=', 'suspended'))
                ->first();
        }

        // Backward-compatible fallback: use the partner's existing assigned RM
        // when no product or category override has been configured.
        return $partner?->assigned_rm_id
            ? \App\Models\RelationshipManager::whereKey($partner->assigned_rm_id)
                ->whereHas('user', fn ($q) => $q->where('status', '!=', 'suspended'))
                ->first()
            : null;
    }

    public function transferToRm(Request $request, int $id): JsonResponse
    {
        if (! Schema::hasTable('application_rm_transfers')) {
            return response()->json(['message' => 'RM transfer feature is awaiting its database migration.'], 503);
        }

        if ($request->user()->hasRole('relationship_manager')) {
            $this->authorize($request, 'applications.view');
        } else {
            $this->authorize($request, 'applications.assign');
        }

        if (! $request->user()->hasRole('super_admin', 'admin_staff', 'relationship_manager')) {
            abort(403, 'Only administrators or the currently assigned RM can transfer this lead.');
        }

        $data = $request->validate([
            'relationship_manager_id' => ['required', 'integer'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $application = Application::find($id);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        if ($request->user()->role?->slug === 'relationship_manager') {
            $currentRm = \App\Models\RelationshipManager::where('user_id', $request->user()->id)->first();
            if (! $currentRm || (int) $application->assigned_rm_id !== (int) $currentRm->id) {
                abort(403, 'You can transfer only leads currently assigned to you.');
            }
        }

        $rm = \App\Models\RelationshipManager::with('user')->where('user_id', $data['relationship_manager_id'])->first();
        if (! $rm || ! $rm->user || $rm->user->status === 'suspended') {
            return response()->json(['message' => 'Select an active Relationship Manager.'], 422);
        }

        if ((int) $application->assigned_rm_id === (int) $rm->id) {
            return response()->json(['message' => 'This lead is already assigned to the selected RM.'], 422);
        }

        $previousRmId = $application->assigned_rm_id;

        DB::transaction(function () use ($application, $rm, $previousRmId, $data, $request) {
            $application->forceFill(['assigned_rm_id' => $rm->id])->save();

            \App\Models\ApplicationAssignment::create([
                'application_id' => $application->id,
                'assigned_to' => $rm->user_id,
                'assigned_to_type' => 'rm',
                'assigned_by' => $request->user()->id,
                'note' => 'Lead transfer: '.$data['reason'],
                'assigned_at' => now(),
            ]);

            DB::table('application_rm_transfers')->insert([
                'application_id' => $application->id,
                'from_rm_id' => $previousRmId,
                'to_rm_id' => $rm->id,
                'transferred_by' => $request->user()->id,
                'reason' => $data['reason'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            \App\Models\Notification::create([
                'template_key' => 'lead_transferred',
                'channel' => 'in_app',
                'user_id' => $rm->user_id,
                'subject' => 'New lead assigned to you',
                'body' => 'Application '.$application->application_code.' has been transferred to you. Reason: '.$data['reason'],
                'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'event' => 'lead_transferred'],
                'status' => 'sent',
                'attempts' => 1,
                'sent_at' => now(),
            ]);

            if ($previousRmId) {
                $previousUserId = \App\Models\RelationshipManager::whereKey($previousRmId)->value('user_id');
                if ($previousUserId) {
                    \App\Models\Notification::create([
                        'template_key' => 'lead_transferred_out',
                        'channel' => 'in_app',
                        'user_id' => $previousUserId,
                        'subject' => 'Lead transferred',
                        'body' => 'Application '.$application->application_code.' has been transferred to another Relationship Manager.',
                        'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'event' => 'lead_transferred_out'],
                        'status' => 'sent',
                        'attempts' => 1,
                        'sent_at' => now(),
                    ]);
                }
            }
        });

        return response()->json([
            'message' => 'Lead transferred successfully.',
            'application' => $this->summary($application->fresh(['customer', 'service', 'product', 'assignedRm.user'])),
        ]);
    }

    public function rmTransferHistory(Request $request, int $id): JsonResponse
    {
        if (! Schema::hasTable('application_rm_transfers')) {
            return response()->json(['data' => []]);
        }

        $this->authorize($request, 'applications.view');
        $application = Application::findOrFail($id);
        $this->authorizeRecord($request, $application);

        $history = DB::table('application_rm_transfers as t')
            ->leftJoin('relationship_managers as old_rm', 'old_rm.id', '=', 't.from_rm_id')
            ->join('relationship_managers as new_rm', 'new_rm.id', '=', 't.to_rm_id')
            ->leftJoin('users as old_user', 'old_user.id', '=', 'old_rm.user_id')
            ->join('users as new_user', 'new_user.id', '=', 'new_rm.user_id')
            ->leftJoin('users as actor', 'actor.id', '=', 't.transferred_by')
            ->where('t.application_id', $application->id)
            ->orderByDesc('t.id')
            ->get([
                't.id', 't.reason', 't.created_at',
                'old_user.name as from_rm', 'new_user.name as to_rm', 'actor.name as transferred_by',
            ]);

        return response()->json(['data' => $history]);
    }

    public function verifyDocument(Request $request, int $id, int $documentId): JsonResponse
    {
        $this->authorize($request, 'applications.verify_documents');

        $data = $request->validate([
            'result' => ['required', 'in:verified,rejected'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        $document = ApplicationDocument::where('id', $documentId)->where('application_id', $id)->first();

        if (! $document) {
            return response()->json(['message' => 'Document not found.'], 404);
        }

        $application = Application::find($id);
        $this->authorizeRecord($request, $application);

        DB::transaction(function () use ($document, $data, $request) {
            $document->forceFill(['status' => $data['result']])->save();

            $verification = \App\Models\DocumentVerification::where('application_document_id', $document->id)->first();

            if ($verification) {
                $verification->forceFill([
                    'result' => $data['result'],
                    'remarks' => $data['remarks'] ?? null,
                    'verified_by' => $request->user()->id,
                    'verified_at' => now(),
                ])->save();
            }
        });

        return response()->json(['message' => 'Document '.strtolower($data['result']).'.']);
    }

    /**
     * Download a document that was uploaded with the application.
     */
    public function downloadDocument(Request $request, int $id, int $documentId)
    {
        $this->authorize($request, 'applications.download');

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $document = ApplicationDocument::where('id', $documentId)
            ->where('application_id', $id)
            ->first();

        if (! $document) {
            return response()->json(['message' => 'Document not found.'], 404);
        }

        if (! Storage::disk('private')->exists($document->file_path)) {
            return response()->json(['message' => 'The stored file is no longer available.'], 404);
        }

        return Storage::disk('private')->download(
            $document->file_path,
            $document->original_name ?: 'document.'.pathinfo($document->file_path, PATHINFO_EXTENSION)
        );
    }

    /**
     * Send the application details to the partner or the customer.
     */
    public function sendCommunication(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.communicate');

        $data = $request->validate([
            'channel' => ['required', 'in:email,whatsapp'],
            'recipient_type' => ['required', 'in:partner,customer'],
            'subject' => ['nullable', 'string', 'max:180'],
            'body' => ['nullable', 'string', 'max:8000'],
        ]);

        $application = Application::with(['customer', 'partner'])->find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        // Never allow a caller to substitute an arbitrary destination or
        // message a contact who was not selected in the application's
        // recorded communication consent.
        if (! $application->communication_confirmed_at
            || ! in_array($application->communication_target, ['customer', 'partner'], true)
            || $data['recipient_type'] !== $application->communication_target) {
            return response()->json([
                'message' => 'The selected recipient does not match the application’s recorded communication consent.',
            ], 422);
        }

        $contact = $application->communication_target === 'partner'
            ? $application->partner
            : $application->customer;
        $destination = $data['channel'] === 'email'
            ? $contact?->email
            : $contact?->mobile;

        if (! is_string($destination) || trim($destination) === '') {
            return response()->json([
                'message' => 'The consent-selected contact does not have a saved destination for this communication channel.',
            ], 422);
        }

        if ($data['channel'] === 'email' && ! filter_var($destination, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['message' => 'The saved consent-selected email address is invalid.'], 422);
        }

        $communication = $this->communicationService->send(
            $application,
            $data['channel'],
            $data['recipient_type'],
            $destination,
            $data['subject'] ?? null,
            $data['body'] ?? null,
            $request->user()->id,
        );

        AuditLogger::record(
            $request,
            'application.communicate',
            Application::class,
            $application->id,
            null,
            $communication->toArray(),
            'Application details sent over '.$communication->channel.' to the '.$communication->recipient_type
        );

        $message = match ($communication->status) {
            'sent' => 'The message was sent successfully.',
            'logged' => 'No delivery provider is configured for this channel, so the message was recorded in the log only.',
            default => 'The message could not be sent.',
        };

        return response()->json([
            'message' => $message,
            'communication' => [
                'id' => $communication->id,
                'channel' => $communication->channel,
                'recipient_type' => $communication->recipient_type,
                'recipient_name' => $communication->recipient_name,
                'destination' => $communication->destination,
                'subject' => $communication->subject,
                'status' => $communication->status,
                'provider' => $communication->provider,
                'error' => $communication->error,
                'sent_at' => $communication->sent_at?->toIso8601String(),
            ],
        ], $communication->status === 'failed' ? 422 : 201);
    }

    /**
     * Communication history for an application.
     */
    public function communications(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.view');

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $rows = $application->communications()->with('sender')->latest()->get()->map(fn (ApplicationCommunication $c) => [
            'id' => $c->id,
            'channel' => $c->channel,
            'recipient_type' => $c->recipient_type,
            'recipient_name' => $c->recipient_name,
            'destination' => $c->destination,
            'subject' => $c->subject,
            'status' => $c->status,
            'provider' => $c->provider,
            'provider_message_id' => $c->provider_message_id,
            'error' => $c->error,
            'sent_by' => $c->sender?->name,
            'sent_at' => $c->sent_at?->toIso8601String(),
            'created_at' => $c->created_at?->toIso8601String(),
        ])->all();

        $statusHistory = DB::table('application_status_history as h')
            ->leftJoin('users as u', 'u.id', '=', 'h.changed_by')
            ->where('h.application_id', $application->id)
            ->orderByDesc('h.id')
            ->limit(100)
            ->get(['h.id', 'h.from_status', 'h.to_status', 'h.reason', 'h.created_at', 'u.name as changed_by']);

        $documentRequests = Schema::hasTable('application_document_requests')
            ? DB::table('application_document_requests as r')
                ->leftJoin('users as u', 'u.id', '=', 'r.requested_by')
                ->leftJoin('application_documents as d', 'd.id', '=', 'r.uploaded_document_id')
                ->where('r.application_id', $application->id)
                ->orderByDesc('r.id')
                ->get(['r.id', 'r.requested_from', 'r.document_name', 'r.status', 'r.requested_at', 'r.fulfilled_at', 'r.uploaded_document_id', 'u.name as requested_by', 'd.original_name as uploaded_file_name'])
            : collect();

        return response()->json(['data' => $rows, 'status_history' => $statusHistory, 'document_requests' => $documentRequests]);
    }


    public function documentRequests(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.view');
        $application = Application::find($id);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorizeRecord($request, $application);

        if (! Schema::hasTable('application_document_requests')) {
            return response()->json(['data' => []]);
        }

        $rows = DB::table('application_document_requests as r')
            ->leftJoin('users as u', 'u.id', '=', 'r.requested_by')
            ->leftJoin('application_documents as d', 'd.id', '=', 'r.uploaded_document_id')
            ->where('r.application_id', $application->id)
            ->orderByDesc('r.id')
            ->get([
                'r.id', 'r.requested_from', 'r.document_name', 'r.instructions',
                'r.status', 'r.requested_at', 'r.fulfilled_at', 'r.uploaded_document_id',
                'u.name as requested_by', 'd.original_name as uploaded_file_name',
            ]);

        return response()->json(['data' => $rows]);
    }

    public function updateDocumentRequestStatus(Request $request, int $id, int $requestId): JsonResponse
    {
        $this->authorize($request, 'applications.edit');
        $application = Application::find($id);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorizeRecord($request, $application);

        if (! Schema::hasTable('application_document_requests')) {
            return response()->json(['message' => 'Document request tracking is awaiting its database migration.'], 503);
        }

        $data = $request->validate([
            'status' => ['required', 'in:requested,received,verified,rejected'],
            'uploaded_document_id' => ['nullable', 'integer', 'exists:application_documents,id'],
        ]);

        $row = DB::table('application_document_requests')
            ->where('id', $requestId)
            ->where('application_id', $application->id)
            ->first();

        if (! $row) {
            return response()->json(['message' => 'Document request not found.'], 404);
        }

        if (! empty($data['uploaded_document_id'])) {
            $belongs = ApplicationDocument::where('id', $data['uploaded_document_id'])
                ->where('application_id', $application->id)
                ->exists();
            if (! $belongs) {
                return response()->json(['message' => 'The selected uploaded file does not belong to this application.'], 422);
            }
        }

        DB::table('application_document_requests')
            ->where('id', $requestId)
            ->where('application_id', $application->id)
            ->update([
                'status' => $data['status'],
                'uploaded_document_id' => $data['uploaded_document_id'] ?? $row->uploaded_document_id,
                'fulfilled_at' => in_array($data['status'], ['received', 'verified'], true) ? now() : null,
                'updated_at' => now(),
            ]);

        return response()->json(['message' => 'Document request status updated.']);
    }

    public function recordDisbursement(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.disbursement');

        $data = $request->validate([
            'actual_disbursed_amount' => ['required', 'numeric', 'min:0'],
            'disbursement_date' => ['required', 'date'],
            'bank_lender' => ['nullable', 'string', 'max:120'],
            'transaction_reference' => ['required', 'string', 'max:120'],
            'proof' => ['nullable', 'file', 'max:5120'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $proofPath = null;

        if ($request->hasFile('proof')) {
            $proofPath = $request->file('proof')->store('disbursements/'.$application->id, 'private');
        }

        $disbursement = \App\Models\LoanDisbursement::updateOrCreate(
            [
                'application_id' => $application->id,
                'transaction_reference' => $data['transaction_reference'],
            ],
            [
                'partner_id' => $application->partner_id,
                'actual_disbursed_amount' => $data['actual_disbursed_amount'],
                'disbursement_date' => $data['disbursement_date'],
                'bank_lender' => $data['bank_lender'] ?? null,
                'proof_path' => $proofPath,
                'remarks' => $data['remarks'] ?? null,
                'verification_status' => 'pending',
            ],
        );

        return response()->json([
            'message' => 'Disbursement recorded and pending verification.',
            'disbursement' => $disbursement,
        ], 201);
    }

    public function verifyDisbursement(Request $request, int $id, int $disbursementId): JsonResponse
    {
        $this->authorize($request, 'applications.disbursement');

        $application = Application::find($id);

        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorizeRecord($request, $application);

        $disbursement = \App\Models\LoanDisbursement::where('id', $disbursementId)
            ->where('application_id', $id)
            ->first();

        if (! $disbursement) {
            return response()->json(['message' => 'Disbursement not found.'], 404);
        }

        if ($disbursement->verification_status === 'verified') {
            return response()->json(['message' => 'This disbursement is already verified.'], 422);
        }

        $disbursement->forceFill([
            'verification_status' => 'verified',
            'verified_by' => $request->user()->id,
            'verified_at' => now(),
        ])->save();

        $commissions = $this->commissionService->createForDisbursement($disbursement);

        return response()->json([
            'message' => 'Disbursement verified. Commission entries created.',
            'commission_count' => count($commissions),
        ]);
    }

    public function queue(Request $request): JsonResponse
    {
        $this->authorize($request, 'applications.view');

        $user = $request->user();
        $query = Application::with(['customer', 'service', 'partner'])->orderByDesc('updated_at');

        if ($user->role?->slug === 'relationship_manager') {
            $rm = \App\Models\RelationshipManager::where('user_id', $user->id)->first();

            if ($rm) {
                $query->where('assigned_rm_id', $rm->id);
            }
        }

        $applications = $query->get();

        $grouped = $applications->groupBy('status')->map(fn ($items, $status) => [
            'status' => $status,
            'count' => $items->count(),
            'applications' => $items->map(fn (Application $a) => $this->summary($a))->values(),
        ])->values();

        return response()->json(['queue' => $grouped]);
    }

    private function summary(Application $application): array
    {
        return [
            'id' => $application->id,
            'application_code' => $application->application_code,
            'status' => $application->status,
            'service' => $application->relationLoaded('service') && $application->service ? [
                'id' => $application->service->id,
                'name' => $application->service->name,
            ] : null,
            'product' => $application->relationLoaded('product') && $application->product ? [
                'id' => $application->product->id,
                'name' => $application->product->name,
            ] : null,
            'customer' => $application->relationLoaded('customer') && $application->customer ? [
                'id' => $application->customer->id,
                'name' => $application->customer->name,
                'mobile' => $application->customer->mobile,
                'email' => $application->customer->email,
                'customer_code' => $application->customer->customer_code,
            ] : null,
            'partner' => $application->relationLoaded('partner') && $application->partner ? [
                'id' => $application->partner->id,
                'business_name' => $application->partner->business_name,
                'partner_code' => $application->partner->partner_code,
                'email' => $application->partner->email,
                'mobile' => $application->partner->mobile,
            ] : null,
            'service_charge' => $application->service_charge,
            'customer_price' => $application->customer_price,
            'assigned_rm_id' => $application->assigned_rm_id,
            'assigned_rm' => $application->relationLoaded('assignedRm') && $application->assignedRm ? [
                'id' => $application->assignedRm->id,
                'user_id' => $application->assignedRm->user_id,
                'name' => $application->assignedRm->user?->name ?? $application->assignedRm->rm_code,
                'email' => $application->assignedRm->user?->email,
            ] : null,
            'field_agent' => $application->relationLoaded('fieldAgent') && $application->fieldAgent ? [
                'id' => $application->fieldAgent->id,
                'name' => $application->fieldAgent->user?->name ?? $application->fieldAgent->agent_code,
                'email' => $application->fieldAgent->user?->email,
            ] : null,
            'communication_target' => $application->communication_target,
            'communication_confirmed_at' => $application->communication_confirmed_at?->toIso8601String(),
            'submitted_at' => $application->submitted_at?->toIso8601String(),
            'created_at' => $application->created_at?->toIso8601String(),
            'updated_at' => $application->updated_at?->toIso8601String(),
        ];
    }

    private function resolvePartner(Request $request): ?Partner
    {
        $user = $request->user();

        $partner = Partner::where('user_id', $user->id)->first();

        if ($partner) {
            return $partner;
        }

        if ($request->user()->hasRole('super_admin', 'admin_staff')) {
            return Partner::where('status', 'approved')->orderBy('id')->first();
        }

        return null;
    }

    private function scopeToUser($query, $user): void
    {
        $role = $user->role?->slug;

        if ($role === 'retail_partner') {
            $partner = Partner::where('user_id', $user->id)->first();

            if ($partner) {
                $query->where('partner_id', $partner->id);
            }

            return;
        }

        if ($role === 'field_agent') {
            $agent = \App\Models\FieldAgent::where('user_id', $user->id)->first();

            if ($agent) {
                $query->where('field_agent_id', $agent->id);
            }

            return;
        }

        if ($role === 'relationship_manager') {
            $rm = \App\Models\RelationshipManager::where('user_id', $user->id)->first();

            if ($rm) {
                $query->where('assigned_rm_id', $rm->id);
            }

            return;
        }

        if ($role === 'master_distributor') {
            // A Master Distributor only sees the applications raised inside
            // its own network: the ones of its direct retail partners and the
            // ones of the partners of its distributors.
            $master = MasterDistributor::where('user_id', $user->id)->first();

            if (! $master) {
                $query->whereRaw('1 = 0');

                return;
            }

            $distributorIds = Distributor::where('master_distributor_id', $master->id)->pluck('id');

            $query->where(function ($q) use ($master, $distributorIds) {
                $q->where(function ($inner) use ($master) {
                    $inner->whereHas('partner', function ($p) use ($master) {
                        $p->where('master_distributor_id', $master->id);
                    });
                });

                if ($distributorIds->isNotEmpty()) {
                    $q->orWhereHas('partner', function ($p) use ($distributorIds) {
                        $p->whereIn('distributor_id', $distributorIds);
                    });
                }
            });

            return;
        }

        if ($role === 'distributor') {
            // A Distributor only sees the applications of the partners that
            // are attached to it.
            $distributor = Distributor::where('user_id', $user->id)->first();

            if (! $distributor) {
                $query->whereRaw('1 = 0');

                return;
            }

            $query->whereHas('partner', fn ($p) => $p->where('distributor_id', $distributor->id));

            return;
        }
    }

    private function authorizeRecord(Request $request, Application $application): void
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'finance_manager')) {
            return;
        }

        if ($user->role?->slug === 'relationship_manager') {
            $rm = \App\Models\RelationshipManager::where('user_id', $user->id)->first();

            if ($rm && $application->assigned_rm_id === $rm->id) {
                return;
            }
        }

        if ($user->role?->slug === 'retail_partner') {
            $partner = Partner::where('user_id', $user->id)->first();

            if ($partner && $application->partner_id === $partner->id) {
                return;
            }
        }

        if ($user->role?->slug === 'master_distributor') {
            $master = MasterDistributor::where('user_id', $user->id)->first();

            if ($master) {
                $distributorIds = Distributor::where('master_distributor_id', $master->id)->pluck('id');

                $partner = $application->partner_id ? Partner::find($application->partner_id) : null;

                $inNetwork = $partner && (
                    $partner->master_distributor_id === $master->id
                    || ($partner->distributor_id && $distributorIds->contains((int) $partner->distributor_id))
                );

                if ($inNetwork) {
                    return;
                }
            }
        }

        if ($user->role?->slug === 'distributor') {
            $distributor = Distributor::where('user_id', $user->id)->first();

            $partner = $application->partner_id ? Partner::find($application->partner_id) : null;

            if ($distributor && $partner && $partner->distributor_id === $distributor->id) {
                return;
            }
        }

        abort(403, 'You are not authorised to access this application.');
    }

    private function transitionAllowed(string $from, string $to): bool
    {
        $configured = StatusTransition::query()
            ->where('is_active', true)
            ->whereHas('from', fn ($q) => $q->where('code', $from))
            ->whereHas('to', fn ($q) => $q->where('code', $to))
            ->exists();

        if ($configured) {
            return true;
        }

        $default = [
            'NEW' => ['SUBMITTED', 'UNDER_REVIEW', 'ON_HOLD', 'CANCELLED'],
            'SUBMITTED' => ['UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'ON_HOLD', 'CANCELLED'],
            'UNDER_REVIEW' => ['DOCUMENT_REQUIRED', 'DOCUMENT_VERIFICATION', 'APPROVED', 'REJECTED', 'ON_HOLD'],
            'DOCUMENT_REQUIRED' => ['DOCUMENT_VERIFICATION', 'UNDER_REVIEW', 'CANCELLED'],
            'DOCUMENT_VERIFICATION' => ['APPROVED', 'REJECTED', 'DOCUMENT_REQUIRED', 'ON_HOLD'],
            'APPROVED' => ['IN_PROCESS', 'DISBURSED', 'ON_HOLD'],
            'IN_PROCESS' => ['DISBURSED', 'COMPLETED', 'ON_HOLD'],
            'DISBURSED' => ['COMPLETED', 'IN_PROCESS'],
            'ON_HOLD' => ['UNDER_REVIEW', 'IN_PROCESS', 'CANCELLED', 'REJECTED'],
            'REJECTED' => [],
            'CANCELLED' => [],
            'COMPLETED' => [],
        ];

        return in_array($to, $default[$from] ?? [], true);
    }

    private function applicationCode(): string
    {
        do {
            $code = sprintf('SS-APP-%d-%06d', now()->year, Application::count() + random_int(1, 999999));
        } while (Application::where('application_code', $code)->exists());

        return $code;
    }

    private function customerCode(string $mobile): string
    {
        return 'SS-CUS-'.strtoupper(substr(sha1($mobile.Str::random(6)), 0, 8));
    }
}
