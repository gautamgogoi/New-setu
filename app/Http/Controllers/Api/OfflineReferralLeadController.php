<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Partner;
use App\Models\ReferralConversion;
use App\Models\ServiceReferralSetting;
use App\Services\ReferralService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class OfflineReferralLeadController extends Controller
{
    public function __construct(private readonly ReferralService $referrals) {}

    public function partnerIndex(Request $request): JsonResponse
    {
        $partner = $this->partnerFor($request);
        $rows = ReferralConversion::with(['service', 'setting', 'commissionTransaction'])
            ->where('partner_id', $partner->id)->where('source', 'offline')
            ->latest()->paginate(min(max((int) $request->input('per_page', 20), 1), 100));

        return response()->json(['data' => $rows->items(), 'meta' => [
            'current_page' => $rows->currentPage(), 'last_page' => $rows->lastPage(),
            'per_page' => $rows->perPage(), 'total' => $rows->total(),
        ]]);
    }

    public function store(Request $request): JsonResponse
    {
        $partner = $this->partnerFor($request);
        abort_unless(in_array(strtolower((string) $partner->status), ['active', 'approved'], true), 403, 'Your partner account is not active.');

        $data = $request->validate([
            'service_referral_setting_id' => ['required', 'integer', 'exists:service_referral_settings,id'],
            'customer_name' => ['required', 'string', 'max:180'],
            'customer_mobile' => ['required', 'string', 'max:20'],
            'external_reference' => ['nullable', 'string', 'max:190'],
            'eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'evidence' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ]);

        $setting = ServiceReferralSetting::whereKey($data['service_referral_setting_id'])
            ->where('is_active', true)->firstOrFail();
        $link = $partner->id
            ? \App\Models\PartnerReferralLink::where('partner_id', $partner->id)
                ->where('service_referral_setting_id', $setting->id)->first()
            : null;

        $externalReference = trim((string) ($data['external_reference'] ?? ''));
        if ($externalReference === '') {
            $externalReference = 'OFF-'.strtoupper(bin2hex(random_bytes(8)));
        }

        $path = $request->file('evidence')->store('private/referral-evidence', 'local');
        try {
            $conversion = DB::transaction(function () use ($partner, $setting, $link, $data, $externalReference, $path, $request) {
                // Serialize submissions for this referral setting so two
                // simultaneous requests cannot both pass the duplicate check.
                $lockedSetting = ServiceReferralSetting::whereKey($setting->id)
                    ->lockForUpdate()->firstOrFail();
                $duplicate = ReferralConversion::where('service_referral_setting_id', $lockedSetting->id)
                    ->where('external_reference', $externalReference)->exists();
                if ($duplicate) {
                    throw ValidationException::withMessages([
                        'external_reference' => ['This provider reference has already been submitted.'],
                    ]);
                }

                $conversion = ReferralConversion::create([
                    'partner_referral_link_id' => $link?->id,
                    'partner_id' => $partner->id,
                    'service_id' => $setting->service_id,
                    'service_referral_setting_id' => $setting->id,
                    'external_reference' => $externalReference,
                    'customer_name' => $data['customer_name'],
                    'customer_mobile' => $data['customer_mobile'],
                    'eligible_amount' => $data['eligible_amount'] ?? 0,
                    'status' => 'PENDING',
                    'source' => 'offline',
                    'notes' => $data['notes'] ?? null,
                    'evidence_path' => $path,
                    'submitted_by' => $request->user()->id,
                    'submitted_at' => now(),
                ]);
                DB::table('referral_conversion_events')->insert([
                    'referral_conversion_id' => $conversion->id, 'actor_user_id' => $request->user()->id,
                    'event' => 'SUBMITTED', 'from_status' => null, 'to_status' => 'PENDING',
                    'remarks' => 'Offline lead submitted for verification', 'created_at' => now(),
                ]);
                return $conversion;
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($path);
            throw $e;
        }

        return response()->json(['data' => $conversion], 201);
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $query = ReferralConversion::with(['partner', 'service', 'setting', 'commissionTransaction'])
            ->where('source', 'offline');
        if ($request->filled('status')) $query->where('status', $request->string('status'));
        if ($request->filled('search')) {
            $term = '%'.trim((string) $request->input('search')).'%';
            $query->where(fn ($q) => $q->where('customer_name', 'like', $term)
                ->orWhere('customer_mobile', 'like', $term)->orWhere('external_reference', 'like', $term));
        }
        $rows = $query->latest()->paginate(min(max((int) $request->input('per_page', 25), 1), 100));
        return response()->json(['data' => $rows->items(), 'meta' => [
            'current_page' => $rows->currentPage(), 'last_page' => $rows->lastPage(),
            'per_page' => $rows->perPage(), 'total' => $rows->total(),
        ]]);
    }

    public function review(Request $request, int $id): JsonResponse
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $data = $request->validate(['notes' => ['nullable', 'string', 'max:2000']]);
        $conversion = ReferralConversion::where('source', 'offline')->findOrFail($id);
        abort_unless(in_array($conversion->status, ['PENDING', 'UNDER_REVIEW'], true), 422, 'This lead is no longer reviewable.');
        $this->transition($conversion, 'UNDER_REVIEW', $request, $data['notes'] ?? 'Verification started');
        return response()->json(['data' => $conversion->fresh()]);
    }

    public function verify(Request $request, int $id): JsonResponse
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $data = $request->validate([
            'eligible_amount' => ['required', 'numeric', 'min:0'],
            'notes' => ['required', 'string', 'max:2000'],
        ]);
        $conversion = ReferralConversion::where('source', 'offline')->findOrFail($id);
        DB::transaction(function () use ($conversion, $data, $request) {
            $locked = ReferralConversion::whereKey($conversion->id)->lockForUpdate()->firstOrFail();
            abort_unless(in_array($locked->status, ['PENDING', 'UNDER_REVIEW'], true), 422, 'Only pending or under-review leads can be verified.');
            $from = $locked->status;
            $locked->forceFill(['eligible_amount' => $data['eligible_amount'], 'reviewed_by' => $request->user()->id])->save();
            $this->referrals->verifyConversion($locked, $request->user()->id, $data['notes']);
            DB::table('referral_conversion_events')->insert([
                'referral_conversion_id' => $locked->id, 'actor_user_id' => $request->user()->id,
                'event' => 'VERIFIED', 'from_status' => $from, 'to_status' => $locked->status,
                'remarks' => $data['notes'], 'created_at' => now(),
            ]);
        });
        return response()->json(['data' => $conversion->fresh()]);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:2000']]);
        $conversion = ReferralConversion::where('source', 'offline')->findOrFail($id);
        abort_unless(in_array($conversion->status, ['PENDING', 'UNDER_REVIEW'], true), 422, 'Only pending or under-review leads can be rejected.');
        $from = $conversion->status;
        DB::transaction(function () use ($conversion, $data, $request, $from) {
            $conversion->forceFill(['reviewed_by' => $request->user()->id])->save();
            $this->referrals->rejectConversion($conversion, $request->user()->id, $data['reason']);
            DB::table('referral_conversion_events')->insert([
                'referral_conversion_id' => $conversion->id, 'actor_user_id' => $request->user()->id,
                'event' => 'REJECTED', 'from_status' => $from, 'to_status' => 'REJECTED',
                'remarks' => $data['reason'], 'created_at' => now(),
            ]);
        });
        return response()->json(['data' => $conversion->fresh()]);
    }

    public function events(Request $request, int $id): JsonResponse
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $conversion = ReferralConversion::where('source', 'offline')->findOrFail($id);
        return response()->json(['data' => DB::table('referral_conversion_events')
            ->where('referral_conversion_id', $conversion->id)->orderBy('id')->get()]);
    }

    public function evidence(Request $request, int $id)
    {
        $this->adminPermission($request, 'marketplace.referral.verify');
        $conversion = ReferralConversion::where('source', 'offline')->findOrFail($id);
        abort_unless($conversion->evidence_path, 404);
        abort_unless(Storage::disk('local')->exists($conversion->evidence_path), 404);
        return Storage::disk('local')->download($conversion->evidence_path);
    }

    private function transition(ReferralConversion $conversion, string $to, Request $request, string $remarks): void
    {
        $from = $conversion->status;
        DB::transaction(function () use ($conversion, $to, $request, $remarks, $from) {
            $conversion->forceFill(['status' => $to, 'reviewed_by' => $request->user()->id, 'notes' => $remarks])->save();
            DB::table('referral_conversion_events')->insert([
                'referral_conversion_id' => $conversion->id, 'actor_user_id' => $request->user()->id,
                'event' => 'STATUS_CHANGED', 'from_status' => $from, 'to_status' => $to,
                'remarks' => $remarks, 'created_at' => now(),
            ]);
        });
    }

    private function partnerFor(Request $request): Partner
    {
        $partner = Partner::where('user_id', $request->user()->id)->first();
        abort_unless($partner, 403, 'Partner account not found.');
        return $partner;
    }

    private function adminPermission(Request $request, string $permission): void
    {
        abort_unless($request->user()?->hasPermission($permission), 403, 'Forbidden.');
    }
}
