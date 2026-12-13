<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class MarketplaceTagAssignment extends Model
{
    use HasFactory;

    protected $table = 'marketplace_tag_assignments';

    protected $guarded = [];

    protected $casts = [
        'is_manual' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function tag(): BelongsTo
    {
        return $this->belongsTo(MarketplaceTag::class, 'marketplace_tag_id');
    }

    public function taggable(): MorphTo
    {
        return $this->morphTo();
    }
}
