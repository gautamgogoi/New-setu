<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationDocument;
use App\Models\ApplicationDraft;
use App\Models\ApplicationStatusHistory;
use App\Models\Customer;
use App\Models\DocumentRule;
use App\Models\Partner;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Services\ApplicationActionService;
use App\Services\MarketplaceService;
use App\Support\AuditLogger;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\HeaderUtils;

/**
 * The Retail Partner's own view of their applications.
 *
 * Every endpoint resolves the partner from the authenticated user's account,
 * so a partner can only ever reach their own applications. The action set on
 * every application is decided by `ApplicationActionService`, which reads the
 * admin managed matrix, the service type capabilities and the runtime state
 * of the record. The frontend renders what this controller returns; it never
 * decides for itself what a partner may do.
 */
class PartnerApplicationController extends Controller
{
    use InteractsWithApi;

    /**
     * The statuses that make up each summary card.
     *
     * @var array<string, array<int, string>>
     */
    public const COUNT_BUCKETS = [
        'new' => ['NEW', 'SUBMITTED'],
        'under_review' => ['UNDER_REVIEW', 'DOCUMENT_VERIFICATION'],
        'action_required' => ['DOCUMENT_REQUIRED', 'ON_HOLD'],
        'approved' => ['APPROVED'],
        'completed' => ['COMPLETED'],
        'rejected' => ['REJECTED'],
    ];

    public function __construct(
        private readonly ApplicationActionService $actions,
        private readonly MarketplaceService $marketplace,
    ) {}

    /*
    |--------------------------------------------------------------------------
    | List
    |--------------------------------------------------------------------------
    */

