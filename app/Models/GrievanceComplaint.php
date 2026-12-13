<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A complaint filed through the grievance redressal centre.
 *
 * The ticket number is the only reference the complainant receives, so it is
 * generated on the server and is unique across the register.
 */
class GrievanceComplaint extends Model
{
    protected $table = 'grievance_complaints';

    protected $guarded = [];

    protected $casts = [
        'resolved_at' => 'datetime',
    ];

    public function scopeOpen($query)
    {
        return $query->whereIn('status', ['OPEN', 'IN_PROGRESS']);
    }
}
