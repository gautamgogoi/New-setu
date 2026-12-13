<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A published version of the partner agreement.
 *
 * The content is written by the Super Admin and read by every partner, so
 * the terms shown in the partner portal are never hardcoded in the frontend.
 */
class AgreementVersion extends Model
{
    use HasFactory;

    protected $table = 'agreement_versions';

    protected $guarded = [];

    protected $casts = [
        'effective_from' => 'date',
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function acceptances(): HasMany
    {
        return $this->hasMany(PartnerAgreement::class, 'agreement_version_id');
    }
}
