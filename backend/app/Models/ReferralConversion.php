<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ReferralConversion extends Model
{
    use HasFactory;

    protected $table = 'referral_conversions';

    protected $guarded = [];

    protected $casts = [
        'eligible_amount' => 'decimal:2',
        'commission_amount' => 'decimal:2',
        'verified_at' => 'datetime',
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

    public function link(): BelongsTo
    {
        return $this->belongsTo(PartnerReferralLink::class, 'partner_referral_link_id');
    }

    public function importBatch(): BelongsTo
    {
        return $this->belongsTo(ReferralImportBatch::class, 'referral_import_batch_id');
    }

    public function commissionTransaction(): HasOne
    {
        return $this->hasOne(ReferralCommissionTransaction::class);
    }
}
