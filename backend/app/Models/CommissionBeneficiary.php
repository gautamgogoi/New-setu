<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommissionBeneficiary extends Model
{
    use HasFactory;

    protected $table = 'commission_beneficiaries';

    protected $guarded = [];

    protected $casts = [
        'share_percent' => 'decimal:3',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function configuration(): BelongsTo
    {
        return $this->belongsTo(CommissionConfiguration::class, 'commission_configuration_id');
    }
}
