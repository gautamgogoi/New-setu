<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CentreRegistrationRefund extends Model
{
    protected $table = 'centre_registration_refunds';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'requested_at' => 'datetime',
        'processed_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function registration(): BelongsTo
    {
        return $this->belongsTo(CentreRegistration::class, 'centre_registration_id');
    }
}
