<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A partner's in-progress application that has not been submitted yet.
 *
 * Drafts are strictly private to the partner that owns them and are never
 * visible to another partner or to the back office.
 */
class ApplicationDraft extends Model
{
    use HasFactory;

    protected $table = 'application_drafts';

    protected $guarded = [];

    protected $casts = [
        'payload' => 'array',
        'last_saved_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
