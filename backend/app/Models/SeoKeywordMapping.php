<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * The link between a keyword and the page that targets it.
 *
 * The unique index on (keyword, page type, entity) is what keeps two pages
 * from targeting the same keyword.
 */
class SeoKeywordMapping extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_primary' => 'boolean',
    ];

    public function keyword()
    {
        return $this->belongsTo(SeoKeyword::class, 'seo_keyword_id');
    }
}
