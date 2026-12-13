<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BlogBanner extends Model
{
    use HasFactory;

    protected $table = 'blog_banners';

    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'sort_order' => 'integer',
        'impressions' => 'integer',
        'clicks' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function serviceCategory(): BelongsTo
    {
        return $this->belongsTo(ServiceCategory::class, 'service_category_id');
    }

    /**
     * Placements the public site understands.
     */
    public const PLACEMENTS = [
        'index_hero',
        'index_inline',
        'post_top',
        'post_bottom',
        'category_ads',
    ];

    public const THEMES = ['brand', 'navy', 'orange', 'blue', 'light'];
}
