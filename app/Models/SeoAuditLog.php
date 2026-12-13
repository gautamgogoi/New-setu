<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * One recorded SEO issue for one page.
 */
class SeoAuditLog extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_resolved' => 'boolean',
        'detected_at' => 'datetime',
        'resolved_at' => 'datetime',
    ];

    /**
     * The checks the audit service can report.
     *
     * @return array<int, string>
     */
    public static function issues(): array
    {
        return [
            'missing_title',
            'duplicate_title',
            'missing_description',
            'duplicate_description',
            'missing_h1',
            'multiple_h1',
            'missing_canonical',
            'missing_image_alt',
            'broken_internal_link',
            'broken_external_link',
            'redirect_chain',
            'not_indexable',
            'thin_content',
            'missing_internal_links',
            'invalid_structured_data',
        ];
    }
}
