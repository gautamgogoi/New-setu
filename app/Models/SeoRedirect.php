<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A permanent redirect from an old URL to the current one.
 */
class SeoRedirect extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
        'last_hit_at' => 'datetime',
    ];

    /**
     * Find the redirect that matches a request path.
     */
    public static function resolve(string $path): ?self
    {
        $normalised = '/'.ltrim($path, '/');

        return static::query()
            ->where('is_active', true)
            ->where(function ($query) use ($normalised) {
                $query->where('from_path', $normalised)
                    ->orWhere('from_path', rtrim($normalised, '/'));
            })
            ->first();
    }
}
