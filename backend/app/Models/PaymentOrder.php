<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PaymentOrder extends Model
{
    use HasFactory;

    protected $table = 'payment_orders';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'expires_at' => 'datetime',
        'paid_at' => 'datetime',
        'verified_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function wallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(PaymentTransaction::class);
    }

    public function qrCode(): HasOne
    {
        return $this->hasOne(PaymentQrCode::class);
    }

    public function reference(): HasOne
    {
        return $this->hasOne(PaymentReference::class);
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(Partner::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function reconciliationLogs(): HasMany
    {
        return $this->hasMany(PaymentReconciliationLog::class);
    }

    /**
     * Order states used by the UPI QR collection flow.
     */
    public const STATUS_CREATED = 'created';

    public const STATUS_PENDING = 'pending';

    public const STATUS_VERIFYING = 'verifying';

    public const STATUS_PAID = 'paid';

    public const STATUS_FAILED = 'failed';

    public const STATUS_EXPIRED = 'expired';

    public const STATUS_UNMATCHED = 'unmatched';

    public const STATUS_DUPLICATE = 'duplicate';

    public const STATUS_REFUNDED = 'refunded';

    public const STATUSES = [
        self::STATUS_CREATED,
        self::STATUS_PENDING,
        self::STATUS_VERIFYING,
        self::STATUS_PAID,
        self::STATUS_FAILED,
        self::STATUS_EXPIRED,
        self::STATUS_UNMATCHED,
        self::STATUS_DUPLICATE,
        self::STATUS_REFUNDED,
    ];
}
