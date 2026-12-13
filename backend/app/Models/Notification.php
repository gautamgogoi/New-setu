<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    use HasFactory;

    protected $table = 'notifications';

    protected $guarded = [];

    protected $casts = [
        'data' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * The read state lives inside the JSON payload so that a single
     * notification row can also carry its delivery metadata. Exposing it as a
     * real attribute keeps the API payload flat and predictable.
     */
    protected $appends = ['read_at'];

    public function getReadAtAttribute(): ?string
    {
        $data = $this->data;

        if (! is_array($data) || empty($data['read_at'])) {
            return null;
        }

        return (string) $data['read_at'];
    }
}
