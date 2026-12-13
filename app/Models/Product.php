<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Product extends Model
{
    use HasFactory;

    protected $table = 'products';

    protected $guarded = [];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'published_at' => 'datetime',
        'is_active' => 'boolean',
        'is_published' => 'boolean',
        'show_customer_charge' => 'boolean',
        'show_partner_charge' => 'boolean',
        'show_partner_commission' => 'boolean',
        'show_commission_percentage' => 'boolean',
        'show_commission_basis' => 'boolean',
        'show_provider_name' => 'boolean',
        'show_referral_code' => 'boolean',
        'show_promotional_price' => 'boolean',
        'show_service_type' => 'boolean',
        'show_tags' => 'boolean',
        'commission_requires_verification' => 'boolean',
    ];

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function tagAssignments(): HasMany
    {
        return $this->hasMany(MarketplaceTagAssignment::class, 'taggable_id')
            ->where('taggable_type', 'product');
    }

}
