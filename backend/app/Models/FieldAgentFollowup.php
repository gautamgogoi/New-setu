<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldAgentFollowup extends Model
{
    protected $table = 'field_agent_followups';

    protected $guarded = [];

    protected $casts = [
        'follow_up_date' => 'date',
        'completed_at' => 'datetime',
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
