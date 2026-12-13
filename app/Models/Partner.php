<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Partner extends Model
{
    use HasFactory;

    protected $table = 'partners';

    protected $guarded = [];

    protected $casts = [
        'approved_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function centre(): HasOne
    {
        return $this->hasOne(Centre::class);
    }

    public function centres(): HasMany
    {
        return $this->hasMany(Centre::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(PartnerDocument::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function fieldAgent(): BelongsTo
    {
        return $this->belongsTo(FieldAgent::class);
    }

    public function distributor(): BelongsTo
    {
        return $this->belongsTo(Distributor::class);
    }

    public function masterDistributor(): BelongsTo
    {
        return $this->belongsTo(MasterDistributor::class);
    }

    public function wallets(): HasMany
    {
        return $this->hasMany(Wallet::class, 'owner_id')->where('owner_type', 'partner');
    }

    public function agreements(): HasMany
    {
        return $this->hasMany(PartnerAgreement::class);
    }

    public function assignedRm(): BelongsTo
    {
        return $this->belongsTo(RelationshipManager::class, 'assigned_rm_id');
    }

    public function drafts(): HasMany
    {
        return $this->hasMany(ApplicationDraft::class);
    }

}
