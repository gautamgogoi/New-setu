<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CentreRegistrationDocument extends Model
{
    protected $table = 'centre_registration_documents';

    protected $guarded = [];

    protected $casts = [
        'size_bytes' => 'integer',
        'verified_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function registration(): BelongsTo
    {
        return $this->belongsTo(CentreRegistration::class, 'centre_registration_id');
    }
}
