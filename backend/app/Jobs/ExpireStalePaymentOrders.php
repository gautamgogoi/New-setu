<?php

namespace App\Jobs;

use App\Services\UpiPaymentService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ExpireStalePaymentOrders implements ShouldQueue
{
    use Queueable;

    public function handle(UpiPaymentService $upi): void
    {
        $upi->expireStaleOrders();
    }
}
