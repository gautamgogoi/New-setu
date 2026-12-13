<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class StatusTransition extends Model
{
    use HasFactory;

    protected $table = 'status_transitions';

    protected $guarded = [];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function from(): BelongsTo
    {
        return $this->belongsTo(ApplicationStatus::class, 'from_status_id');
    }

    public function to(): BelongsTo
    {
        return $this->belongsTo(ApplicationStatus::class, 'to_status_id');
    }

}
