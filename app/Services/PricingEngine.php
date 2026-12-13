<?php

namespace App\Services;

use App\Models\Distributor;
use App\Models\DistributorServiceMargin;
use App\Models\MasterDistributorServicePricing;
use App\Models\Partner;
use App\Models\RetailerServiceMargin;
use App\Models\Service;
use App\Models\ServicePayoutLimit;
use Illuminate\Support\Facades\DB;
use App\Support\Money;
use Illuminate\Support\Facades\Validator;

/**
 * The Master Distributor pricing and margin engine.
 *
 * The financial rule of the platform:
 *
 *     Maximum Master Distributor Payout
 *     − Distributor Allocation
 *     − Retailer Allocation
 *     = Master Distributor Remaining Margin
 *
 * and for a direct retail partner:
 *
 *     Maximum Master Distributor Payout
 *     − Direct Retailer Allocation
 *     = Master Distributor Remaining Margin
 *
 * The maximum payout is the pool the downstream allocations come out of. It
 * is not an amount on top of them, and the customer charge is a separate
 * number — the two are never assumed to be the same.
 *
 * Every calculation and every validation runs on the server. The frontend
 * only ever shows a preview of what the server computed.
 */
class PricingEngine
{
    /**
     * The payout limits of a service, falling back to the catalogue values
     * when the Super Admin has not set an explicit limit yet.
     *
     * @return array{minimum_customer_charge:string, maximum_master_distributor_payout:string, service_cost:string, commission_calculation_type:string, commission_base:string, maximum_downstream_allocation:string, commission_trigger:string, tax_treatment:string, is_configured:bool}
     */
    public function limitsFor(Service $service): array
    {
        $limit = ServicePayoutLimit::where('service_id', $service->id)
            ->where('status', 'active')
            ->first();

        if ($limit) {
            return [
                'minimum_customer_charge' => $this->money($limit->minimum_customer_charge),
                'maximum_master_distributor_payout' => $this->money($limit->maximum_master_distributor_payout),
                'service_cost' => $this->money($limit->service_cost),
                'commission_calculation_type' => (string) $limit->commission_calculation_type,
                'commission_base' => (string) $limit->commission_base,
                'maximum_downstream_allocation' => (string) $limit->maximum_downstream_allocation,
                'commission_trigger' => (string) $limit->commission_trigger,
                'tax_treatment' => (string) $limit->tax_treatment,
                'is_configured' => true,
            ];
        }

        // Without an explicit limit the Master Distributor may only allocate
        // up to the customer charge the catalogue publishes, and never below
        // it. This keeps the engine safe on a fresh installation.
        $catalogueCharge = $this->money($service->customer_price);

        return [
            'minimum_customer_charge' => $catalogueCharge,
            'maximum_master_distributor_payout' => $catalogueCharge,
            'service_cost' => $this->money($service->partner_service_charge),
            'commission_calculation_type' => 'percentage',
            'commission_base' => 'customer_charge',
            'maximum_downstream_allocation' => '100.000',
            'commission_trigger' => 'service_completed',
            'tax_treatment' => 'inclusive',
            'is_configured' => false,
        ];
    }

