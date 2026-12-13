<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An official social profile of the business, used for the `sameAs`
 * property in the Organization structured data.
 */
class SeoSocialProfile extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function scopeActive($query)
    {
        return $query->where('is_active', true)->orderBy('sort_order');
    }
}
