<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldAgentIncentive extends Model
{
    protected $table = 'field_agent_incentives';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'approved_at' => 'datetime',
        'transaction_date' => 'datetime',
        'payment_date' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function fieldAgent(): BelongsTo
    {
        return $this->belongsTo(FieldAgent::class);
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(CentreRegistration::class, 'centre_registration_id');
    }

    public function payout(): BelongsTo
    {
        return $this->belongsTo(FieldAgentPayout::class);
    }
}
