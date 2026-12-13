<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A per page structured data setting.
 */
class SeoSchemaSetting extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_enabled' => 'boolean',
        'settings' => 'array',
    ];
}
