<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ServiceReferralSetting extends Model
{
    use HasFactory;

    protected $table = 'service_referral_settings';

    protected $guarded = [];

    protected $casts = [
        'expiry_date' => 'date',
        'supports_conversion_api' => 'boolean',
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(ServiceProvider::class, 'service_provider_id');
    }

    public function commissionRules(): HasMany
    {
        return $this->hasMany(ReferralCommissionRule::class);
    }

    public function partnerCodes(): HasMany
    {
        return $this->hasMany(PartnerReferralCode::class);
    }
}
