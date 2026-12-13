<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaymentQrCode extends Model
{
    use HasFactory;

    protected $table = 'payment_qr_codes';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'is_active' => 'boolean',
        'expires_at' => 'datetime',
        'generated_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function paymentOrder(): BelongsTo
    {
        return $this->belongsTo(PaymentOrder::class);
    }
}
