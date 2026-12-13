<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Per service (and optionally per product) marketplace visibility.
 *
 * Every context is admin controlled: a service only appears in a
 * marketplace section when a rule says so.
 */
class ServiceVisibilityRule extends Model
{
    use HasFactory;

    protected $table = 'service_visibility_rules';

    protected $guarded = [];

    protected $casts = [
        'is_visible' => 'boolean',
        'publish_on' => 'date',
        'expire_on' => 'date',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
