<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An area the business genuinely serves.
 *
 * The `kind` column keeps a physical office apart from an area served
 * remotely or through the partner network.
 */
class SeoServiceArea extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function profile()
    {
        return $this->belongsTo(SeoBusinessProfile::class, 'seo_business_profile_id');
    }
}
