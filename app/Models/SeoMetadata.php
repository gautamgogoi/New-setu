<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * The SEO metadata of one public page.
 *
 * The row is addressed by `page_type` plus `entity_id`, so a service, a
 * category, a location, a blog article and a static page all share the same
 * metadata shape and the same admin editor.
 */
class SeoMetadata extends Model
{
    protected $guarded = [];

    protected $casts = [
        'secondary_keywords' => 'array',
        'is_follow' => 'boolean',
        'published_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * The page types that can carry metadata.
     *
     * @return array<int, string>
     */
    public static function pageTypes(): array
    {
        return ['page', 'service', 'category', 'location', 'blog'];
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    public function scopeIndexable($query)
    {
        return $query->where('robots', 'index');
    }

    /**
     * The keywords as a plain list.
     *
     * @return array<int, string>
     */
    public function keywordList(): array
    {
        if (is_array($this->secondary_keywords)) {
            return array_values(array_filter(array_map('trim', $this->secondary_keywords)));
        }

        if (! is_string($this->secondary_keywords) || trim($this->secondary_keywords) === '') {
            return [];
        }

        $decoded = json_decode($this->secondary_keywords, true);

        if (is_array($decoded)) {
            return array_values(array_filter(array_map('trim', $decoded)));
        }

        return array_values(array_filter(array_map('trim', explode(',', (string) $this->secondary_keywords))));
    }
}
