<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * The verified business information that feeds the Organization and
 * LocalBusiness structured data, the footer and the contact page.
 *
 * Only information the business has actually confirmed belongs here. A
 * registered address is never presented as a walk-in office: the office
 * address column exists precisely so the two can differ.
 */
class SeoBusinessProfile extends Model
{
    protected $guarded = [];

    protected $casts = [
        'opening_hours' => 'array',
        'is_primary' => 'boolean',
    ];

    public function serviceAreas()
    {
        return $this->hasMany(SeoServiceArea::class);
    }

    /**
     * The profile used for the site wide Organization schema.
     */
    public static function primary(): ?self
    {
        return static::query()->where('is_primary', true)->first() ?? static::query()->first();
    }
}
