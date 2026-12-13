<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An onboarding application raised by a Master Distributor.
 *
 * The application is forwarded to the configured approval process. It never
 * creates an active Distributor or Retail Partner on its own — the account
 * is only created when the Super Admin approves it.
 */
class OnboardingApplication extends Model
{
    protected $guarded = [];

    protected $casts = [
        'approved_at' => 'datetime',
    ];

    public function documents(): HasMany
    {
        return $this->hasMany(OnboardingDocument::class);
    }

    public function masterDistributor(): BelongsTo
    {
        return $this->belongsTo(MasterDistributor::class);
    }

    public function distributor(): BelongsTo
    {
        return $this->belongsTo(Distributor::class);
    }

    /**
     * The applicant types the panel supports.
     *
     * @return array<int, string>
     */
    public static function applicantTypes(): array
    {
        return ['distributor', 'retail_partner'];
    }
}
