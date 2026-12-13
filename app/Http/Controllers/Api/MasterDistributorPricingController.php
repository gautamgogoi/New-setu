<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Distributor;
use App\Models\DistributorServiceMargin;
use App\Models\MasterDistributor;
use App\Models\MasterDistributorServicePricing;
use App\Models\Partner;
use App\Models\PricingConfigurationHistory;
use App\Models\RetailerServiceMargin;
use App\Models\Service;
use App\Models\ServicePayoutLimit;
use App\Services\MasterDistributorNetwork;
use App\Services\PricingEngine;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The Master Distributor's service charge and margin configuration.
 *
 * Every number the Master Distributor sets is validated on the server
 * against the Super Admin's payout limits, and the remaining margin is
 * always computed by the pricing engine — never by the browser.
 */
class MasterDistributorPricingController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly MasterDistributorNetwork $network,
        private readonly PricingEngine $pricing,
    ) {
    }

    /**
     * The services the Master Distributor may price, with the Super Admin's
     * limits and the Master Distributor's own charge next to them.
     */
    public function services(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = Service::query()->where('is_published', true)->with('category');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('slug', 'like', '%'.$search.'%'));
        }

        $rows = $query->orderBy('name')->get();

        $pricing = MasterDistributorServicePricing::where('master_distributor_id', $master->id)
            ->get()
            ->keyBy('service_id');

        $payload = $rows->map(function (Service $service) use ($pricing) {
            $row = $pricing->get($service->id);

            $limits = $this->pricing->limitsFor($service);

            return [
                'service_id' => $service->id,
                'service_name' => $service->name,
                'service_slug' => $service->slug,
                'service_type' => $service->service_type,
                'category' => $service->category?->name,
                'minimum_customer_charge' => $limits['minimum_customer_charge'],
                'maximum_master_distributor_payout' => $limits['maximum_master_distributor_payout'],
                'service_cost' => $limits['service_cost'],
                'commission_calculation_type' => $limits['commission_calculation_type'],
                'commission_base' => $limits['commission_base'],
                'commission_trigger' => $limits['commission_trigger'],
                'tax_treatment' => $limits['tax_treatment'],
                'limits_configured' => $limits['is_configured'],
                'customer_charge' => $row ? Money::normalise($row->customer_charge) : Money::normalise($service->customer_price),
                'configured' => $row !== null,
                'effective_from' => $row?->effective_from?->toDateString(),
                'status' => $row?->status ?? 'not_configured',
            ];
        })->values();

        return $this->ok($payload);
    }

    /**
     * Save the customer charge the Master Distributor quotes for a service.
     */
    public function saveServicePricing(Request $request, int $serviceId): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $view = $this->pricing->saveServicePricing(
            $master->id,
            $serviceId,
            $data,
            $request->user()?->id,
        );

        $this->audit($request, 'master_distributor.pricing.save', Service::class, $serviceId, 'Master distributor service charge saved', [], $view);

        return $this->ok($view);
    }

    /**
     * The margins the Master Distributor has set for one distributor.
     */
    public function distributorMargins(Request $request, int $distributorId): JsonResponse
    {
        $master = $this->network->require($request->user());

        $distributor = Distributor::findOrFail($distributorId);

        abort_unless((int) $distributor->master_distributor_id === $master->id, 403, 'That distributor is not in your network.');

        $rows = DistributorServiceMargin::where('master_distributor_id', $master->id)
            ->where('distributor_id', $distributor->id)
            ->with('service')
            ->get();

        return $this->ok($rows->map(fn (DistributorServiceMargin $margin) => $this->pricing->marginView($margin, 'distributor'))->values());
    }

    /**
     * Save the Master Distributor's allocation to one of its distributors.
     */
    public function saveDistributorMargin(Request $request, int $distributorId, int $serviceId): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'distributor_margin' => ['required', 'numeric', 'min:0'],
            'retailer_allocation' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $view = $this->pricing->saveDistributorMargin(
            $master->id,
            $distributorId,
            $serviceId,
            $data,
            $request->user()?->id,
        );

        $this->audit($request, 'master_distributor.distributor_margin.save', Distributor::class, $distributorId, 'Distributor margin saved', [], $view);

        return $this->ok($view);
    }

    /**
     * The margins the Master Distributor has set for one direct retailer.
     */
    public function retailerMargins(Request $request, int $partnerId): JsonResponse
    {
        $master = $this->network->require($request->user());

        $partner = Partner::findOrFail($partnerId);

        abort_unless((int) $partner->master_distributor_id === $master->id, 403, 'That retail partner is not in your network.');

        $rows = RetailerServiceMargin::where('master_distributor_id', $master->id)
            ->where('partner_id', $partner->id)
            ->with('service')
            ->get();

        return $this->ok($rows->map(fn (RetailerServiceMargin $margin) => $this->pricing->marginView($margin, 'retailer'))->values());
    }

    /**
     * Save the Master Distributor's allocation to one of its direct retailers.
     */
    public function saveRetailerMargin(Request $request, int $partnerId, int $serviceId): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'retailer_margin' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        $view = $this->pricing->saveRetailerMargin(
            $master->id,
            $partnerId,
            $serviceId,
            $data,
            $request->user()?->id,
        );

        $this->audit($request, 'master_distributor.retailer_margin.save', Partner::class, $partnerId, 'Direct retailer margin saved', [], $view);

        return $this->ok($view);
    }

    /**
     * A live preview of a configuration, without saving it.
     */
    public function preview(Request $request): JsonResponse
    {
        $this->network->require($request->user());

        $data = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'distributor_margin' => ['nullable', 'numeric', 'min:0'],
            'retailer_allocation' => ['nullable', 'numeric', 'min:0'],
            'retailer_margin' => ['nullable', 'numeric', 'min:0'],
        ]);

        return $this->ok($this->pricing->preview((int) $data['service_id'], $data));
    }

    /**
     * The pricing change history of the Master Distributor.
     */
    public function history(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $rows = PricingConfigurationHistory::where('master_distributor_id', $master->id)
            ->orderByDesc('id')
            ->limit(200)
            ->get();

        return $this->ok($rows->map(fn (PricingConfigurationHistory $row) => [
            'id' => $row->id,
            'configuration_type' => $row->configuration_type,
            'distributor_id' => $row->distributor_id,
            'partner_id' => $row->partner_id,
            'service_id' => $row->service_id,
            'customer_charge' => Money::normalise($row->customer_charge),
            'allocation' => Money::normalise($row->allocation),
            'remaining_margin' => Money::normalise($row->remaining_margin),
            'payload' => $row->payload,
            'changed_by' => $row->changed_by,
            'changed_at' => $row->created_at?->toIso8601String(),
        ])->values());
    }

    /**
     * The payout limits the Super Admin has set, so the Master Distributor
     * can see the ceiling it is working inside.
     */
    public function limits(Request $request): JsonResponse
    {
        $this->network->require($request->user());

        $rows = ServicePayoutLimit::with('service')->where('status', 'active')->orderBy('service_id')->get();

        return $this->ok($rows->map(fn (ServicePayoutLimit $limit) => [
            'service_id' => $limit->service_id,
            'service_name' => $limit->service?->name,
            'minimum_customer_charge' => Money::normalise($limit->minimum_customer_charge),
            'maximum_master_distributor_payout' => Money::normalise($limit->maximum_master_distributor_payout),
            'service_cost' => Money::normalise($limit->service_cost),
            'commission_calculation_type' => $limit->commission_calculation_type,
            'commission_base' => $limit->commission_base,
            'maximum_downstream_allocation' => (string) $limit->maximum_downstream_allocation,
            'commission_trigger' => $limit->commission_trigger,
            'tax_treatment' => $limit->tax_treatment,
            'effective_from' => $limit->effective_from?->toDateString(),
        ])->values());
    }
}
