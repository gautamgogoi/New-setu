<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A global SEO setting, grouped for the admin panel.
 */
class SeoSetting extends Model
{
    protected $guarded = [];

    /**
     * The setting groups the admin panel renders.
     *
     * @return array<int, string>
     */
    public static function groups(): array
    {
        return ['global', 'business', 'local', 'analytics', 'social', 'llm'];
    }
}
