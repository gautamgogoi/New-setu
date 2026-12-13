<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class FieldAgent extends Model
{
    use HasFactory;

    protected $table = 'field_agents';

    protected $guarded = [];

    protected $casts = [
        'joining_date' => 'date',
        'incentive_earned' => 'decimal:2',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function partners(): HasMany
    {
        return $this->hasMany(Partner::class);
    }

    public function visits(): HasMany
    {
        return $this->hasMany(FieldAgentVisit::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(CentreRegistration::class);
    }

    public function checkins(): HasMany
    {
        return $this->hasMany(FieldAgentCheckin::class);
    }

    public function followups(): HasMany
    {
        return $this->hasMany(FieldAgentFollowup::class);
    }

    public function leads(): HasMany
    {
        return $this->hasMany(FieldAgentLead::class);
    }

    public function incentives(): HasMany
    {
        return $this->hasMany(FieldAgentIncentive::class);
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(FieldAgentPayout::class);
    }

    public function reportingManager(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'reporting_manager_id');
    }

}
