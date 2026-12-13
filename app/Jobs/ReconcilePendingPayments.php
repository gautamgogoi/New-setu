<?php

namespace App\Jobs;

use App\Services\PaymentReconciliationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ReconcilePendingPayments implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(public readonly ?int $limit = null) {}

    public function handle(PaymentReconciliationService $reconciliation): void
    {
        $reconciliation->reconcile($this->limit);
    }
}
