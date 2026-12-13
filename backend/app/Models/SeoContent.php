<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An editorial page that is not a service, a location or a blog article.
 *
 * The legal pages are ordinary rows of this table with the publishing
 * columns filled in: `category` decides the footer group, `locale` the
 * language, `effective_date` the date the policy came into force and
 * `footer_visible` whether the page is offered in the footer at all.
 */
class SeoContent extends Model
{
    protected $table = 'seo_content';

    protected $guarded = [];

    protected $casts = [
        'published_at' => 'datetime',
        'updated_display_at' => 'datetime',
        'effective_date' => 'date',
        'footer_visible' => 'boolean',
    ];

    public function scopePublished($query)
    {
        return $query->where('status', 'published')
            ->where(fn ($q) => $q->whereNull('published_at')->orWhere('published_at', '<=', now()));
    }

    /**
     * The published pages that are offered in the footer.
     */
    public function scopeInFooter($query)
    {
        return $query->where('footer_visible', true);
    }

    /**
     * The pages of one language.
     */
    public function scopeLocale($query, ?string $locale)
    {
        if (! $locale) {
            return $query;
        }

        return $query->where('locale', $locale);
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
