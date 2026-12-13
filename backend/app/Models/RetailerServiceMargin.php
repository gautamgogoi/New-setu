<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The Master Distributor's allocation to one of its direct retail partners.
 *
 * A direct retailer is priced independently of any distributor, so the
 * configuration lives in its own table and never mixes with
 * `distributor_service_margins`.
 */
class RetailerServiceMargin extends Model
{
    protected $guarded = [];

    protected $casts = [
        'customer_charge' => 'decimal:2',
        'retailer_margin' => 'decimal:2',
        'effective_from' => 'date',
    ];

    public function masterDistributor(): BelongsTo
    {
        return $this->belongsTo(MasterDistributor::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
