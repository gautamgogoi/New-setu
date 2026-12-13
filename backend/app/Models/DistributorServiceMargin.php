<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The Master Distributor's allocation to one of its distributors.
 *
 * `distributor_margin` is what the distributor earns and `retailer_allocation`
 * is what the distributor passes on to the retailer below it. Both are taken
 * out of the maximum payout pool for the service.
 */
class DistributorServiceMargin extends Model
{
    protected $guarded = [];

    protected $casts = [
        'customer_charge' => 'decimal:2',
        'distributor_margin' => 'decimal:2',
        'retailer_allocation' => 'decimal:2',
        'effective_from' => 'date',
    ];

    public function masterDistributor(): BelongsTo
    {
        return $this->belongsTo(MasterDistributor::class);
    }

    public function distributor(): BelongsTo
    {
        return $this->belongsTo(Distributor::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
