<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An admin managed service type.
 *
 * The composer reads the type vocabulary from here so a new type can be
 * added from the admin panel without a code change.
 */
class ServiceType extends Model
{
    use HasFactory;

    protected $table = 'service_types';

    protected $guarded = [];

    protected $casts = [
        'is_active' => 'boolean',
        'is_system' => 'boolean',
        'supports_application_form' => 'boolean',
        'supports_document_requirements' => 'boolean',
        'supports_referral' => 'boolean',
        'supports_lead_form' => 'boolean',
        'supports_pricing' => 'boolean',
        'supports_commission' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function services(): HasMany
    {
        return $this->hasMany(Service::class, 'service_type', 'code');
    }
}
