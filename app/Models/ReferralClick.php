<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReferralClick extends Model
{
    use HasFactory;

    protected $table = 'referral_clicks';

    protected $guarded = [];

    protected $casts = [
        'clicked_at' => 'datetime',
        'redirected_at' => 'datetime',
        'converted_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function link(): BelongsTo
    {
        return $this->belongsTo(PartnerReferralLink::class, 'partner_referral_link_id');
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }
}
