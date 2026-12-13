<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PartnerReferralLink extends Model
{
    use HasFactory;

    protected $table = 'partner_referral_links';

    protected $guarded = [];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function setting(): BelongsTo
    {
        return $this->belongsTo(ServiceReferralSetting::class, 'service_referral_setting_id');
    }

    public function partnerReferralCode(): BelongsTo
    {
        return $this->belongsTo(PartnerReferralCode::class, 'partner_referral_code_id');
    }

    public function clicks(): HasMany
    {
        return $this->hasMany(ReferralClick::class);
    }

    public function conversions(): HasMany
    {
        return $this->hasMany(ReferralConversion::class);
    }
}
