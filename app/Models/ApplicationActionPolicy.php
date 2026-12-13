<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * One row of the admin managed partner application action matrix.
 *
 * The backend reads these rows to decide which actions a partner may take on
 * an application, so the frontend never has to be trusted for authorisation.
 */
class ApplicationActionPolicy extends Model
{
    use HasFactory;

    protected $table = 'application_action_policies';

    protected $guarded = [];

    protected $casts = [
        'is_enabled' => 'boolean',
        'requires_confirmation' => 'boolean',
        'sort_order' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
