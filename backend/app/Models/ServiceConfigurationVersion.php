<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An immutable snapshot of a service configuration.
 *
 * A new row is written every time an Admin saves or publishes a service.
 * The snapshot keeps the pricing, commission and visibility exactly as they
 * were, so a historical application never changes when the catalogue
 * configuration is later edited.
 */
class ServiceConfigurationVersion extends Model
{
    use HasFactory;

    protected $table = 'service_configuration_versions';

    protected $guarded = [];

    protected $casts = [
        'snapshot' => 'array',
        'is_published' => 'boolean',
        'published_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
