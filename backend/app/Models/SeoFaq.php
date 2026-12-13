<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A question and answer in the central FAQ library.
 *
 * A FAQ may be linked to a service, a category or a location, which is what
 * lets the FAQPage structured data stay consistent with the visible page.
 */
class SeoFaq extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_published' => 'boolean',
    ];

    public function scopePublished($query)
    {
        return $query->where('is_published', true);
    }

    public function service()
    {
        return $this->belongsTo(Service::class);
    }

    public function category()
    {
        return $this->belongsTo(ServiceCategory::class, 'service_category_id');
    }

    public function location()
    {
        return $this->belongsTo(SeoLocation::class, 'seo_location_id');
    }
}
