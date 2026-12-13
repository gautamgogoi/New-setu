<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldAgentLead extends Model
{
    protected $table = 'field_agent_leads';

    protected $guarded = [];

    protected $casts = [
        'follow_up_date' => 'date',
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
}
