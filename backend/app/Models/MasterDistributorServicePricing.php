<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The customer charge a Master Distributor quotes for a service.
 */
class MasterDistributorServicePricing extends Model
{
    protected $guarded = [];

    protected $casts = [
        'customer_charge' => 'decimal:2',
        'effective_from' => 'date',
    ];

    public function masterDistributor(): BelongsTo
    {
        return $this->belongsTo(MasterDistributor::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
