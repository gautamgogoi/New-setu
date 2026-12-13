<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MarketplaceTag extends Model
{
    use HasFactory;

    protected $table = 'marketplace_tags';

    protected $guarded = [];

    protected $casts = [
        'start_date' => 'date',
        'expiry_date' => 'date',
        'is_active' => 'boolean',
        'show_on_cards' => 'boolean',
        'show_on_details' => 'boolean',
        'show_on_dashboard' => 'boolean',
        'show_in_search' => 'boolean',
        'show_on_mobile' => 'boolean',
        'show_in_featured' => 'boolean',
        'manual_override' => 'boolean',
        'manual_enabled' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function assignments(): HasMany
    {
        return $this->hasMany(MarketplaceTagAssignment::class);
    }

    /**
     * A tag is only eligible to render when it is active and the current date
     * sits inside its optional start / expiry window.
     */
    public function isEffectiveOn(?\DateTimeInterface $on = null): bool
    {
        if (! $this->is_active) {
            return false;
        }

        $date = $on ? \DateTimeImmutable::createFromInterface($on) : now();

        if ($this->start_date && $date->lt($this->start_date->startOfDay())) {
            return false;
        }

        if ($this->expiry_date && $date->gt($this->expiry_date->endOfDay())) {
            return false;
        }

        return true;
    }
}
