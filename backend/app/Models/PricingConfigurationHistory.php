<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * The immutable record of a pricing change.
 *
 * Every saved margin configuration writes one row here so a pricing decision
 * can always be explained after the fact.
 */
class PricingConfigurationHistory extends Model
{
    protected $guarded = [];

    protected $casts = [
        'customer_charge' => 'decimal:2',
        'allocation' => 'decimal:2',
        'remaining_margin' => 'decimal:2',
        'payload' => 'array',
    ];
}
