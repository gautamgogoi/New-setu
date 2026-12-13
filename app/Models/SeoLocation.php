<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An admin managed location page.
 *
 * `kind` separates a genuine office from a service area, so a page can never
 * present a partner-served area as a company branch.
 */
class SeoLocation extends Model
{
    protected $guarded = [];

    protected $casts = [
        'services' => 'array',
        'is_physical_office' => 'boolean',
        'published_at' => 'datetime',
    ];

    /**
     * The kinds of location page.
     *
     * @return array<int, string>
     */
    public static function kinds(): array
    {
        return ['state', 'district', 'city', 'town', 'service_area'];
    }

    /**
     * How the service reaches the customer in this location.
     *
     * @return array<int, string>
     */
    public static function serviceModes(): array
    {
        return ['in_person', 'remote', 'partner_network'];
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    public function parent()
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children()
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function faqs()
    {
        return $this->hasMany(SeoFaq::class);
    }

    /**
     * The public path of the location page.
     */
    public function publicPath(): string
    {
        if ($this->path) {
            return $this->path;
        }

        $segments = array_filter([$this->state, $this->name]);

        return '/locations/'.implode('/', array_map(fn ($s) => \Illuminate\Support\Str::slug($s), $segments));
    }
}
