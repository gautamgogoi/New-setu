<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnerReferralCode extends Model
{
    use HasFactory;

    protected $table = 'partner_referral_codes';

    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function setting(): BelongsTo
    {
        return $this->belongsTo(ServiceReferralSetting::class, 'service_referral_setting_id');
    }
}
