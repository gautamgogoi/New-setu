<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The Super Admin's financial limits for one service.
 *
 * The Master Distributor works strictly inside these numbers:
 *  - `minimum_customer_charge` is the lowest customer charge that may be
 *    quoted for the service.
 *  - `maximum_master_distributor_payout` is the largest payout that may be
 *    allocated to the Master Distributor's network for one eligible
 *    transaction. It is the pool the downstream allocations are taken from,
 *    not an amount on top of them.
 */
class ServicePayoutLimit extends Model
{
    protected $guarded = [];

    protected $casts = [
        'minimum_customer_charge' => 'decimal:2',
        'maximum_master_distributor_payout' => 'decimal:2',
        'service_cost' => 'decimal:2',
        'maximum_downstream_allocation' => 'decimal:3',
        'effective_from' => 'date',
    ];

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
