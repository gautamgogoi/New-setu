<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\PricingConfigurationHistory;
use App\Models\Service;
use App\Models\ServicePayoutLimit;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The Super Admin's payout limits.
 *
 * The minimum customer charge and the maximum Master Distributor payout are
 * the two numbers the whole network is bounded by. They are configured here
 * and every change is written to the pricing history.
 */
class ServicePayoutLimitController extends Controller
{
    use InteractsWithApi;

    /**
     * The limits of every service, with the ones that are not configured yet
     * falling back to the catalogue values.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'services.view');

        $query = Service::query()->with('category');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('slug', 'like', '%'.$search.'%'));
        }

        $services = $query->orderBy('name')->get();

        $limits = ServicePayoutLimit::get()->keyBy('service_id');

        $payload = $services->map(function (Service $service) use ($limits) {
            $limit = $limits->get($service->id);

            return [
                'service_id' => $service->id,
                'service_name' => $service->name,
                'category' => $service->category?->name,
                'catalogue_customer_price' => Money::normalise($service->customer_price),
                'configured' => $limit !== null,
                'minimum_customer_charge' => $limit ? Money::normalise($limit->minimum_customer_charge) : Money::normalise($service->customer_price),
                'maximum_master_distributor_payout' => $limit ? Money::normalise($limit->maximum_master_distributor_payout) : Money::normalise($service->customer_price),
                'service_cost' => $limit ? Money::normalise($limit->service_cost) : Money::normalise($service->partner_service_charge),
                'commission_calculation_type' => $limit?->commission_calculation_type ?? 'percentage',
                'commission_base' => $limit?->commission_base ?? 'customer_charge',
                'maximum_downstream_allocation' => (string) ($limit?->maximum_downstream_allocation ?? '100.000'),
                'commission_trigger' => $limit?->commission_trigger ?? 'service_completed',
                'tax_treatment' => $limit?->tax_treatment ?? 'inclusive',
                'effective_from' => $limit?->effective_from?->toDateString(),
                'status' => $limit?->status ?? 'not_configured',
            ];
        })->values();

        return $this->ok($payload);
    }

    /**
     * Save the payout limit of one service.
     */
    public function store(Request $request, int $serviceId): JsonResponse
    {
        $this->authorizePermission($request, 'services.edit');

        $service = Service::findOrFail($serviceId);

        $data = $request->validate([
            'minimum_customer_charge' => ['required', 'numeric', 'min:0'],
            'maximum_master_distributor_payout' => ['required', 'numeric', 'min:0'],
            'service_cost' => ['nullable', 'numeric', 'min:0'],
            'commission_calculation_type' => ['required', 'in:percentage,fixed'],
            'commission_base' => ['required', 'in:customer_charge,service_cost,disbursed_amount'],
            'maximum_downstream_allocation' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'commission_trigger' => ['required', 'in:application_submitted,service_completed,verified_disbursement'],
            'tax_treatment' => ['required', 'in:inclusive,exclusive,none'],
            'effective_from' => ['nullable', 'date'],
            'status' => ['required', 'in:active,inactive'],
        ]);

        $limit = DB::transaction(function () use ($data, $service, $request) {
            $limit = ServicePayoutLimit::updateOrCreate(
                ['service_id' => $service->id],
                [
                    'minimum_customer_charge' => Money::normalise($data['minimum_customer_charge']),
                    'maximum_master_distributor_payout' => Money::normalise($data['maximum_master_distributor_payout']),
                    'service_cost' => Money::normalise($data['service_cost'] ?? 0),
                    'commission_calculation_type' => $data['commission_calculation_type'],
                    'commission_base' => $data['commission_base'],
                    'maximum_downstream_allocation' => $data['maximum_downstream_allocation'] ?? 100,
                    'commission_trigger' => $data['commission_trigger'],
                    'tax_treatment' => $data['tax_treatment'],
                    'effective_from' => $data['effective_from'] ?? null,
                    'status' => $data['status'],
                ],
            );

            PricingConfigurationHistory::create([
                'level' => 'admin',
                'configuration_type' => 'payout_limit',
                'service_id' => $service->id,
                'customer_charge' => Money::normalise($data['minimum_customer_charge']),
                'allocation' => Money::normalise($data['maximum_master_distributor_payout']),
                'remaining_margin' => Money::normalise(
                    (float) $data['maximum_master_distributor_payout'] - (float) $data['minimum_customer_charge']
                ),
                'payload' => json_encode($data),
                'changed_by' => $request->user()?->id,
            ]);

            $this->audit($request, 'service_payout_limit.save', Service::class, $service->id, 'Payout limit saved for '.$service->name, [], $limit->toArray());

            return $limit;
        });

        return $this->ok([
            'service_id' => $limit->service_id,
            'minimum_customer_charge' => Money::normalise($limit->minimum_customer_charge),
            'maximum_master_distributor_payout' => Money::normalise($limit->maximum_master_distributor_payout),
            'service_cost' => Money::normalise($limit->service_cost),
            'commission_calculation_type' => $limit->commission_calculation_type,
            'commission_base' => $limit->commission_base,
            'maximum_downstream_allocation' => (string) $limit->maximum_downstream_allocation,
            'commission_trigger' => $limit->commission_trigger,
            'tax_treatment' => $limit->tax_treatment,
            'effective_from' => $limit->effective_from?->toDateString(),
            'status' => $limit->status,
        ]);
    }
}