    /**
     * The full pricing picture of one service for one Master Distributor.
     *
     * @return array<string, mixed>
     */
    public function serviceView(MasterDistributorServicePricing $pricing, ?Service $service = null): array
    {
        $service ??= $pricing->service;

        $limits = $this->limitsFor($service);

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
            'maximum_downstream_allocation' => $limits['maximum_downstream_allocation'],
            'commission_trigger' => $limits['commission_trigger'],
            'tax_treatment' => $limits['tax_treatment'],
            'limits_configured' => $limits['is_configured'],
            'customer_charge' => $this->money($pricing->customer_charge),
            'effective_from' => $pricing->effective_from?->toDateString(),
            'status' => $pricing->status,
        ];
    }

    /**
     * Save the customer charge the Master Distributor quotes for a service.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function saveServicePricing(int $masterDistributorId, int $serviceId, array $data, ?int $changedBy = null): array
    {
        $service = Service::findOrFail($serviceId);
        $limits = $this->limitsFor($service);

        $charge = $this->toMoney($data['customer_charge'] ?? 0);

        $validator = Validator::make($data, [
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
        ]);

        $validator->after(function ($validator) use ($charge, $limits) {
            if (bccomp($charge, $limits['minimum_customer_charge'], 2) < 0) {
                $validator->errors()->add(
                    'customer_charge',
                    'The customer charge cannot be below the minimum customer charge of '.Money::format($limits['minimum_customer_charge']).'.'
                );
            }
        });

        if ($validator->fails()) {
            throw new \Illuminate\Validation\ValidationException($validator);
        }

        $pricing = DB::transaction(function () use ($masterDistributorId, $serviceId, $charge, $data, $changedBy, $limits) {
            $pricing = MasterDistributorServicePricing::updateOrCreate(
                ['master_distributor_id' => $masterDistributorId, 'service_id' => $serviceId],
                [
                    'customer_charge' => $charge,
                    'effective_from' => $data['effective_from'] ?? null,
                    'status' => $data['status'] ?? 'active',
                ]
            );

            $this->recordHistory('master_distributor', 'service_pricing', $masterDistributorId, null, $pricing->partner_id ?? null, $serviceId, $charge, '0.00', $this->remainingMargin($limits['maximum_master_distributor_payout'], '0.00', '0.00'), $changedBy, [
                'before' => $pricing->getOriginal('customer_charge'),
                'after' => $charge,
                'minimum_customer_charge' => $limits['minimum_customer_charge'],
            ]);

            return $pricing;
        });

        return $this->serviceView($pricing->fresh(), $service);
    }

    /**
     * Save the Master Distributor's allocation to one of its distributors.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function saveDistributorMargin(int $masterDistributorId, int $distributorId, int $serviceId, array $data, ?int $changedBy = null): array
    {
        $distributor = Distributor::findOrFail($distributorId);

        // The distributor must belong to this Master Distributor.
        abort_unless((int) $distributor->master_distributor_id === $masterDistributorId, 403, 'That distributor is not in your network.');

        $service = Service::findOrFail($serviceId);
        $limits = $this->limitsFor($service);

        $charge = $this->toMoney($data['customer_charge'] ?? 0);
        $distributorMargin = $this->toMoney($data['distributor_margin'] ?? 0);
        $retailerAllocation = $this->toMoney($data['retailer_allocation'] ?? 0);

        $validator = Validator::make($data, [
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'distributor_margin' => ['required', 'numeric', 'min:0'],
            'retailer_allocation' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
        ]);

        $validator->after(function ($validator) use ($charge, $distributorMargin, $retailerAllocation, $limits) {
            if (bccomp($charge, $limits['minimum_customer_charge'], 2) < 0) {
                $validator->errors()->add(
                    'customer_charge',
                    'The assigned customer charge cannot be below the minimum customer charge of '.Money::format($limits['minimum_customer_charge']).'.'
                );
            }

            $total = bcadd($distributorMargin, $retailerAllocation, 2);

            if (bccomp($total, $limits['maximum_master_distributor_payout'], 2) > 0) {
                $validator->errors()->add(
                    'distributor_margin',
                    'The downstream allocations of '.Money::format($total).' exceed the maximum Master Distributor payout of '.Money::format($limits['maximum_master_distributor_payout']).'.'
                );
            }

            if (bccomp($distributorMargin, '0', 2) < 0 || bccomp($retailerAllocation, '0', 2) < 0) {
                $validator->errors()->add('distributor_margin', 'Margins cannot be negative.');
            }
        });

        if ($validator->fails()) {
            throw new \Illuminate\Validation\ValidationException($validator);
        }

        $margin = DB::transaction(function () use ($masterDistributorId, $distributorId, $serviceId, $charge, $distributorMargin, $retailerAllocation, $data, $changedBy, $limits) {
            $margin = DistributorServiceMargin::updateOrCreate(
                [
                    'master_distributor_id' => $masterDistributorId,
                    'distributor_id' => $distributorId,
                    'service_id' => $serviceId,
                ],
                [
                    'customer_charge' => $charge,
                    'distributor_margin' => $distributorMargin,
                    'retailer_allocation' => $retailerAllocation,
                    'effective_from' => $data['effective_from'] ?? null,
                    'status' => $data['status'] ?? 'active',
                ]
            );

            $remaining = $this->remainingMargin(
                $limits['maximum_master_distributor_payout'],
                $distributorMargin,
                $retailerAllocation
            );

            $this->recordHistory('master_distributor', 'distributor_margin', $masterDistributorId, $distributorId, null, $serviceId, $charge, bcadd($distributorMargin, $retailerAllocation, 2), $remaining, $changedBy, [
                'distributor_margin' => $distributorMargin,
                'retailer_allocation' => $retailerAllocation,
                'maximum_master_distributor_payout' => $limits['maximum_master_distributor_payout'],
            ]);

            return $margin;
        });

        return $this->marginView($margin->fresh(), 'distributor');
    }

    /**
     * Save the Master Distributor's allocation to one of its direct retailers.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function saveRetailerMargin(int $masterDistributorId, int $partnerId, int $serviceId, array $data, ?int $changedBy = null): array
    {
        $partner = Partner::findOrFail($partnerId);

        abort_unless((int) $partner->master_distributor_id === $masterDistributorId, 403, 'That retail partner is not in your network.');

        $service = Service::findOrFail($serviceId);
        $limits = $this->limitsFor($service);

        $charge = $this->toMoney($data['customer_charge'] ?? 0);
        $retailerMargin = $this->toMoney($data['retailer_margin'] ?? 0);

        $validator = Validator::make($data, [
            'customer_charge' => ['required', 'numeric', 'min:0'],
            'retailer_margin' => ['required', 'numeric', 'min:0'],
            'effective_from' => ['nullable', 'date'],
        ]);

        $validator->after(function ($validator) use ($charge, $retailerMargin, $limits) {
            if (bccomp($charge, $limits['minimum_customer_charge'], 2) < 0) {
                $validator->errors()->add(
                    'customer_charge',
                    'The assigned customer charge cannot be below the minimum customer charge of '.Money::format($limits['minimum_customer_charge']).'.'
                );
            }

            if (bccomp($retailerMargin, $limits['maximum_master_distributor_payout'], 2) > 0) {
                $validator->errors()->add(
                    'retailer_margin',
                    'The retail partner allocation of '.Money::format($retailerMargin).' exceeds the maximum Master Distributor payout of '.Money::format($limits['maximum_master_distributor_payout']).'.'
                );
            }

            if (bccomp($retailerMargin, '0', 2) < 0) {
                $validator->errors()->add('retailer_margin', 'Margins cannot be negative.');
            }
        });

        if ($validator->fails()) {
            throw new \Illuminate\Validation\ValidationException($validator);
        }

        $margin = DB::transaction(function () use ($masterDistributorId, $partnerId, $serviceId, $charge, $retailerMargin, $data, $changedBy, $limits) {
            $margin = RetailerServiceMargin::updateOrCreate(
                [
                    'master_distributor_id' => $masterDistributorId,
                    'partner_id' => $partnerId,
                    'service_id' => $serviceId,
                ],
                [
                    'customer_charge' => $charge,
                    'retailer_margin' => $retailerMargin,
                    'effective_from' => $data['effective_from'] ?? null,
                    'status' => $data['status'] ?? 'active',
                ]
            );

            $remaining = $this->remainingMargin($limits['maximum_master_distributor_payout'], $retailerMargin, '0.00');

            $this->recordHistory('master_distributor', 'retailer_margin', $masterDistributorId, null, $partnerId, $serviceId, $charge, $retailerMargin, $remaining, $changedBy, [
                'retailer_margin' => $retailerMargin,
                'maximum_master_distributor_payout' => $limits['maximum_master_distributor_payout'],
            ]);

            return $margin;
        });

        return $this->marginView($margin->fresh(), 'retailer');
    }

    /**
     * A live preview of a configuration, without saving it.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function preview(int $serviceId, array $data): array
    {
        $service = Service::findOrFail($serviceId);
        $limits = $this->limitsFor($service);

        $charge = $this->toMoney($data['customer_charge'] ?? 0);
        $first = $this->toMoney($data['distributor_margin'] ?? $data['retailer_margin'] ?? 0);
        $second = $this->toMoney($data['retailer_allocation'] ?? 0);

        $allocated = bcadd($first, $second, 2);
        $remaining = $this->remainingMargin($limits['maximum_master_distributor_payout'], $first, $second);

        $errors = [];

        if (bccomp($charge, $limits['minimum_customer_charge'], 2) < 0) {
            $errors['customer_charge'] = 'The customer charge cannot be below the minimum customer charge of '.Money::format($limits['minimum_customer_charge']).'.';
        }

        if (bccomp($allocated, $limits['maximum_master_distributor_payout'], 2) > 0) {
            $errors['allocations'] = 'The downstream allocations of '.Money::format($allocated).' exceed the maximum Master Distributor payout of '.Money::format($limits['maximum_master_distributor_payout']).'.';
        }

        if (bccomp($remaining, '0', 2) < 0) {
            $errors['remaining_margin'] = 'The remaining margin cannot be negative.';
        }

        return [
            'service_id' => $service->id,
            'service_name' => $service->name,
            'minimum_customer_charge' => $limits['minimum_customer_charge'],
            'maximum_master_distributor_payout' => $limits['maximum_master_distributor_payout'],
            'customer_charge' => $charge,
            'first_allocation' => $first,
            'second_allocation' => $second,
            'total_allocated' => $allocated,
            'remaining_margin' => $remaining,
            'is_valid' => $errors === [],
            'errors' => $errors,
        ];
    }

    /**
     * The remaining Master Distributor margin.
     */
    public function remainingMargin(string $maximum, string $first, string $second): string
    {
        $remaining = bcsub($maximum, bcadd($first, $second, 2), 2);

        return bccomp($remaining, '0', 2) < 0 ? '0.00' : $this->money($remaining);
    }

    /**
     * The pricing view of a saved margin row.
     *
     * @return array<string, mixed>
     */
    public function marginView(\Illuminate\Database\Eloquent\Model $margin, string $kind): array
    {
        $service = $margin->service;
        $limits = $this->limitsFor($service);

        $first = $kind === 'distributor'
            ? $this->money($margin->distributor_margin)
            : $this->money($margin->retailer_margin);

        $second = $kind === 'distributor' ? $this->money($margin->retailer_allocation) : '0.00';

        $payload = [
            'id' => $margin->id,
            'kind' => $kind,
            'service_id' => $service->id,
            'service_name' => $service->name,
            'minimum_customer_charge' => $limits['minimum_customer_charge'],
            'maximum_master_distributor_payout' => $limits['maximum_master_distributor_payout'],
            'customer_charge' => $this->money($margin->customer_charge),
            'first_allocation' => $first,
            'second_allocation' => $second,
            'total_allocated' => bcadd($first, $second, 2),
            'remaining_margin' => $this->remainingMargin($limits['maximum_master_distributor_payout'], $first, $second),
            'effective_from' => $margin->effective_from?->toDateString(),
            'status' => $margin->status,
        ];

        if ($kind === 'distributor') {
            $payload['distributor_id'] = $margin->distributor_id;
            $payload['distributor_margin'] = $first;
            $payload['retailer_allocation'] = $second;
        } else {
            $payload['partner_id'] = $margin->partner_id;
            $payload['retailer_margin'] = $first;
        }

        return $payload;
    }

    /**
     * Write one pricing history row.
     *
     * @param  array<string, mixed>  $payload
     */
    private function recordHistory(
        string $level,
        string $type,
        ?int $masterDistributorId,
        ?int $distributorId,
        ?int $partnerId,
        ?int $serviceId,
        string $charge,
        string $allocation,
        string $remaining,
        ?int $changedBy,
        array $payload
    ): void {
        \App\Models\PricingConfigurationHistory::create([
            'level' => $level,
            'configuration_type' => $type,
            'master_distributor_id' => $masterDistributorId,
            'distributor_id' => $distributorId,
            'partner_id' => $partnerId,
            'service_id' => $serviceId,
            'customer_charge' => $charge,
            'allocation' => $allocation,
            'remaining_margin' => $remaining,
            'payload' => json_encode($payload),
            'changed_by' => $changedBy,
        ]);
    }

    /**
     * A decimal string with two places.
     */
    private function money(mixed $value): string
    {
        return number_format((float) $value, 2, '.', '');
    }

    /**
     * A decimal string, validated to two places.
     */
    private function toMoney(mixed $value): string
    {
        return number_format((float) $value, 2, '.', '');
    }
}
