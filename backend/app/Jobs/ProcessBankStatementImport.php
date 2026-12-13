<?php

namespace App\Jobs;

use App\Models\BankStatementImport;
use App\Services\PaymentReconciliationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessBankStatementImport implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 30;

    public function __construct(public readonly int $importId) {}

    public function handle(PaymentReconciliationService $reconciliation): void
    {
        $import = BankStatementImport::find($this->importId);

        if (! $import) {
            return;
        }

        try {
            $reconciliation->importStatement($import);
        } catch (Throwable $e) {
            $import->forceFill([
                'status' => 'failed',
                'error_message' => $e->getMessage(),
                'processed_at' => now(),
            ])->save();

            throw $e;
        }
    }
}
