<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CentreRegistration extends Model
{
    protected $table = 'centre_registrations';

    protected $guarded = [];

    protected $casts = [
        'owner_dob' => 'date',
        'services_offered' => 'array',
        'latitude' => 'decimal:7',
        'longitude' => 'decimal:7',
        'application_fee' => 'decimal:2',
        'location_captured_at' => 'datetime',
        'payment_verified_at' => 'datetime',
        'wallet_credited_at' => 'datetime',
        'additional_info_requested_at' => 'datetime',
        'submitted_at' => 'datetime',
        'approved_at' => 'datetime',
        'rejected_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public const STATUS_DRAFT = 'DRAFT';

    public const STATUS_PAYMENT_PENDING = 'PAYMENT_PENDING';

    public const STATUS_PAYMENT_SUCCESS = 'PAYMENT_SUCCESS';

    public const STATUS_UNDER_REVIEW = 'UNDER_REVIEW';

    public const STATUS_APPROVED = 'APPROVED';

    public const STATUS_REJECTED = 'REJECTED';

    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_PAYMENT_PENDING,
        self::STATUS_PAYMENT_SUCCESS,
        self::STATUS_UNDER_REVIEW,
        self::STATUS_APPROVED,
        self::STATUS_REJECTED,
    ];

    public const PAYMENT_PENDING = 'PENDING';

    public const PAYMENT_SUCCESS = 'SUCCESS';

    public const PAYMENT_FAILED = 'FAILED';

    public const PAYMENT_REFUND_PENDING = 'REFUND_PENDING';

    public const PAYMENT_REFUNDED = 'REFUNDED';

    public const CREDIT_NOT_ELIGIBLE = 'NOT_ELIGIBLE';

    public const CREDIT_PENDING = 'PENDING';

    public const CREDIT_CREDITED = 'CREDITED';

    public const CREDIT_FAILED = 'FAILED';

    public function fieldAgent(): BelongsTo
    {
        return $this->belongsTo(FieldAgent::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(CentreCategory::class, 'centre_category_id');
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CentreRegistrationDocument::class);
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'centre_registration_services');
    }

    public function paymentOrder(): BelongsTo
    {
        return $this->belongsTo(PaymentOrder::class);
    }

    public function paymentTransaction(): BelongsTo
    {
        return $this->belongsTo(PaymentTransaction::class);
    }

    public function walletTransaction(): BelongsTo
    {
        return $this->belongsTo(WalletTransaction::class);
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(CentreRegistrationRefund::class);
    }

    public function leads(): HasMany
    {
        return $this->hasMany(FieldAgentLead::class);
    }

    public function followups(): HasMany
    {
        return $this->hasMany(FieldAgentFollowup::class);
    }

    public function incentives(): HasMany
    {
        return $this->hasMany(FieldAgentIncentive::class);
    }

    public function isPaid(): bool
    {
        return $this->payment_status === self::PAYMENT_SUCCESS;
    }

    public function isApproved(): bool
    {
        return $this->status === self::STATUS_APPROVED;
    }
}