    /**
     * The partner's applications with every filter the page offers.
     */
    public function index(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $query = Application::query()
            ->with(['customer', 'service.category', 'product', 'partner', 'assignedRm.user'])
            ->where('partner_id', $partner->id);

        $this->applyFilters($request, $query);

        $sort = strtolower((string) $request->query('sort', 'latest'));

        $query->orderBy($sort === 'oldest' ? 'created_at' : 'created_at', $sort === 'oldest' ? 'asc' : 'desc')
            ->orderByDesc('id');

        $perPage = $this->perPage($request, 20, 100);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => $paginator->getCollection()->map(fn (Application $a) => $this->row($a, $request))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'counts' => $this->counts($request),
            'drafts' => $this->draftSummary($partner),
        ]);
    }

    /**
     * The filter options the page needs: statuses, categories and services.
     */
    public function filters(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $applicationIds = Application::where('partner_id', $partner->id)->select('id');

        $services = Service::query()
            ->whereIn('id', Application::where('partner_id', $partner->id)->distinct()->select('service_id'))
            ->orderBy('name')
            ->get(['id', 'name', 'service_category_id', 'service_type'])
            ->map(fn (Service $service) => [
                'id' => $service->id,
                'name' => $service->name,
                'category_id' => $service->service_category_id,
                'service_type' => $service->service_type,
            ]);

        $categories = ServiceCategory::query()
            ->whereIn('id', Service::whereIn('id', Application::where('partner_id', $partner->id)->distinct()->select('service_id'))->distinct()->select('service_category_id'))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (ServiceCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
            ]);

        $statuses = DB::table('application_statuses')
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['code', 'label'])
            ->map(fn ($status) => [
                'code' => $status->code,
                'label' => $status->label,
            ]);

        // Only the statuses the partner actually has records in, plus the
        // full vocabulary so a partner can filter on an empty bucket too.
        return $this->ok([
            'statuses' => $statuses,
            'categories' => $categories,
            'services' => $services,
            'sort_options' => [
                ['value' => 'latest', 'label' => 'Latest first'],
                ['value' => 'oldest', 'label' => 'Oldest first'],
            ],
            'application_count' => $applicationIds->count(),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Detail
    |--------------------------------------------------------------------------
    */

    /**
     * The full detail view of one application.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $application = $this->findOwned($partner, $id);

        $application->load([
            'customer', 'service.category', 'product', 'partner', 'assignedRm.user',
            'responses.formField', 'documents', 'statusHistory', 'remarks',
            'commissionTransactions', 'createdBy',
        ]);

        return $this->ok($this->detail($application, $request));
    }

    /*
    |--------------------------------------------------------------------------
    | Actions
    |--------------------------------------------------------------------------
    */

    /**
     * Cancel an application. The status may only move to CANCELLED when the
     * action matrix allows it for this status and service type.
     */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        $this->actions->assertAllowed($application, $request->user(), 'cancel_application');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $from = $application->status;

        DB::transaction(function () use ($application, $from, $data) {
            $application->forceFill([
                'status' => 'CANCELLED',
                'remarks' => $data['reason'],
            ])->save();

            ApplicationStatusHistory::create([
                'application_id' => $application->id,
                'from_status' => $from,
                'to_status' => 'CANCELLED',
                'reason' => $data['reason'],
                'changed_by' => auth()->id(),
            ]);
        });

        AuditLogger::record(
            $request,
            'application.cancel',
            Application::class,
            $application->id,
            null,
            ['status' => $from],
            ['status' => 'CANCELLED', 'reason' => $data['reason']],
            'Application cancelled by the partner'
        );

        return $this->ok([
            'message' => 'Application cancelled.',
            'application' => $this->detail($application->fresh(), $request),
        ]);
    }

    /**
     * Edit the parts of an application the partner is still allowed to change.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        $this->actions->assertAllowed($application, $request->user(), 'edit_application');

        $data = $request->validate([
            'customer' => ['sometimes', 'array'],
            'customer.name' => ['sometimes', 'string', 'max:120'],
            'customer.email' => ['sometimes', 'nullable', 'email', 'max:180'],
            'customer.state' => ['sometimes', 'nullable', 'string', 'max:80'],
            'customer.district' => ['sometimes', 'nullable', 'string', 'max:80'],
            'customer.address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'responses' => ['sometimes', 'array'],
            'communication_notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($application, $data) {
            if (! empty($data['customer'])) {
                $customer = $application->customer;

                if ($customer) {
                    $customer->fill(array_filter([
                        'name' => $data['customer']['name'] ?? null,
                        'email' => $data['customer']['email'] ?? null,
                        'state' => $data['customer']['state'] ?? null,
                        'district' => $data['customer']['district'] ?? null,
                        'address' => $data['customer']['address'] ?? null,
                    ], fn ($value) => $value !== null))->save();
                }
            }

            if (! empty($data['responses'])) {
                foreach ($data['responses'] as $name => $value) {
                    $response = $application->responses()->where('field_name', $name)->first();

                    if (! $response) {
                        continue;
                    }

                    $response->forceFill([
                        'value' => is_scalar($value) ? (string) $value : json_encode($value),
                    ])->save();
                }
            }

            if (array_key_exists('communication_notes', $data)) {
                $application->forceFill([
                    'communication_notes' => $data['communication_notes'],
                ])->save();
            }
        });

        AuditLogger::record(
            $request,
            'application.edit',
            Application::class,
            $application->id,
            null,
            [],
            $data,
            'Application details updated by the partner'
        );

        return $this->ok([
            'message' => 'Application updated.',
            'application' => $this->detail($application->fresh(['customer', 'service', 'product', 'responses.formField', 'documents', 'statusHistory']), $request),
        ]);
    }

    /**
     * Upload a document against an application.
     */
    public function uploadDocument(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        $this->actions->assertAllowed($application, $request->user(), 'upload_documents');

        $data = $request->validate([
            'doc_type' => ['required', 'string', 'max:80'],
            'label' => ['sometimes', 'nullable', 'string', 'max:120'],
            'file' => ['required', 'file', 'max:5120'],
        ]);

        $rule = DocumentRule::where('service_id', $application->service_id)
            ->where('doc_type', $data['doc_type'])
            ->first();

        $file = $request->file('file');

        $path = $file->store('applications/'.$application->id, 'private');

        $document = ApplicationDocument::create([
            'application_id' => $application->id,
            'document_rule_id' => $rule?->id,
            'doc_type' => $data['doc_type'],
            'label' => $data['label'] ?? $rule?->label ?? $data['doc_type'],
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
            'uploaded_by' => $request->user()->id,
        ]);

        AuditLogger::record(
            $request,
            'application.document.upload',
            ApplicationDocument::class,
            $document->id,
            null,
            [],
            ['application_id' => $application->id, 'doc_type' => $document->doc_type],
            'Document uploaded by the partner'
        );

        return $this->ok([
            'message' => 'Document uploaded and sent for verification.',
            'document' => [
                'id' => $document->id,
                'doc_type' => $document->doc_type,
                'label' => $document->label,
                'status' => $document->status,
                'original_name' => $document->original_name,
                'mime_type' => $document->mime_type,
                'size_bytes' => $document->size_bytes,
                'download_url' => route('api.applications.document.download', ['id' => $application->id, 'documentId' => $document->id]),
                'created_at' => $document->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * Raise a support ticket linked to an application.
     */
    public function createTicket(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        $this->actions->assertAllowed($application, $request->user(), 'contact_support');

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:180'],
            'description' => ['required', 'string', 'max:4000'],
            'priority' => ['sometimes', 'in:low,normal,high,urgent'],
            'category' => ['sometimes', 'string', 'max:60'],
        ]);

        $ticket = DB::transaction(function () use ($data, $application, $request) {
            $ticket = new SupportTicket();
            $ticket->ticket_no = $this->ticketNo();
            $ticket->fill([
                'subject' => $data['subject'],
                // The linked application is recorded on the ticket so the
                // support team always knows which record it is about.
                'description' => $data['description']."\n\nLinked application: ".$application->application_code,
                'category' => $data['category'] ?? 'application',
                'priority' => $data['priority'] ?? 'normal',
                'status' => 'OPEN',
                'requester_type' => 'partner',
                'created_by' => $request->user()->id,
            ]);
            $ticket->save();

            $message = new SupportMessage();
            $message->support_ticket_id = $ticket->id;
            $message->body = $data['description'];
            $message->created_by = $request->user()->id;
            $message->save();

            return $ticket;
        });

        AuditLogger::record(
            $request,
            'application.ticket.create',
            SupportTicket::class,
            $ticket->id,
            null,
            [],
            ['application_id' => $application->id],
            'Support ticket raised against an application'
        );

        return $this->ok([
            'message' => 'Support ticket raised.',
            'ticket' => [
                'id' => $ticket->id,
                'ticket_no' => $ticket->ticket_no,
                'subject' => $ticket->subject,
                'status' => $ticket->status,
                'priority' => $ticket->priority,
                'created_at' => $ticket->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * The tracking history of an application.
     */
    public function track(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        $application->load(['statusHistory', 'documents', 'service', 'product', 'customer']);

        return $this->ok([
            'tracking' => $this->tracking($application),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Downloads
    |--------------------------------------------------------------------------
    */

    /**
     * A PDF summary of one application.
     */
    public function summary(Request $request, int $id)
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        if (! $this->actions->isAllowed($application, $request->user(), 'download_summary')) {
            abort(403, 'Downloading a summary is not available for this application.');
        }

        $application->load(['customer', 'service', 'product', 'responses.formField', 'documents', 'statusHistory', 'assignedRm.user']);

        $filename = 'setuserve-application-'.$application->application_code.'-summary.pdf';

        $pdf = Pdf::loadHTML($this->summaryHtml($application))
            ->setPaper('a4', 'portrait')
            ->setOptions(['isRemoteEnabled' => false, 'isPhpEnabled' => false]);

        AuditLogger::record(
            $request,
            'application.summary.download',
            Application::class,
            $application->id,
            null,
            [],
            [],
            'Application summary downloaded'
        );

        $output = $pdf->output();

        return response($output, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => HeaderUtils::makeDisposition('attachment', $filename, $filename),
            'Content-Length' => (string) strlen($output),
        ]);
    }

    /**
     * A PDF receipt for the service charge of an application.
     */
    public function receipt(Request $request, int $id)
    {
        $partner = $this->partner($request);
        $application = $this->findOwned($partner, $id);

        if (! $this->actions->isAllowed($application, $request->user(), 'download_receipt')) {
            abort(403, 'A receipt is not available for this application.');
        }

        $application->load(['customer', 'service', 'product', 'partner']);

        $transaction = $application->wallet_transaction_id
            ? \App\Models\WalletTransaction::find($application->wallet_transaction_id)
            : null;

        $filename = 'setuserve-application-'.$application->application_code.'-receipt.pdf';

        $pdf = Pdf::loadHTML($this->receiptHtml($application, $transaction))
            ->setPaper('a4', 'portrait')
            ->setOptions(['isRemoteEnabled' => false, 'isPhpEnabled' => false]);

        AuditLogger::record(
            $request,
            'application.receipt.download',
            Application::class,
            $application->id,
            null,
            [],
            [],
            'Application receipt downloaded'
        );

        $output = $pdf->output();

        return response($output, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => HeaderUtils::makeDisposition('attachment', $filename, $filename),
            'Content-Length' => (string) strlen($output),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Internals
    |--------------------------------------------------------------------------
    */

    /**
     * Resolve the partner behind the authenticated user.
     */
    protected function partner(Request $request): Partner
    {
        $user = $request->user();

        abort_if(! $user, 401);

        // A partner only ever reaches these endpoints with the partner
        // application permission. The back-office application permissions are
        // explicitly forbidden for this role.
        abort_unless(
            $user->hasPermission('applications.partner_actions'),
            403,
            'Forbidden: missing permission applications.partner_actions'
        );

        $partner = Partner::where('user_id', $user->id)->first();

        abort_if(! $partner, 403, 'This account is not linked to a partner profile.');

        return $partner;
    }

    /**
     * Find an application that belongs to the partner.
     */
    protected function findOwned(Partner $partner, int $id): Application
    {
        $application = Application::where('partner_id', $partner->id)->find($id);

        abort_if(! $application, 404, 'Application not found.');

        return $application;
    }

    /**
     * The next support ticket number.
     */
    protected function ticketNo(): string
    {
        $prefix = 'SS-TKT-'.now()->year.'-';

        do {
            $sequence = SupportTicket::where('ticket_no', 'like', $prefix.'%')->count() + 1;
            $number = $prefix.str_pad((string) $sequence, 5, '0', STR_PAD_LEFT);
        } while (SupportTicket::where('ticket_no', $number)->exists());

        return $number;
    }

    /**
     * Apply every filter the list page sends.
     *
     * The status filter can be skipped so the summary card counts describe
     * the whole filtered result set rather than one bucket of it.
     */
    private function applyFilters(Request $request, $query, bool $includeStatus = true): void
    {
        if ($includeStatus && $status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($serviceId = $request->query('service_id')) {
            $query->where('service_id', $serviceId);
        }

        if ($categoryId = $request->query('service_category_id')) {
            $query->whereHas('service', fn ($q) => $q->where('service_category_id', $categoryId));
        }

        if ($serviceType = $request->query('service_type')) {
            $query->whereHas('service', fn ($q) => $q->where('service_type', $serviceType));
        }

        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        if ($search = $request->query('search')) {
            $search = trim($search);

            $query->where(function ($q) use ($search) {
                $q->where('application_code', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('customer', fn ($c) => $c->where('mobile', 'like', "%{$search}%"))
                    ->orWhereHas('service', fn ($s) => $s->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('product', fn ($p) => $p->where('name', 'like', "%{$search}%"));
            });
        }
    }

    /**
     * The summary card counts, honouring every filter except the status one
     * so a partner can still see the whole picture of a search.
     */
    private function counts(Request $request): array
    {
        $partner = $this->partner($request);

        $query = Application::query()->where('partner_id', $partner->id);

        // The counts describe the whole filtered result set, so the status
        // filter is deliberately left out of this query.
        $this->applyFilters($request, $query, false);

        $rows = $query
            ->select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $counts = ['total' => (int) $rows->sum()];

        foreach (self::COUNT_BUCKETS as $bucket => $statuses) {
            $counts[$bucket] = (int) array_sum(array_map(
                fn (string $status) => (int) ($rows[$status] ?? 0),
                $statuses
            ));
        }

        return $counts;
    }

    /**
     * The draft reminder shown at the bottom of the list.
     */
    private function draftSummary(Partner $partner): array
    {
        $drafts = ApplicationDraft::where('partner_id', $partner->id)
            ->where('status', 'DRAFT')
            ->orderByDesc('last_saved_at')
            ->orderByDesc('id')
            ->get(['id', 'title', 'service_id', 'product_id', 'last_saved_at']);

        $recent = $drafts->first();

        return [
            'count' => $drafts->count(),
            'most_recent' => $recent ? [
                'id' => $recent->id,
                'title' => $recent->title,
                'service_id' => $recent->service_id,
                'product_id' => $recent->product_id,
                'last_saved_at' => $recent->last_saved_at?->toIso8601String(),
            ] : null,
            'list_url' => '/dashboard/partner/applications/drafts',
        ];
    }

    /**
     * A row of the list.
     */
    private function row(Application $application, Request $request): array
    {
        $service = $application->service;
        $financial = $this->financial($application, $service);

        return [
            'id' => $application->id,
            'application_code' => $application->application_code,
            'status' => $application->status,
            'status_label' => $this->statusLabel($application->status),
            'action_required' => $this->needsAction($application),
            'service' => $service ? [
                'id' => $service->id,
                'name' => $service->name,
                'service_type' => $service->service_type,
                'category' => $service->category?->name,
            ] : null,
            'product' => $application->product ? [
                'id' => $application->product->id,
                'name' => $application->product->name,
            ] : null,
            'customer' => $application->customer ? [
                'id' => $application->customer->id,
                'name' => $application->customer->name,
                'mobile' => $application->customer->mobile,
            ] : null,
            'financial' => $financial,
            'assigned_rm' => $application->assignedRm ? [
                'id' => $application->assignedRm->id,
                'name' => $application->assignedRm->user?->name ?? $application->assignedRm->rm_code,
            ] : null,
            'documents' => $application->documents->count(),
            'created_at' => $application->created_at?->toIso8601String(),
            'updated_at' => $application->updated_at?->toIso8601String(),
            'actions' => $this->actions->actionsFor($application, $request->user()),
        ];
    }

    /**
     * The full detail payload.
     */
    private function detail(Application $application, Request $request): array
    {
        $service = $application->service;

        return [
            'id' => $application->id,
            'application_code' => $application->application_code,
            'status' => $application->status,
            'status_label' => $this->statusLabel($application->status),
            'action_required' => $this->needsAction($application),
            'action_required_note' => $this->actionRequiredNote($application),
            'service' => $service ? [
                'id' => $service->id,
                'name' => $service->name,
                'service_type' => $service->service_type,
                'category' => $service->category?->name,
                'description' => $service->description,
            ] : null,
            'product' => $application->product ? [
                'id' => $application->product->id,
                'name' => $application->product->name,
            ] : null,
            'customer' => $application->customer ? [
                'id' => $application->customer->id,
                'name' => $application->customer->name,
                'mobile' => $application->customer->mobile,
                'email' => $application->customer->email,
                'customer_code' => $application->customer->customer_code,
                'state' => $application->customer->state,
                'district' => $application->customer->district,
                'address' => $application->customer->address,
                'pan_number' => $application->customer->pan_number,
            ] : null,
            'financial' => $this->financial($application, $service),
            'assigned_rm' => $application->assignedRm ? [
                'id' => $application->assignedRm->id,
                'name' => $application->assignedRm->user?->name ?? $application->assignedRm->rm_code,
            ] : null,
            'created_by' => $application->createdBy?->name,
            'communication_notes' => $application->communication_notes,
            'submitted_at' => $application->submitted_at?->toIso8601String(),
            'completed_at' => $application->completed_at?->toIso8601String(),
            'created_at' => $application->created_at?->toIso8601String(),
            'updated_at' => $application->updated_at?->toIso8601String(),
            'responses' => $application->relationLoaded('responses')
                ? $application->responses->map(fn ($r) => [
                    'id' => $r->id,
                    'field_name' => $r->field_name,
                    'label' => $r->formField?->label ?? str_replace('_', ' ', $r->field_name),
                    'value' => $r->value,
                ])->values()->all()
                : [],
            'documents' => $application->relationLoaded('documents')
                ? $application->documents->map(fn (ApplicationDocument $d) => [
                    'id' => $d->id,
                    'doc_type' => $d->doc_type,
                    'label' => $d->label,
                    'status' => $d->status,
                    'original_name' => $d->original_name,
                    'mime_type' => $d->mime_type,
                    'size_bytes' => $d->size_bytes,
                    'created_at' => $d->created_at?->toIso8601String(),
                    'download_url' => route('api.applications.document.download', ['id' => $application->id, 'documentId' => $d->id]),
                ])->values()->all()
                : [],
            'timeline' => $application->relationLoaded('statusHistory')
                ? $application->statusHistory->sortBy('created_at')->map(fn ($h) => [
                    'id' => $h->id,
                    'from_status' => $h->from_status,
                    'status' => $h->to_status,
                    'status_label' => $this->statusLabel($h->to_status),
                    'reason' => $h->reason,
                    'changed_by' => $h->changed_by,
                    'created_at' => $h->created_at?->toIso8601String(),
                ])->values()->all()
                : [],
            'remarks' => $application->relationLoaded('remarks')
                ? $application->getRelation('remarks')
                    ->where('is_internal', false)
                    ->map(fn ($r) => [
                        'id' => $r->id,
                        'body' => $r->body,
                        'created_by' => $r->created_by,
                        'created_at' => $r->created_at?->toIso8601String(),
                    ])->values()->all()
                : [],
            'actions' => $this->actions->actionsFor($application, $request->user()),
        ];
    }

    /**
     * The tracking payload of an application.
     */
    private function tracking(Application $application): array
    {
        $documents = $application->documents;

        return [
            'application_code' => $application->application_code,
            'status' => $application->status,
            'status_label' => $this->statusLabel($application->status),
            'service' => $application->service?->name,
            'product' => $application->product?->name,
            'customer_name' => $application->customer?->name,
            'submitted_at' => $application->submitted_at?->toIso8601String(),
            'last_updated_at' => $application->updated_at?->toIso8601String(),
            'document_status' => $documents->map(fn (ApplicationDocument $d) => [
                'doc_type' => $d->doc_type,
                'label' => $d->label,
                'status' => $d->status,
            ])->values()->all(),
            'pending_requirements' => $documents
                ->whereIn('status', ['pending', 'rejected'])
                ->map(fn (ApplicationDocument $d) => $d->label ?: $d->doc_type)
                ->values()
                ->all(),
            'timeline' => $application->statusHistory->sortBy('created_at')->map(fn ($h) => [
                'status' => $h->to_status,
                'status_label' => $this->statusLabel($h->to_status),
                'reason' => $h->reason,
                'at' => $h->created_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }

    /**
     * The financial figures a partner is allowed to see.
     *
     * A potential commission is always described as potential. It is never
     * presented as money the partner has earned.
     */
    private function financial(Application $application, ?Service $service): array
    {
        $commission = null;

        if ($service && $service->show_partner_commission) {
            $commission = $this->marketplace->commission(
                $service,
                $application->product,
                null,
                $application->partner_id,
                $application->partner?->centre_type,
            );
        }
        $earned = $application->relationLoaded('commissionTransactions')
            ? $application->commissionTransactions->whereIn('status', ['CREDITED', 'APPROVED'])->sum('amount')
            : null;

        return [
            'service_charge' => $application->service_charge,
            'customer_price' => $service && ! $service->show_customer_charge
                ? null
                : $application->customer_price,
            'show_customer_price' => (bool) ($service?->show_customer_charge ?? true),
            'commission' => $commission ? [
                'label' => $commission['label'] ?? 'Potential commission',
                'text' => $commission['text'] ?? null,
                'amount' => $commission['amount'] ?? null,
                'rate' => $commission['rate'] ?? null,
                'basis' => $commission['basis'] ?? null,
                'note' => $commission['note'] ?? null,
                'verification_note' => $commission['verification_note'] ?? null,
                'is_guaranteed' => false,
                'earned_amount' => $earned !== null ? (string) $earned : null,
            ] : null,
        ];
    }

    /**
     * Whether the partner still has to do something on this application.
     */
    private function needsAction(Application $application): bool
    {
        return in_array($application->status, ['DOCUMENT_REQUIRED', 'ON_HOLD'], true);
    }

    /**
     * The explanation shown on an application that needs partner action.
     */
    private function actionRequiredNote(Application $application): ?string
    {
        return match ($application->status) {
            'DOCUMENT_REQUIRED' => 'Documents are required. Upload them to keep this application moving.',
            'ON_HOLD' => 'This application is on hold. Please contact support if you need it released.',
            default => null,
        };
    }

    /**
     * The label of a status, taken from the admin managed vocabulary.
     */
    private function statusLabel(?string $status): string
    {
        if (! $status) {
            return 'Unknown';
        }

        $label = DB::table('application_statuses')
            ->where('code', $status)
            ->value('label');

        return $label ?: ucwords(strtolower(str_replace('_', ' ', $status)));
    }

    /**
     * The PDF summary markup.
     */
    private function summaryHtml(Application $application): string
    {
        $rows = '';

        foreach ($application->responses as $response) {
            $rows .= '<tr><td>'.e($response->formField?->label ?? str_replace('_', ' ', $response->field_name)).'</td><td>'.e((string) $response->value).'</td></tr>';
        }

        if ($rows === '') {
            $rows = '<tr><td colspan="2">No form responses were recorded.</td></tr>';
        }

        $timeline = '';

        foreach ($application->statusHistory->sortBy('created_at') as $entry) {
            $timeline .= '<li><strong>'.e($this->statusLabel($entry->to_status)).'</strong>'
                .' <span class="muted">'.e((string) $entry->created_at?->format('d M Y, h:i A')).'</span>'
                .($entry->reason ? '<div class="muted">'.e($entry->reason).'</div>' : '')
                .'</li>';
        }

        $documents = '';

        foreach ($application->documents as $document) {
            $documents .= '<tr><td>'.e($document->label ?: $document->doc_type).'</td><td>'.e($document->status).'</td><td>'.e((string) $document->created_at?->format('d M Y')).'</td></tr>';
        }

        if ($documents === '') {
            $documents = '<tr><td colspan="3">No documents were uploaded.</td></tr>';
        }

        return $this->pdfShell(
            'Application Summary',
            $application->application_code,
            '<h2>Application Information</h2>
            <table>
                <tr><td>Application ID</td><td>'.e($application->application_code).'</td></tr>
                <tr><td>Status</td><td>'.e($this->statusLabel($application->status)).'</td></tr>
                <tr><td>Service</td><td>'.e((string) $application->service?->name).'</td></tr>
                <tr><td>Product</td><td>'.e((string) $application->product?->name).'</td></tr>
                <tr><td>Category</td><td>'.e((string) $application->service?->category?->name).'</td></tr>
                <tr><td>Applied on</td><td>'.e((string) $application->created_at?->format('d M Y, h:i A')).'</td></tr>
                <tr><td>Service charge</td><td>Rs '.e(number_format((float) $application->service_charge, 2)).'</td></tr>
            </table>

            <h2>Customer Information</h2>
            <table>
                <tr><td>Name</td><td>'.e((string) $application->customer?->name).'</td></tr>
                <tr><td>Mobile</td><td>'.e((string) $application->customer?->mobile).'</td></tr>
                <tr><td>Email</td><td>'.e((string) $application->customer?->email).'</td></tr>
                <tr><td>Customer ID</td><td>'.e((string) $application->customer?->customer_code).'</td></tr>
            </table>

            <h2>Form Details</h2>
            <table>'.$rows.'</table>

            <h2>Documents</h2>
            <table>
                <thead><tr><th>Document</th><th>Status</th><th>Uploaded</th></tr></thead>
                <tbody>'.$documents.'</tbody>
            </table>

            <h2>Timeline</h2>
            <ul class="timeline">'.$timeline.'</ul>

            <div class="footer-note">
                A potential commission is subject to eligibility and verification and is not guaranteed earnings.
                Generated from the SetuServe platform on '.e(now()->format('d M Y, h:i A')).'.
            </div>'
        );
    }

    /**
     * The PDF receipt markup.
     */
    private function receiptHtml(Application $application, ?\App\Models\WalletTransaction $transaction): string
    {
        return $this->pdfShell(
            'Service Charge Receipt',
            $application->application_code,
            '<h2>Receipt</h2>
            <table>
                <tr><td>Receipt for</td><td>'.e((string) $application->service?->name).'</td></tr>
                <tr><td>Application ID</td><td>'.e($application->application_code).'</td></tr>
                <tr><td>Customer</td><td>'.e((string) $application->customer?->name).'</td></tr>
                <tr><td>Service charge</td><td>Rs '.e(number_format((float) $application->service_charge, 2)).'</td></tr>
                <tr><td>Transaction number</td><td>'.e((string) $transaction?->transaction_no).'</td></tr>
                <tr><td>Transaction date</td><td>'.e((string) $transaction?->created_at?->format('d M Y, h:i A')).'</td></tr>
                <tr><td>Balance after</td><td>'.e((string) $transaction?->balance_after).'</td></tr>
            </table>

            <div class="footer-note">
                This receipt confirms the service charge collected for the application above.
                Generated from the SetuServe platform on '.e(now()->format('d M Y, h:i A')).'.
            </div>'
        );
    }

    /**
     * The shared PDF shell.
     */
    private function pdfShell(string $title, string $reference, string $body): string
    {
        return <<<HTML
        <!DOCTYPE html>
        <html lang="en">
        <head>
        <meta charset="utf-8">
        <title>{$title}</title>
        <style>
            @page { margin: 100pt 40pt 80pt 40pt; }
            body { font-family: DejaVu Sans, sans-serif; font-size: 9pt; color: #111827; margin: 0; }
            .brand-header { border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 14px; }
            .brand-name { font-size: 18pt; font-weight: bold; color: #0f766e; }
            .brand-company { font-size: 9pt; color: #4b5563; margin-top: 2px; }
            h1 { font-size: 13pt; margin: 12px 0 4px 0; }
            h2 { font-size: 10pt; color: #0f766e; margin: 14px 0 6px 0; }
            .meta { font-size: 8.5pt; color: #4b5563; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 4px; border: 1px solid #d1d5db; font-size: 8.5pt; }
            td:first-child { background: #f9fafb; font-weight: bold; width: 34%; }
            thead th { background: #0f766e; color: #ffffff; padding: 5px 4px; font-size: 8pt; text-align: left; }
            ul.timeline { padding-left: 16px; }
            ul.timeline li { margin-bottom: 6px; font-size: 8.5pt; }
            .muted { color: #6b7280; font-size: 8pt; }
            .footer-note { margin-top: 16px; font-size: 7.5pt; color: #6b7280; }
        </style>
        </head>
        <body>
            <div class="brand-header">
                <div class="brand-name">SetuServe</div>
                <div class="brand-company">ScoreCare Solutions OPC Private Limited</div>
            </div>
            <h1>{$title}</h1>
            <div class="meta"><span><strong>Reference:</strong> {$reference}</span></div>
            {$body}
        </body>
        </html>
        HTML;
    }
}
