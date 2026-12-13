<?php

namespace App\Services;

use App\Models\CentreRegistration;
use App\Models\Notification;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Credits the mandatory Rs 2,000 centre registration fee to the approved
 * Retail Partner's Main Wallet.
 *
 * Hard financial rules enforced here:
 *  - The fee is credited only after the payment has been independently
 *    verified by the gateway.
 *  - The beneficiary is always the partner Main Wallet (owner_type
 *    "partner", wallet_type "main"). The field agent, the distributor and
 *    the master distributor never receive any part of this money.
 *  - The credit is idempotent. The wallet transaction number is the
 *    idempotency key, so a retry can never double credit.
 *  - The credit runs inside a database transaction and the wallet row is
 *    locked, so concurrent retries cannot race.
 */
class PartnerWalletCreditService
{
    /**
     * The wallet transaction type recorded for the onboarding credit.
     */
    public const TRANSACTION_TYPE = 'PARTNER_ONBOARDING_WALLET_CREDIT';

    public function __construct(protected WalletService $walletService) {}

    /**
     * The idempotency key for a registration. Because it is derived from the
     * registration id, the very same key is produced on every retry.
     */
    public function idempotencyKey(CentreRegistration $registration): string
    {
        return 'SS-POW-'.$registration->registration_id;
    }

    /**
     * Credit the application fee to the partner's Main Wallet.
     *
     * @throws \RuntimeException when the payment has not been verified.
     */
    public function creditApplicationFee(CentreRegistration $registration, ?int $actorUserId = null): WalletTransaction
    {
        if ($registration->payment_status !== CentreRegistration::PAYMENT_SUCCESS) {
            throw new \RuntimeException('The application fee has not been verified. No wallet credit can be made.');
        }

        if (! $registration->partner_id) {
            throw new \RuntimeException('The partner account has not been created yet.');
        }

        $amount = Money::normalise($registration->application_fee ?: CentreOnboardingService::APPLICATION_FEE);

        $key = $this->idempotencyKey($registration);

        return DB::transaction(function () use ($registration, $amount, $key, $actorUserId) {
            // Re-read inside the transaction so a concurrent retry sees the
            // committed state.
            $locked = CentreRegistration::where('id', $registration->id)->lockForUpdate()->firstOrFail();

            // Already credited - return the original ledger row.
            $existing = WalletTransaction::where('transaction_no', $key)->first();

            if ($existing) {
                $locked->forceFill([
                    'wallet_credit_status' => CentreRegistration::CREDIT_CREDITED,
                    'wallet_transaction_id' => $existing->id,
                    'wallet_credited_at' => $locked->wallet_credited_at ?? now(),
                    'wallet_credit_error' => null,
                ])->save();

                return $existing;
            }

            $wallet = Wallet::where('owner_type', 'partner')
                ->where('owner_id', $locked->partner_id)
                ->where('wallet_type', 'main')
                ->lockForUpdate()
                ->first();

            if (! $wallet) {
                $wallet = $this->walletService->wallet('partner', $locked->partner_id, 'main');
                $wallet = Wallet::where('id', $wallet->id)->lockForUpdate()->firstOrFail();
            }

            if ($wallet->status !== 'active') {
                $wallet->forceFill(['status' => 'active'])->save();
            }

            $transaction = $this->walletService->credit(
                $wallet,
                $amount,
                self::TRANSACTION_TYPE,
                'centre_registration',
                $locked->id,
                '100% Application Payment Credited to Partner Wallet',
                $actorUserId,
                $key,
            );

            $locked->forceFill([
                'wallet_credit_status' => CentreRegistration::CREDIT_CREDITED,
                'wallet_transaction_id' => $transaction->id,
                'wallet_credited_at' => now(),
                'wallet_credit_error' => null,
            ])->save();

            $this->notifyPartner($locked, $transaction, $amount, $actorUserId);

            return $transaction;
        });
    }

    /**
     * Notify the partner that the application fee has been credited.
     */
    protected function notifyPartner(CentreRegistration $registration, WalletTransaction $transaction, string $amount, ?int $actorUserId): void
    {
        $partner = $registration->partner;

        if (! $partner || ! $partner->user_id) {
            return;
        }

        Notification::create([
            'template_key' => 'partner.wallet.onboarding_credit',
            'channel' => 'in_app',
            'user_id' => $partner->user_id,
            'notifiable_type' => CentreRegistration::class,
            'notifiable_id' => $registration->id,
            'subject' => 'Partner registration approved - wallet credited',
            'body' => 'Congratulations! Your SetuServe Partner Registration has been approved. Your ₹2,000 application payment has been fully credited to your Main Wallet. You can now use this balance for eligible SetuServe service charges.',
            'data' => [
                'centre_registration_id' => $registration->registration_id,
                'partner_code' => $partner->partner_code,
                'amount' => $amount,
                'wallet_transaction_no' => $transaction->transaction_no,
                'balance_after' => $transaction->balance_after,
                'read_at' => null,
            ],
            'status' => 'sent',
            'sent_at' => now(),
        ]);
    }

    /**
     * Reverse the onboarding credit (used when an approval is undone). The
     * original ledger row is never modified - a compensating debit is
     * written instead.
     */
    public function reverseCredit(CentreRegistration $registration, string $reason, ?int $actorUserId = null): ?WalletTransaction
    {
        $key = $this->idempotencyKey($registration);

        $original = WalletTransaction::where('transaction_no', $key)->first();

        if (! $original) {
            return null;
        }

        $transaction = $this->walletService->reverseCredit(
            $original,
            Money::normalise($original->amount),
            $reason,
            $actorUserId,
            'SS-POW-REV-'.$registration->registration_id,
        );

        $registration->forceFill([
            'wallet_credit_status' => CentreRegistration::CREDIT_FAILED,
            'wallet_credit_error' => Str::limit($reason, 500),
        ])->save();

        return $transaction;
    }
}
