<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BankStatementTransaction extends Model
{
    use HasFactory;

    protected $table = 'bank_statement_transactions';

    protected $guarded = [];

    protected $casts = [
        'amount' => 'decimal:2',
        'raw_row' => 'array',
        'transaction_date' => 'date',
        'value_date' => 'date',
        'matched_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function import(): BelongsTo
    {
        return $this->belongsTo(BankStatementImport::class, 'bank_statement_import_id');
    }

    public function paymentOrder(): BelongsTo
    {
        return $this->belongsTo(PaymentOrder::class, 'matched_payment_order_id');
    }
}
