<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class CommissionTransaction extends Model
{
    use HasFactory;

    protected $table = 'commission_transactions';

    protected $guarded = [];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'credited_at' => 'datetime',
        'base_amount' => 'decimal:2',
        'rate' => 'decimal:3',
        'amount' => 'decimal:2',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function loanDisbursement(): BelongsTo
    {
        return $this->belongsTo(LoanDisbursement::class);
    }

    public function configuration(): BelongsTo
    {
        return $this->belongsTo(CommissionConfiguration::class, 'commission_configuration_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(CommissionApproval::class);
    }

    public function reversals(): HasMany
    {
        return $this->hasMany(CommissionReversal::class);
    }

}
