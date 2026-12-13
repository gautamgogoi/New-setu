<?php

namespace App\Services;

use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Models\AuditLog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class WalletService
{
    /**
     * Resolve (or create) a wallet for an owner.
     */
    public function wallet(string $ownerType, int $ownerId, string $walletType = 'main'): Wallet
    {
        return Wallet::firstOrCreate(
            [
                'owner_type' => $ownerType,
                'owner_id' => $ownerId,
                'wallet_type' => $walletType,
            ],
            ['balance' => 0, 'status' => 'active'],
        );
    }

    /**
     * Credit a wallet. Idempotent when a reference key is supplied.
     */
    public function credit(
        Wallet $wallet,
        string $amount,
        string $type,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $description = null,
        ?int $userId = null,
        ?string $idempotencyKey = null,
    ): WalletTransaction {
        return DB::transaction(function () use ($wallet, $amount, $type, $referenceType, $referenceId, $description, $userId, $idempotencyKey) {
            if ($idempotencyKey) {
                $existing = WalletTransaction::where('transaction_no', $idempotencyKey)->first();

                if ($existing) {
                    return $existing;
                }
            }

            $locked = Wallet::where('id', $wallet->id)->lockForUpdate()->firstOrFail();

            $locked->increment('balance', $amount);
            $locked->increment('total_recharged', $amount);
            $locked->save();

            $transaction = WalletTransaction::create([
                'wallet_id' => $locked->id,
                'transaction_no' => $idempotencyKey ?: $this->transactionNo('CR'),
                'direction' => 'credit',
                'type' => $type,
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'description' => $description,
                'status' => 'completed',
                'created_by' => $userId,
            ]);

            $this->audit($userId, 'wallet.credit', $transaction, [
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'type' => $type,
            ]);

            return $transaction;
        });
    }

    /**
     * Debit a wallet. Throws when the balance is insufficient.
     */
    public function debit(
        Wallet $wallet,
        string $amount,
        string $type,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $description = null,
        ?int $userId = null,
        ?string $idempotencyKey = null,
    ): WalletTransaction {
        return DB::transaction(function () use ($wallet, $amount, $type, $referenceType, $referenceId, $description, $userId, $idempotencyKey) {
            if ($idempotencyKey) {
                $existing = WalletTransaction::where('transaction_no', $idempotencyKey)->first();

                if ($existing) {
                    return $existing;
                }
            }

            $locked = Wallet::where('id', $wallet->id)->lockForUpdate()->firstOrFail();

            if (bccomp((string) $locked->balance, (string) $amount, 2) < 0) {
                throw new RuntimeException('Insufficient wallet balance. Please add money to your Main Wallet.');
            }

            $locked->decrement('balance', $amount);
            $locked->increment('total_deducted', $amount);
            $locked->save();

            $transaction = WalletTransaction::create([
                'wallet_id' => $locked->id,
                'transaction_no' => $idempotencyKey ?: $this->transactionNo('DB'),
                'direction' => 'debit',
                'type' => $type,
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'description' => $description,
                'status' => 'completed',
                'created_by' => $userId,
            ]);

            $this->audit($userId, 'wallet.debit', $transaction, [
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'type' => $type,
            ]);

            return $transaction;
        });
    }

    /**
     * Reverse a completed debit by writing a new compensating credit entry.
     * The original ledger row is never modified or deleted.
     */
    public function refund(WalletTransaction $original, string $amount, string $reason, ?int $userId = null): WalletTransaction
    {
        if ($original->direction !== 'debit') {
            throw new RuntimeException('Only debited transactions can be refunded.');
        }

        $already = WalletTransaction::where('type', 'refund')
            ->where('reference_type', 'wallet_transaction')
            ->where('reference_id', $original->id)
            ->exists();

        if ($already) {
            throw new RuntimeException('This transaction has already been refunded.');
        }

        return DB::transaction(function () use ($original, $amount, $reason, $userId) {
            $locked = Wallet::where('id', $original->wallet_id)->lockForUpdate()->firstOrFail();

            $locked->increment('balance', $amount);
            $locked->save();

            $transaction = WalletTransaction::create([
                'wallet_id' => $locked->id,
                'transaction_no' => $this->transactionNo('RF'),
                'direction' => 'credit',
                'type' => 'refund',
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'reference_type' => 'wallet_transaction',
                'reference_id' => $original->id,
                'description' => $reason,
                'status' => 'completed',
                'created_by' => $userId,
            ]);

            $this->audit($userId, 'wallet.refund', $transaction, [
                'amount' => $amount,
                'original_transaction' => $original->transaction_no,
            ]);

            return $transaction;
        });
    }

    /**
     * Reverse a completed credit by writing a new compensating debit entry.
     * The original ledger row is never modified or deleted.
     */
    public function reverseCredit(WalletTransaction $original, string $amount, string $reason, ?int $userId = null, ?string $idempotencyKey = null): WalletTransaction
    {
        return DB::transaction(function () use ($original, $amount, $reason, $userId, $idempotencyKey) {
            if ($idempotencyKey) {
                $existing = WalletTransaction::where('transaction_no', $idempotencyKey)->first();

                if ($existing) {
                    return $existing;
                }
            }

            $locked = Wallet::where('id', $original->wallet_id)->lockForUpdate()->firstOrFail();

            $locked->decrement('balance', $amount);
            $locked->increment('total_deducted', $amount);
            $locked->save();

            $transaction = WalletTransaction::create([
                'wallet_id' => $locked->id,
                'transaction_no' => $idempotencyKey ?: $this->transactionNo('RV'),
                'direction' => 'debit',
                'type' => 'refund',
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'reference_type' => $original->reference_type,
                'reference_id' => $original->reference_id,
                'description' => $reason,
                'status' => 'completed',
                'created_by' => $userId,
            ]);

            $this->audit($userId, 'wallet.reverse_credit', $transaction, [
                'amount' => $amount,
                'balance_after' => $locked->balance,
                'original_transaction' => $original->transaction_no,
            ]);

            return $transaction;
        });
    }

    public function transactionNo(string $prefix): string
    {
        return sprintf('SS-WTX-%d-%s', now()->year, Str::upper(Str::random(10)));
    }

    private function audit(?int $userId, string $action, WalletTransaction $transaction, array $values): void
    {
        AuditLog::create([
            'user_id' => $userId,
            'action' => $action,
            'subject_type' => 'wallet_transaction',
            'subject_id' => $transaction->id,
            'description' => $action.' '.$transaction->transaction_no,
            'new_values' => $values,
        ]);
    }
}
