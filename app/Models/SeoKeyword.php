<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A keyword in the SEO research library.
 */
class SeoKeyword extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * The keyword groups the admin panel offers.
     *
     * @return array<int, string>
     */
    public static function categories(): array
    {
        return ['brand', 'business', 'credit', 'loan', 'tax', 'local', 'long_tail'];
    }

    /**
     * The search intents a keyword can carry.
     *
     * @return array<int, string>
     */
    public static function intents(): array
    {
        return ['informational', 'commercial', 'transactional', 'navigational'];
    }

    public function mappings()
    {
        return $this->hasMany(SeoKeywordMapping::class);
    }
}
