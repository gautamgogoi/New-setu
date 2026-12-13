<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Partner;
use App\Models\PartnerReferralLink;
use App\Models\ReferralConversion;
use App\Models\ReferralImportBatch;
use App\Models\ServiceReferralSetting;
use App\Services\ReferralService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Referral conversion verification and commission approval.
 *
 * A click never creates money. Only a conversion that an authorised admin
 * has verified can become commission, and crediting it is idempotent.
 */
class ReferralAdminController extends Controller
{
    use InteractsWithApi;

    public function __construct(private readonly ReferralService $referralService) {}

    /**
     * The conversions across the whole network.
     */
    public function conversions(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $query = ReferralConversion::with(['partner', 'service', 'setting']);

        if ($request->filled('status')) {
            $query->where('status', (string) $request->input('status'));
        }

        if ($request->filled('partner_id')) {
            $query->where('partner_id', (int) $request->input('partner_id'));
        }

        if ($request->filled('service_id')) {
            $query->where('service_id', (int) $request->input('service_id'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('external_reference', 'like', '%'.$search.'%')
                ->orWhere('customer_name', 'like', '%'.$search.'%')
                ->orWhere('customer_mobile', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (ReferralConversion $conversion) => $this->presentConversion($conversion))->values(),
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
     * Record a conversion against a partner referral link.
     */
    public function storeConversion(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $data = $request->validate([
            'partner_referral_link_id' => ['required', 'integer', 'exists:partner_referral_links,id'],
            'external_reference' => ['required', 'string', 'max:190'],
            'customer_name' => ['nullable', 'string', 'max:180'],
            'customer_mobile' => ['nullable', 'string', 'max:20'],
            'eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $link = PartnerReferralLink::findOrFail((int) $data['partner_referral_link_id']);

        $conversion = DB::transaction(function () use ($data, $link) {
            $conversion = ReferralConversion::firstOrNew([
                'service_referral_setting_id' => $link->service_referral_setting_id,
                'external_reference' => $data['external_reference'],
            ]);

            $conversion->fill([
                'partner_referral_link_id' => $link->id,
                'partner_id' => $link->partner_id,
                'service_id' => $link->service_id,
                'customer_name' => $data['customer_name'] ?? null,
                'customer_mobile' => $data['customer_mobile'] ?? null,
                'eligible_amount' => $this->money($data['eligible_amount'] ?? 0),
                'status' => 'PENDING',
                'source' => 'manual',
                'notes' => $data['notes'] ?? null,
            ])->save();

            return $conversion;
        });

        $calculation = $this->referralService->calculateCommission($conversion);

        return $this->ok([
            'conversion' => $this->presentConversion($conversion),
            'potential_commission' => $calculation['amount'],
        ], 201);
    }

    /**
     * Verify a conversion. The conversion becomes eligible for commission.
     */
    public function verifyConversion(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $conversion = ReferralConversion::findOrFail($id);

        $data = $request->validate([
            'eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        if ($request->filled('eligible_amount')) {
            $conversion->forceFill(['eligible_amount' => $this->money($data['eligible_amount'])])->save();
        }

        $conversion = $this->referralService->verifyConversion(
            $conversion,
            $request->user()?->id,
            $data['notes'] ?? null
        );

        $calculation = $this->referralService->calculateCommission($conversion);

        $this->audit($request, 'referral.conversion.verify', ReferralConversion::class, $conversion->id, 'Referral conversion verified', [], [
            'external_reference' => $conversion->external_reference,
            'potential_commission' => $calculation['amount'],
        ]);

        return $this->ok([
            'conversion' => $this->presentConversion($conversion),
            'potential_commission' => $calculation['amount'],
        ]);
    }

    /**
     * Reject a conversion. It can never be credited afterwards.
     */
    public function rejectConversion(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $conversion = ReferralConversion::findOrFail($id);

        $data = $request->validate([
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $conversion = $this->referralService->rejectConversion($conversion, $request->user()?->id, $data['notes'] ?? null);

        $this->audit($request, 'referral.conversion.reject', ReferralConversion::class, $conversion->id, 'Referral conversion rejected', [], [
            'external_reference' => $conversion->external_reference,
        ]);

        return $this->ok($this->presentConversion($conversion));
    }

    /**
     * Approve a verified conversion and credit the partner's commission
     * wallet. Replaying this request can never credit twice.
     */
    public function approveConversion(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.approve');

        $conversion = ReferralConversion::findOrFail($id);

        if ($conversion->status !== 'CONVERTED') {
            return $this->fail(
                'Only a verified conversion can be approved for commission.',
                422,
                ['conversion' => ['This conversion has not been verified yet.']]
            );
        }

        $transaction = $this->referralService->creditCommission($conversion, $request->user()?->id);

        $this->audit($request, 'referral.conversion.approve', ReferralConversion::class, $conversion->id, 'Referral commission credited', [], [
            'external_reference' => $conversion->external_reference,
            'amount' => $conversion->commission_amount,
            'transaction_no' => $transaction?->transaction_no,
        ]);

        return $this->ok([
            'conversion' => $this->presentConversion($conversion->fresh()),
            'commission_transaction' => $transaction ? [
                'id' => $transaction->id,
                'transaction_no' => $transaction->transaction_no,
                'amount' => $transaction->amount,
                'status' => $transaction->status,
                'credited_at' => $transaction->credited_at?->toIso8601String(),
            ] : null,
        ]);
    }

    /**
     * Import a provider conversion report.
     *
     * Rows arrive as JSON. Each row needs a partner, an external reference
     * and an eligible amount. Rows that cannot be matched are rejected and
     * reported back rather than silently dropped.
     */
    public function importConversions(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $data = $request->validate([
            'service_referral_setting_id' => ['required', 'integer', 'exists:service_referral_settings,id'],
            'file_name' => ['nullable', 'string', 'max:190'],
            'rows' => ['required', 'array', 'min:1', 'max:5000'],
            'rows.*.partner_code' => ['required', 'string', 'max:60'],
            'rows.*.external_reference' => ['required', 'string', 'max:190'],
            'rows.*.eligible_amount' => ['nullable', 'numeric', 'min:0'],
            'rows.*.customer_name' => ['nullable', 'string', 'max:180'],
            'rows.*.customer_mobile' => ['nullable', 'string', 'max:20'],
        ]);

        $setting = ServiceReferralSetting::findOrFail((int) $data['service_referral_setting_id']);

        $batch = DB::transaction(function () use ($data, $setting, $request) {
            $batch = ReferralImportBatch::create([
                'service_provider_id' => $setting->service_provider_id,
                'service_referral_setting_id' => $setting->id,
                'file_name' => $data['file_name'] ?? 'manual-import.csv',
                'imported_by' => $request->user()?->id,
                'status' => 'PROCESSING',
                'total_rows' => count($data['rows']),
            ]);

            $imported = 0;
            $rejected = 0;

            foreach ($data['rows'] as $row) {
                $partner = Partner::where('partner_code', $row['partner_code'])->first();

                if (! $partner) {
                    $rejected++;
                    continue;
                }

                $link = PartnerReferralLink::where('partner_id', $partner->id)
                    ->where('service_referral_setting_id', $setting->id)
                    ->orderByDesc('id')
                    ->first();

                if (! $link) {
                    $rejected++;
                    continue;
                }

                // A provider reference is unique per provider setting, so a
                // re-import of the same file can never double count.
                $existing = ReferralConversion::where('service_referral_setting_id', $setting->id)
                    ->where('external_reference', $row['external_reference'])
                    ->first();

                if ($existing) {
                    $rejected++;
                    continue;
                }

                ReferralConversion::create([
                    'partner_referral_link_id' => $link->id,
                    'partner_id' => $partner->id,
                    'service_id' => $setting->service_id,
                    'service_referral_setting_id' => $setting->id,
                    'referral_import_batch_id' => $batch->id,
                    'external_reference' => $row['external_reference'],
                    'customer_name' => $row['customer_name'] ?? null,
                    'customer_mobile' => $row['customer_mobile'] ?? null,
                    'eligible_amount' => $this->money($row['eligible_amount'] ?? 0),
                    'status' => 'PENDING',
                    'source' => 'import',
                ]);

                $imported++;
            }

            $batch->forceFill([
                'status' => 'COMPLETED',
                'imported_rows' => $imported,
                'rejected_rows' => $rejected,
            ])->save();

            return $batch;
        });

        $this->audit($request, 'referral.import', ReferralImportBatch::class, $batch->id, 'Referral conversions imported', [], [
            'total_rows' => $batch->total_rows,
            'imported_rows' => $batch->imported_rows,
            'rejected_rows' => $batch->rejected_rows,
        ]);

        return $this->ok([
            'batch_id' => $batch->id,
            'total_rows' => $batch->total_rows,
            'imported_rows' => $batch->imported_rows,
            'rejected_rows' => $batch->rejected_rows,
            'status' => $batch->status,
        ], 201);
    }

    /**
     * The import history.
     */
    public function importBatches(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'marketplace.referral.verify');

        $batches = ReferralImportBatch::orderByDesc('id')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($batches->items())->map(fn (ReferralImportBatch $batch) => [
                'id' => $batch->id,
                'file_name' => $batch->file_name,
                'status' => $batch->status,
                'total_rows' => $batch->total_rows,
                'imported_rows' => $batch->imported_rows,
                'rejected_rows' => $batch->rejected_rows,
                'created_at' => $batch->created_at?->toIso8601String(),
            ])->values(),
            'meta' => [
                'current_page' => $batches->currentPage(),
                'last_page' => $batches->lastPage(),
                'per_page' => $batches->perPage(),
                'total' => $batches->total(),
                'from' => $batches->firstItem(),
                'to' => $batches->lastItem(),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentConversion(ReferralConversion $conversion): array
    {
        return [
            'id' => $conversion->id,
            'partner_id' => $conversion->partner_id,
            'partner_code' => $conversion->partner?->partner_code,
            'partner_name' => $conversion->partner?->business_name,
            'service_id' => $conversion->service_id,
            'service_name' => $conversion->service?->name,
            'provider_name' => $conversion->setting?->provider_name,
            'external_reference' => $conversion->external_reference,
            'customer_name' => $conversion->customer_name,
            'customer_mobile' => $conversion->customer_mobile,
            'eligible_amount' => $conversion->eligible_amount,
            'commission_amount' => $conversion->commission_amount,
            'status' => $conversion->status,
            'source' => $conversion->source,
            'notes' => $conversion->notes,
            'verified_at' => $conversion->verified_at?->toIso8601String(),
            'created_at' => $conversion->created_at?->toIso8601String(),
        ];
    }
}
