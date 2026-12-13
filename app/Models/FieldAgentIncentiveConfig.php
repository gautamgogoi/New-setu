<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldAgentIncentiveConfig extends Model
{
    protected $table = 'field_agent_incentive_configs';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function incentives(): BelongsTo
    {
        return $this->hasMany(FieldAgentIncentive::class);
    }
}
