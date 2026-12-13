<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\CentreCategory;
use App\Models\CentreRegistration;
use App\Models\CentreRegistrationDocument;
use App\Models\FieldAgent;
use App\Models\FieldAgentCheckin;
use App\Models\FieldAgentFollowup;
use App\Models\FieldAgentIncentive;
use App\Models\FieldAgentLead;
use App\Models\FieldAgentPayout;
use App\Models\Notification;
use App\Models\Service;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Services\CentreOnboardingService;
use App\Services\OnboardingPaymentService;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * The field agent's own panel.
 *
 * Every endpoint is scoped to the signed in field agent, so a field agent
 * can only ever see their own centres, leads, visits, follow ups,
 * incentives and payouts.
 */
class FieldAgentPanelController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        protected CentreOnboardingService $onboarding,
        protected OnboardingPaymentService $payments,
    ) {}

    /**
     * Resolve the field agent behind the authenticated user.
     */
    protected function agent(Request $request): FieldAgent
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $agent = FieldAgent::where('user_id', $user->id)->first();

        abort_if(! $agent, 403, 'This account is not linked to a field agent profile.');

        return $agent;
    }

    /*
    |--------------------------------------------------------------------------
    | Dashboard
    |--------------------------------------------------------------------------
    */

    public function dashboard(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $registrations = CentreRegistration::where('field_agent_id', $agent->id);

        $approved = (clone $registrations)->where('status', CentreRegistration::STATUS_APPROVED)->count();
        $pending = (clone $registrations)->whereIn('status', [
            CentreRegistration::STATUS_PAYMENT_PENDING,
            CentreRegistration::STATUS_PAYMENT_SUCCESS,
            CentreRegistration::STATUS_UNDER_REVIEW,
        ])->count();
        $rejected = (clone $registrations)->where('status', CentreRegistration::STATUS_REJECTED)->count();
        $total = (clone $registrations)->count();

        $conversion = $total > 0 ? round(($approved / $total) * 100, 2) : 0.0;

        $incentives = FieldAgentIncentive::where('field_agent_id', $agent->id);

        $today = now()->startOfDay();
        $monthStart = now()->startOfMonth();

        $visitsToday = \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id)
            ->whereDate('check_in_at', $today->toDateString())
            ->count();

        $onboardedThisMonth = (clone $registrations)
            ->where('created_at', '>=', $monthStart)
            ->count();

        $leadsTotal = FieldAgentLead::where('field_agent_id', $agent->id)->count();
        $leadsApproved = FieldAgentLead::where('field_agent_id', $agent->id)
            ->whereIn('application_status', ['approved', 'converted'])
            ->count();

        $followupsDue = FieldAgentFollowup::where('field_agent_id', $agent->id)
            ->where('status', 'pending')
            ->whereDate('follow_up_date', '<=', now()->toDateString())
            ->count();

        $incentiveRows = FieldAgentIncentive::where('field_agent_id', $agent->id)->get(['amount', 'approval_status']);

        return $this->ok([
            'agent' => [
                'id' => $agent->id,
                'agent_code' => $agent->agent_code,
                'name' => $agent->user?->name,
                'mobile' => $agent->mobile,
                'email' => $agent->email,
                'state' => $agent->state,
                'district' => $agent->district,
                'assigned_area' => $agent->assigned_area,
                'joining_date' => $agent->joining_date,
                'status' => $agent->status,
                'kyc_status' => $agent->kyc_status,
                'reporting_manager' => $agent->reportingManager?->only(['id', 'employee_code', 'designation']),
            ],
            'metrics' => [
                'total_centres' => $total,
                'approved_centres' => $approved,
                'pending_centres' => $pending,
                'rejected_centres' => $rejected,
                'approval_conversion_rate' => $conversion,
                'visits_today' => $visitsToday,
                'onboarded_this_month' => $onboardedThisMonth,
                'leads_total' => $leadsTotal,
                'leads_approved' => $leadsApproved,
                'followups_due' => $followupsDue,
            ],
            'incentives' => [
                'total' => Money::format(Money::sum($incentiveRows->pluck('amount'))),
                'pending' => Money::format(Money::sum($incentiveRows->where('approval_status', 'pending')->pluck('amount'))),
                'approved' => Money::format(Money::sum($incentiveRows->whereIn('approval_status', ['approved', 'paid'])->pluck('amount'))),
                'paid' => Money::format(Money::sum($incentiveRows->where('approval_status', 'paid')->pluck('amount'))),
                'rejected' => Money::format(Money::sum($incentiveRows->whereIn('approval_status', ['rejected', 'reversed'])->pluck('amount'))),
            ],
            'recent_registrations' => CentreRegistration::where('field_agent_id', $agent->id)
                ->orderByDesc('id')
                ->limit(5)
                ->get(['id', 'registration_id', 'centre_name', 'owner_name', 'status', 'payment_status', 'wallet_credit_status', 'created_at']),
            'recent_visits' => \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id)
                ->orderByDesc('id')
                ->limit(5)
                ->get(['id', 'partner_id', 'check_in_at', 'check_out_at', 'status', 'report']),
            'today_checkin' => FieldAgentCheckin::where('field_agent_id', $agent->id)
                ->whereDate('check_in_at', $today->toDateString())
                ->whereNull('check_out_at')
                ->orderByDesc('id')
                ->first(),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Centre categories (admin managed, read only here)
    |--------------------------------------------------------------------------
    */

    public function categories(Request $request): JsonResponse
    {
        $this->agent($request);

        $categories = CentreCategory::where('is_active', true)->orderBy('sort_order')->get();

        return $this->ok($categories);
    }

    public function services(Request $request): JsonResponse
    {
        $this->agent($request);

        $services = Service::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'service_category_id']);

        return $this->ok($services);
    }

    /*
    |--------------------------------------------------------------------------
    | Centre registration (onboarding wizard)
    |--------------------------------------------------------------------------
    */

    /**
     * List the field agent's own registrations.
     */
    public function registrations(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = CentreRegistration::where('field_agent_id', $agent->id);

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('registration_id', 'like', '%'.$search.'%')
                    ->orWhere('centre_name', 'like', '%'.$search.'%')
                    ->orWhere('owner_name', 'like', '%'.$search.'%')
                    ->orWhere('owner_mobile', 'like', '%'.$search.'%')
                    ->orWhere('partner_code', 'like', '%'.$search.'%');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('payment_status')) {
            $query->where('payment_status', $request->input('payment_status'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('centre_category_id')) {
            $query->where('centre_category_id', $request->input('centre_category_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (CentreRegistration $r) => $this->presentRegistration($r))->all(),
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
     * Store a new draft registration.
     */
    public function storeRegistration(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'centre_name' => ['required', 'string', 'max:180'],
            'owner_name' => ['required', 'string', 'max:180'],
            'owner_mobile' => ['required', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'alternate_mobile' => ['nullable', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'email' => ['nullable', 'email', 'max:180'],
            'owner_dob' => ['nullable', 'date'],
            'gender' => ['nullable', 'string', 'max:20'],
            'state' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
            'subdivision' => ['nullable', 'string', 'max:120'],
            'village_town' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'centre_category_id' => ['nullable', 'integer', 'exists:centre_categories,id'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'services_offered' => ['nullable', 'array'],
            'services_offered.*' => ['integer', 'exists:services,id'],
            'pan_number' => ['nullable', 'string', 'max:20'],
            'aadhaar_last4' => ['nullable', 'string', 'max:4'],
            'bank_name' => ['nullable', 'string', 'max:160'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_account_name' => ['nullable', 'string', 'max:180'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_consent_given' => ['nullable', 'boolean'],
        ]);

        $registration = $this->onboarding->createDraft($agent, $data);

        $this->audit($request, 'field_agent.centre_registration.create', CentreRegistration::class, $registration->id, 'Centre registration '.$registration->registration_id.' created', [], $registration->toArray());

        return $this->ok($this->presentRegistration($registration), 201);
    }

    /**
     * Show a single registration owned by the field agent.
     */
    public function showRegistration(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        return $this->ok($this->presentRegistration($registration, true));
    }

    /**
     * Update a draft registration.
     */
    public function updateRegistration(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        $data = $request->validate([
            'centre_name' => ['sometimes', 'string', 'max:180'],
            'owner_name' => ['sometimes', 'string', 'max:180'],
            'owner_mobile' => ['sometimes', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'alternate_mobile' => ['nullable', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'email' => ['nullable', 'email', 'max:180'],
            'owner_dob' => ['nullable', 'date'],
            'gender' => ['nullable', 'string', 'max:20'],
            'state' => ['sometimes', 'string', 'max:80'],
            'district' => ['sometimes', 'string', 'max:80'],
            'subdivision' => ['nullable', 'string', 'max:120'],
            'village_town' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:1000'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'centre_category_id' => ['nullable', 'integer', 'exists:centre_categories,id'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'services_offered' => ['nullable', 'array'],
            'services_offered.*' => ['integer', 'exists:services,id'],
            'pan_number' => ['nullable', 'string', 'max:20'],
            'aadhaar_last4' => ['nullable', 'string', 'max:4'],
            'bank_name' => ['nullable', 'string', 'max:160'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_account_name' => ['nullable', 'string', 'max:180'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_consent_given' => ['nullable', 'boolean'],
        ]);

        $registration = $this->onboarding->update($registration, $data);

        $this->audit($request, 'field_agent.centre_registration.update', CentreRegistration::class, $registration->id, 'Centre registration '.$registration->registration_id.' updated', [], $registration->toArray());

        return $this->ok($this->presentRegistration($registration));
    }

    /**
     * Upload the owner KYC and centre documents.
     */
    public function uploadDocuments(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        $request->validate([
            'documents' => ['required', 'array', 'max:12'],
            'documents.*' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'document_types' => ['required', 'array', 'min:1'],
            'document_types.*' => ['required', 'string', 'max:60'],
        ]);

        $files = $request->file('documents');
        $types = $request->input('document_types');

        $stored = [];

        foreach ($files as $index => $file) {
            $docType = $types[$index] ?? 'other';

            $path = $file->store('centre-registrations/'.$registration->id, 'private');

            $document = CentreRegistrationDocument::create([
                'centre_registration_id' => $registration->id,
                'doc_type' => $docType,
                'file_path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getClientMimeType(),
                'size_bytes' => $file->getSize(),
                'status' => 'pending',
            ]);

            $stored[] = $document;
        }

        $this->audit($request, 'field_agent.centre_registration.documents', CentreRegistration::class, $registration->id, count($stored).' document(s) uploaded', [], []);

        return $this->ok($stored, 201);
    }

    /**
     * Submit the registration for review and open the payment order.
     */
    public function submitRegistration(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        if ($registration->status === CentreRegistration::STATUS_APPROVED) {
            return $this->fail('This registration has already been approved.', 422);
        }

        if ($registration->status === CentreRegistration::STATUS_REJECTED) {
            return $this->fail('A rejected registration cannot be resubmitted.', 422);
        }

        $registration = $this->onboarding->submit($registration);

        $order = $this->payments->createOrder($registration);

        $this->audit($request, 'field_agent.centre_registration.submit', CentreRegistration::class, $registration->id, 'Registration '.$registration->registration_id.' submitted for payment', [], []);

        return $this->ok([
            'registration' => $this->presentRegistration($registration),
            'payment' => $this->payments->checkoutPayload($order),
        ]);
    }

    /**
     * Verify the gateway payment callback for a registration.
     */
    public function verifyPayment(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        $data = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        try {
            $registration = $this->payments->verifyCallback($data);
        } catch (\Throwable $e) {
            return $this->fail($e->getMessage(), 422);
        }

        $this->audit($request, 'field_agent.centre_registration.payment_verified', CentreRegistration::class, $registration->id, 'Payment verified for '.$registration->registration_id, [], []);

        return $this->ok($this->presentRegistration($registration));
    }

    /**
     * Report a failed payment so the applicant can retry.
     */
    public function paymentFailed(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $registration = CentreRegistration::where('field_agent_id', $agent->id)->findOrFail($id);

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        $registration = $this->payments->markFailed($registration, $data['reason'] ?? 'Payment failed at the gateway.');

        return $this->ok($this->presentRegistration($registration));
    }

    /*
    |--------------------------------------------------------------------------
    | Daily visit reports
    |--------------------------------------------------------------------------
    */

    public function visits(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id);

        if ($request->filled('date_from')) {
            $query->whereDate('check_in_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('check_in_at', '<=', $request->input('date_to'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($visit) => $this->presentVisit($visit))->all(),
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

    public function storeVisit(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'centre_registration_id' => ['nullable', 'integer', 'exists:centre_registrations,id'],
            'centre_name' => ['required', 'string', 'max:180'],
            'contact_person' => ['nullable', 'string', 'max:180'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'visit_purpose' => ['required', 'string', 'max:180'],
            'visit_result' => ['required', 'string', 'max:60'],
            'discussion_notes' => ['nullable', 'string', 'max:5000'],
            'next_follow_up_date' => ['nullable', 'date'],
            'photograph_path' => ['nullable', 'string', 'max:255'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'consent_given' => ['required', 'boolean'],
        ]);

        $visit = DB::transaction(function () use ($agent, $data, $request) {
            $visit = \App\Models\FieldAgentVisit::create([
                'field_agent_id' => $agent->id,
                'partner_id' => $data['partner_id'] ?? null,
                'check_in_at' => now(),
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'consent_given' => (bool) $data['consent_given'],
                'report' => json_encode([
                    'centre_name' => $data['centre_name'],
                    'contact_person' => $data['contact_person'] ?? null,
                    'mobile' => $data['mobile'] ?? null,
                    'visit_purpose' => $data['visit_purpose'],
                    'visit_result' => $data['visit_result'],
                    'discussion_notes' => $data['discussion_notes'] ?? null,
                    'next_follow_up_date' => $data['next_follow_up_date'] ?? null,
                    'photograph_path' => $data['photograph_path'] ?? null,
                    'centre_registration_id' => $data['centre_registration_id'] ?? null,
                ], JSON_UNESCAPED_UNICODE),
                'status' => $data['visit_result'],
            ]);

            $this->audit($request, 'field_agent.visit.create', \App\Models\FieldAgentVisit::class, $visit->id, 'Visit report recorded for '.$data['centre_name'], [], $visit->toArray());

            return $visit;
        });

        return $this->ok($this->presentVisit($visit), 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Check-in / check-out
    |--------------------------------------------------------------------------
    */

    public function checkins(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = FieldAgentCheckin::where('field_agent_id', $agent->id);

        if ($request->filled('date_from')) {
            $query->whereDate('check_in_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('check_in_at', '<=', $request->input('date_to'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => $paginator->items(),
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
     * Start the day. Only one open check-in is allowed at a time.
     */
    public function checkIn(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'consent_given' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $open = FieldAgentCheckin::where('field_agent_id', $agent->id)
            ->whereNull('check_out_at')
            ->where('status', 'open')
            ->orderByDesc('id')
            ->first();

        if ($open) {
            return $this->fail('You already have an active check-in. Check out before checking in again.', 422);
        }

        $checkin = FieldAgentCheckin::create([
            'field_agent_id' => $agent->id,
            'check_in_at' => now(),
            'latitude' => $data['latitude'],
            'longitude' => $data['longitude'],
            'consent_given' => (bool) $data['consent_given'],
            'notes' => $data['notes'] ?? null,
            'status' => 'open',
        ]);

        $this->audit($request, 'field_agent.checkin', FieldAgentCheckin::class, $checkin->id, 'Field agent checked in', [], $checkin->toArray());

        return $this->ok($checkin, 201);
    }

    public function checkOut(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'consent_given' => ['nullable', 'boolean'],
        ]);

        $open = FieldAgentCheckin::where('field_agent_id', $agent->id)
            ->whereNull('check_out_at')
            ->where('status', 'open')
            ->orderByDesc('id')
            ->first();

        if (! $open) {
            return $this->fail('There is no active check-in to close.', 422);
        }

        $open->forceFill([
            'check_out_at' => now(),
            'latitude' => $data['latitude'] ?? $open->latitude,
            'longitude' => $data['longitude'] ?? $open->longitude,
            'consent_given' => array_key_exists('consent_given', $data) ? (bool) $data['consent_given'] : $open->consent_given,
            'status' => 'closed',
        ])->save();

        $this->audit($request, 'field_agent.checkout', FieldAgentCheckin::class, $open->id, 'Field agent checked out', [], $open->toArray());

        return $this->ok($open->fresh());
    }

    /*
    |--------------------------------------------------------------------------
    | Follow-up reminders
    |--------------------------------------------------------------------------
    */

    public function followups(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = FieldAgentFollowup::where('field_agent_id', $agent->id);

        $view = $request->input('view');

        if ($view === 'today') {
            $query->whereDate('follow_up_date', now()->toDateString());
        } elseif ($view === 'upcoming') {
            $query->whereDate('follow_up_date', '>', now()->toDateString());
        } elseif ($view === 'overdue') {
            $query->whereDate('follow_up_date', '<', now()->toDateString());
        } elseif ($view === 'completed') {
            $query->where('status', 'completed');
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderBy('follow_up_date')->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => $paginator->items(),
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

    public function storeFollowup(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'centre_registration_id' => ['nullable', 'integer', 'exists:centre_registrations,id'],
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'centre_name' => ['required', 'string', 'max:180'],
            'contact_person' => ['nullable', 'string', 'max:180'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'purpose' => ['required', 'string', 'max:180'],
            'follow_up_date' => ['required', 'date'],
            'priority' => ['nullable', 'in:low,normal,high,urgent'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $followup = FieldAgentFollowup::create([
            'field_agent_id' => $agent->id,
            'centre_registration_id' => $data['centre_registration_id'] ?? null,
            'partner_id' => $data['partner_id'] ?? null,
            'centre_name' => $data['centre_name'],
            'contact_person' => $data['contact_person'] ?? null,
            'mobile' => $data['mobile'] ?? null,
            'purpose' => $data['purpose'],
            'follow_up_date' => $data['follow_up_date'],
            'priority' => $data['priority'] ?? 'normal',
            'notes' => $data['notes'] ?? null,
            'status' => 'pending',
        ]);

        $this->audit($request, 'field_agent.followup.create', FieldAgentFollowup::class, $followup->id, 'Follow-up scheduled for '.$data['centre_name'], [], $followup->toArray());

        return $this->ok($followup, 201);
    }

    public function completeFollowup(Request $request, int $id): JsonResponse
    {
        $agent = $this->agent($request);

        $followup = FieldAgentFollowup::where('field_agent_id', $agent->id)->findOrFail($id);

        $data = $request->validate([
            'notes' => ['nullable', 'string', 'max:2000'],
            'status' => ['nullable', 'in:completed,cancelled'],
        ]);

        $followup->forceFill([
            'status' => $data['status'] ?? 'completed',
            'completed_at' => now(),
            'notes' => $data['notes'] ?? $followup->notes,
        ])->save();

        return $this->ok($followup->fresh());
    }

    /*
    |--------------------------------------------------------------------------
    | Leads
    |--------------------------------------------------------------------------
    */

    public function leads(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = FieldAgentLead::where('field_agent_id', $agent->id);

        if ($request->filled('service_category')) {
            $query->where('service_category', $request->input('service_category'));
        }

        if ($request->filled('application_status')) {
            $query->where('application_status', $request->input('application_status'));
        }

        if ($request->filled('partner_id')) {
            $query->where('partner_id', $request->input('partner_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => $paginator->items(),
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

    public function storeLead(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'customer_name' => ['required', 'string', 'max:180'],
            'mobile' => ['required', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'service_category' => ['nullable', 'string', 'max:120'],
            'service_name' => ['nullable', 'string', 'max:180'],
            'centre_registration_id' => ['nullable', 'integer', 'exists:centre_registrations,id'],
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'application_status' => ['nullable', 'string', 'max:60'],
            'follow_up_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $lead = FieldAgentLead::create([
            'lead_id' => 'LEAD-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 8)),
            'field_agent_id' => $agent->id,
            'centre_registration_id' => $data['centre_registration_id'] ?? null,
            'partner_id' => $data['partner_id'] ?? null,
            'customer_name' => $data['customer_name'],
            'mobile' => $data['mobile'],
            'service_category' => $data['service_category'] ?? null,
            'service_name' => $data['service_name'] ?? null,
            'application_status' => $data['application_status'] ?? 'new',
            'follow_up_date' => $data['follow_up_date'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]);

        $this->audit($request, 'field_agent.lead.create', FieldAgentLead::class, $lead->id, 'Lead '.$lead->lead_id.' created', [], $lead->toArray());

        return $this->ok($lead, 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Incentives & payouts
    |--------------------------------------------------------------------------
    */

    public function incentives(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $query = FieldAgentIncentive::where('field_agent_id', $agent->id);

        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        $all = FieldAgentIncentive::where('field_agent_id', $agent->id)->get(['amount', 'approval_status']);

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($i) => [
                ...$i->toArray(),
                'amount' => Money::normalise($i->amount),
            ])->all(),
            'summary' => [
                'total' => Money::format(Money::sum($all->pluck('amount'))),
                'pending' => Money::format(Money::sum($all->where('approval_status', 'pending')->pluck('amount'))),
                'approved' => Money::format(Money::sum($all->whereIn('approval_status', ['approved', 'paid'])->pluck('amount'))),
                'paid' => Money::format(Money::sum($all->where('approval_status', 'paid')->pluck('amount'))),
                'rejected' => Money::format(Money::sum($all->whereIn('approval_status', ['rejected', 'reversed'])->pluck('amount'))),
            ],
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

    public function payouts(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $paginator = FieldAgentPayout::where('field_agent_id', $agent->id)
            ->orderByDesc('id')
            ->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn ($p) => [
                ...$p->toArray(),
                'amount' => Money::normalise($p->amount),
            ])->all(),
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

    /*
    |--------------------------------------------------------------------------
    | Performance
    |--------------------------------------------------------------------------
    */

    public function performance(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $from = $request->filled('date_from') ? \Carbon\Carbon::parse($request->input('date_from')) : now()->startOfMonth();
        $to = $request->filled('date_to') ? \Carbon\Carbon::parse($request->input('date_to')) : now();

        $registrations = CentreRegistration::where('field_agent_id', $agent->id)
            ->whereBetween('created_at', [$from->startOfDay(), $to->endOfDay()]);

        $approved = (clone $registrations)->where('status', CentreRegistration::STATUS_APPROVED)->count();
        $total = (clone $registrations)->count();

        $visits = \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id)
            ->whereBetween('check_in_at', [$from->startOfDay(), $to->endOfDay()]);

        $leads = FieldAgentLead::where('field_agent_id', $agent->id)
            ->whereBetween('created_at', [$from->startOfDay(), $to->endOfDay()]);

        $followupsCompleted = FieldAgentFollowup::where('field_agent_id', $agent->id)
            ->where('status', 'completed')
            ->whereBetween('completed_at', [$from->startOfDay(), $to->endOfDay()])
            ->count();

        $incentives = FieldAgentIncentive::where('field_agent_id', $agent->id)
            ->whereBetween('created_at', [$from->startOfDay(), $to->endOfDay()]);

        return $this->ok([
            'period' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'metrics' => [
                'daily_centre_visits' => (clone $visits)->count(),
                'total_centre_onboardings' => $total,
                'total_approved_centres' => $approved,
                'approval_conversion_rate' => $total > 0 ? round(($approved / $total) * 100, 2) : 0.0,
                'leads_generated' => (clone $leads)->count(),
                'approved_leads' => (clone $leads)->whereIn('application_status', ['approved', 'converted'])->count(),
                'followups_completed' => $followupsCompleted,
                'incentives_earned' => Money::format(Money::sum((clone $incentives)->pluck('amount'))),
            ],
            'daily' => $this->dailySeries($agent, $from, $to),
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function dailySeries(FieldAgent $agent, \Carbon\Carbon $from, \Carbon\Carbon $to): array
    {
        $series = [];

        $cursor = $from->copy()->startOfDay();

        while ($cursor->lessThanOrEqualTo($to->copy()->endOfDay())) {
            $date = $cursor->toDateString();

            $series[] = [
                'date' => $date,
                'visits' => \App\Models\FieldAgentVisit::where('field_agent_id', $agent->id)->whereDate('check_in_at', $date)->count(),
                'registrations' => CentreRegistration::where('field_agent_id', $agent->id)->whereDate('created_at', $date)->count(),
                'approved' => CentreRegistration::where('field_agent_id', $agent->id)
                    ->whereDate('created_at', $date)
                    ->where('status', CentreRegistration::STATUS_APPROVED)
                    ->count(),
            ];

            $cursor->addDay();
        }

        return $series;
    }

    /*
    |--------------------------------------------------------------------------
    | Profile
    |--------------------------------------------------------------------------
    */

    public function profile(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        return $this->ok($this->presentProfile($agent));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'mobile' => ['sometimes', 'string', 'max:20', 'regex:/^[0-9]{10}$/'],
            'email' => ['sometimes', 'nullable', 'email', 'max:180'],
            'address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'profile_photo' => ['sometimes', 'file', 'mimes:jpg,jpeg,png', 'max:4096'],
        ]);

        $user = $agent->user;

        if ($user) {
            $user->forceFill(array_filter([
                'name' => $data['name'] ?? null,
                'mobile' => $data['mobile'] ?? null,
                'email' => $data['email'] ?? null,
            ], fn ($v) => $v !== null))->save();
        }

        if (array_key_exists('mobile', $data)) {
            $agent->forceFill(['mobile' => $data['mobile']])->save();
        }

        if (array_key_exists('email', $data)) {
            $agent->forceFill(['email' => $data['email']])->save();
        }

        if ($request->hasFile('profile_photo')) {
            $path = $request->file('profile_photo')->store('field-agents/'.$agent->id, 'private');
            $agent->forceFill(['profile_photo_path' => $path])->save();
        }

        // Profile changes are subject to admin verification.
        $agent->forceFill(['kyc_status' => $agent->kyc_status === 'verified' ? 'verified' : 'pending'])->save();

        $this->audit($request, 'field_agent.profile.update', FieldAgent::class, $agent->id, 'Field agent profile updated', [], []);

        return $this->ok($this->presentProfile($agent->fresh()));
    }

    public function changePassword(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $agent->user;

        abort_if(! $user, 403);

        if (! \Illuminate\Support\Facades\Hash::check($data['current_password'], $user->password)) {
            return $this->fail('The current password is incorrect.', 422);
        }

        $user->forceFill(['password' => $data['password']])->save();

        $this->audit($request, 'field_agent.password.change', FieldAgent::class, $agent->id, 'Password changed', [], []);

        return $this->ok(['message' => 'Your password has been updated.']);
    }

    /*
    |--------------------------------------------------------------------------
    | Notifications
    |--------------------------------------------------------------------------
    */

    public function notifications(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $user = $agent->user;

        if (! $user) {
            return $this->ok(['data' => [], 'meta' => ['total' => 0, 'unread_count' => 0]]);
        }

        $query = Notification::where('user_id', $user->id);

        if ($request->boolean('unread')) {
            $query->whereNull('data->read_at');
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'unread_count' => Notification::where('user_id', $user->id)->whereNull('data->read_at')->count(),
            ],
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Support tickets
    |--------------------------------------------------------------------------
    */

    /**
     * The support tickets raised by the signed in field agent.
     *
     * The shared ticket endpoints are scoped to the back office, so the
     * field agent panel uses its own row scoped endpoints. A field agent can
     * only ever see the tickets they raised themselves.
     */
    public function supportTickets(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $user = $agent->user;

        abort_if(! $user, 403);

        $query = SupportTicket::where('created_by', $user->id);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SupportTicket $ticket) => $this->presentTicket($ticket))->all(),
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
     * Raise a support ticket.
     */
    public function storeSupportTicket(Request $request): JsonResponse
    {
        $agent = $this->agent($request);

        $user = $agent->user;

        abort_if(! $user, 403);

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', 'max:60'],
            'priority' => ['nullable', 'in:low,normal,medium,high,urgent'],
        ]);

        $ticket = DB::transaction(function () use ($data, $user) {
            $ticket = SupportTicket::create([
                'ticket_no' => 'SS-TKT-'.now()->year.'-'.strtoupper(substr(md5(uniqid('', true)), 0, 8)),
                'created_by' => $user->id,
                'requester_type' => 'field_agent',
                'category' => $data['category'],
                'subject' => $data['subject'],
                'description' => $data['description'] ?? null,
                'priority' => $data['priority'] ?? 'normal',
                'status' => 'OPEN',
            ]);

            if (! empty($data['description'])) {
                SupportMessage::create([
                    'support_ticket_id' => $ticket->id,
                    'created_by' => $user->id,
                    'body' => $data['description'],
                ]);
            }

            return $ticket;
        });

        $this->audit($request, 'field_agent.support_ticket.create', SupportTicket::class, $ticket->id, 'Support ticket '.$ticket->ticket_no.' created', [], []);

        return $this->ok($this->presentTicket($ticket), 201);
    }

    /**
     * A single ticket with its conversation, scoped to the owner.
     */
    public function showSupportTicket(Request $request, int $id): JsonResponse
    {
        [$ticket] = $this->ownSupportTicket($request, $id);

        return $this->ok($this->presentTicket($ticket, true));
    }

    /**
     * Reply on one of the field agent's own tickets.
     */
    public function replySupportTicket(Request $request, int $id): JsonResponse
    {
        [$ticket, $user] = $this->ownSupportTicket($request, $id);

        $data = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
        ]);

        $message = SupportMessage::create([
            'support_ticket_id' => $ticket->id,
            'created_by' => $user->id,
            'body' => $data['body'],
        ]);

        if ($ticket->status === 'WAITING_FOR_PARTNER') {
            $ticket->forceFill(['status' => 'IN_PROGRESS'])->save();
        }

        return $this->ok([
            'message' => $message,
            'ticket' => $this->presentTicket($ticket->fresh(), true),
        ], 201);
    }

    /**
     * Resolve a support ticket that belongs to the signed in field agent.
     *
     * @return array{0: SupportTicket, 1: \App\Models\User}
     */
    protected function ownSupportTicket(Request $request, int $id): array
    {
        $agent = $this->agent($request);

        $user = $agent->user;

        abort_if(! $user, 403);

        $ticket = SupportTicket::where('id', $id)
            ->where('created_by', $user->id)
            ->firstOrFail();

        return [$ticket, $user];
    }

    /*
    |--------------------------------------------------------------------------
    | Presenters
    |--------------------------------------------------------------------------
    */

    /**
     * @return array<string, mixed>
     */
    protected function presentTicket(SupportTicket $ticket, bool $detailed = false): array
    {
        $data = [
            'id' => $ticket->id,
            'ticket_no' => $ticket->ticket_no,
            'subject' => $ticket->subject,
            'description' => $ticket->description,
            'category' => $ticket->category,
            'priority' => $ticket->priority,
            'status' => $ticket->status,
            'created_at' => $ticket->created_at?->toIso8601String(),
            'updated_at' => $ticket->updated_at?->toIso8601String(),
        ];

        if ($detailed) {
            $data['messages'] = $ticket->messages()->orderBy('id')->get()->map(fn ($message) => [
                'id' => $message->id,
                'body' => $message->body,
                'created_by' => $message->created_by,
                'created_at' => $message->created_at?->toIso8601String(),
            ])->all();
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentRegistration(CentreRegistration $registration, bool $detailed = false): array
    {
        $data = [
            'id' => $registration->id,
            'registration_id' => $registration->registration_id,
            'centre_name' => $registration->centre_name,
            'owner_name' => $registration->owner_name,
            'owner_mobile' => $registration->owner_mobile,
            'alternate_mobile' => $registration->alternate_mobile,
            'email' => $registration->email,
            'state' => $registration->state,
            'district' => $registration->district,
            'subdivision' => $registration->subdivision,
            'village_town' => $registration->village_town,
            'address' => $registration->address,
            'pincode' => $registration->pincode,
            'centre_category_id' => $registration->centre_category_id,
            'centre_category' => $registration->category?->name,
            'business_type' => $registration->business_type,
            'status' => $registration->status,
            'payment_status' => $registration->payment_status,
            'application_fee' => Money::normalise($registration->application_fee),
            'partner_id' => $registration->partner_id,
            'partner_code' => $registration->partner_code,
            'wallet_credit_status' => $registration->wallet_credit_status,
            'wallet_credited_at' => $registration->wallet_credited_at?->toIso8601String(),
            'kyc_status' => $registration->kyc_status,
            'rejection_reason' => $registration->rejection_reason,
            'additional_info_requested' => $registration->additional_info_requested,
            'payment_reference' => $registration->payment_reference,
            'payment_verified_at' => $registration->payment_verified_at?->toIso8601String(),
            'submitted_at' => $registration->submitted_at?->toIso8601String(),
            'approved_at' => $registration->approved_at?->toIso8601String(),
            'rejected_at' => $registration->rejected_at?->toIso8601String(),
            'created_at' => $registration->created_at?->toIso8601String(),
        ];

        if ($detailed) {
            $data['owner_dob'] = $registration->owner_dob?->toDateString();
            $data['gender'] = $registration->gender;
            $data['pan_number'] = $registration->pan_number ? \App\Support\Masking::pan($registration->pan_number) : null;
            $data['aadhaar_last4'] = $registration->aadhaar_last4;
            $data['bank_name'] = $registration->bank_name;
            $data['bank_account_name'] = $registration->bank_account_name;
            $data['bank_ifsc'] = $registration->bank_ifsc;
            $data['latitude'] = $registration->latitude;
            $data['longitude'] = $registration->longitude;
            $data['location_consent_given'] = $registration->location_consent_given;
            $data['services_offered'] = $registration->services_offered;
            $data['documents'] = CentreRegistrationDocument::where('centre_registration_id', $registration->id)->get();
            $data['field_agent'] = $registration->fieldAgent?->only(['id', 'agent_code', 'state', 'district']);
            $data['admin_notes'] = $registration->admin_notes;
            $data['payment_order'] = $registration->paymentOrder?->only(['id', 'order_no', 'amount', 'status', 'gateway', 'gateway_order_id', 'created_at']);
            $data['wallet_transaction'] = $registration->walletTransaction?->only(['id', 'transaction_no', 'amount', 'balance_after', 'type', 'created_at']);
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentVisit(\App\Models\FieldAgentVisit $visit): array
    {
        $report = [];

        if ($visit->report) {
            $decoded = json_decode((string) $visit->report, true);
            $report = is_array($decoded) ? $decoded : ['report' => $visit->report];
        }

        $partner = $visit->partner_id ? \App\Models\Partner::find($visit->partner_id) : null;

        return [
            'id' => $visit->id,
            'centre_name' => $report['centre_name'] ?? $partner?->business_name,
            'contact_person' => $report['contact_person'] ?? null,
            'mobile' => $report['mobile'] ?? $partner?->mobile,
            'visit_purpose' => $report['visit_purpose'] ?? null,
            'visit_result' => $report['visit_result'] ?? $visit->status,
            'discussion_notes' => $report['discussion_notes'] ?? null,
            'next_follow_up_date' => $report['next_follow_up_date'] ?? null,
            'photograph_path' => $report['photograph_path'] ?? null,
            'partner_id' => $visit->partner_id,
            'centre_registration_id' => $report['centre_registration_id'] ?? null,
            'check_in_at' => $visit->check_in_at?->toIso8601String(),
            'check_out_at' => $visit->check_out_at?->toIso8601String(),
            'latitude' => $visit->latitude,
            'longitude' => $visit->longitude,
            'consent_given' => $visit->consent_given,
            'status' => $visit->status,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentProfile(FieldAgent $agent): array
    {
        return [
            'id' => $agent->id,
            'agent_code' => $agent->agent_code,
            'name' => $agent->user?->name,
            'email' => $agent->email ?? $agent->user?->email,
            'mobile' => $agent->mobile ?? $agent->user?->mobile,
            'address' => $agent->address,
            'profile_photo_path' => $agent->profile_photo_path,
            'assigned_state' => $agent->state,
            'assigned_district' => $agent->district,
            'assigned_area' => $agent->assigned_area,
            'reporting_manager' => $agent->reportingManager?->only(['id', 'employee_code', 'designation']),
            'joining_date' => $agent->joining_date?->toDateString(),
            'status' => $agent->status,
            'kyc_status' => $agent->kyc_status,
            'incentive_earned' => Money::normalise($agent->incentive_earned),
        ];
    }
}
