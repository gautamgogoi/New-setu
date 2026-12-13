<?php

namespace App\Services;

use App\Models\Application;
use App\Models\CommissionConfiguration;
use App\Models\CommissionTransaction;
use App\Models\LoanDisbursement;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;

/**
 * Commission engine.
 *
 * Loan commissions are calculated only from VERIFIED actual disbursements.
 * Other service commissions are calculated only from paid service charges on
 * COMPLETED applications. Every monetary value is handled as a decimal string
 * and rounded down to two decimal places; no floating point arithmetic is used.
 */
class CommissionService
{
    public function __construct(private readonly WalletService $walletService) {}

    /**
     * Calculate commission for a verified loan disbursement.
     *
     * amount = verified actual disbursed amount x rate / 100
     */
    public function calculateForDisbursement(LoanDisbursement $disbursement): array
    {
        if ($disbursement->verification_status !== 'verified') {
            return [];
        }

        $application = Application::with(['service', 'product'])->find($disbursement->application_id);

        if (! $application) {
            return [];
        }

        $config = $this->resolveConfigurationFor($application);

        if (! $config || $config->basis !== 'loan_disbursement') {
            return [];
        }

        $base = (string) $disbursement->actual_disbursed_amount;

        if (bccomp($base, '0', 2) <= 0) {
            return [];
        }

        $gross = $this->percentage($base, (string) $config->rate);

        if ($config->cap_amount !== null && bccomp($gross, (string) $config->cap_amount, 2) > 0) {
            $gross = (string) $config->cap_amount;
        }

        $amount = $this->floor($gross);

        if (bccomp($amount, '0', 2) <= 0) {
            return [];
        }

        $beneficiaries = $this->resolveBeneficiaries($config, $application);

        $rows = [];

        foreach ($beneficiaries as $beneficiary) {
            $beneficiaryId = $this->beneficiaryId($beneficiary->beneficiary_type, $application);

            if ($beneficiaryId <= 0) {
                // The partner has no distributor/agent in its network, so that
                // share cannot be attributed to a beneficiary.
                continue;
            }

            $share = $this->floor($this->percentage($amount, (string) $beneficiary->share_percent));

            if (bccomp($share, '0', 2) <= 0) {
                continue;
            }

            $rows[] = [
                'beneficiary_type' => $beneficiary->beneficiary_type,
                'beneficiary_id' => $beneficiaryId,
                'share_percent' => $beneficiary->share_percent,
                'amount' => $share,
            ];
        }

        return $rows;
    }

    /**
     * Create commission transaction rows for a disbursement.
     * Duplicate commissions for the same disbursement + beneficiary are prevented.
     */
    public function createForDisbursement(LoanDisbursement $disbursement): array
    {
        $rows = $this->calculateForDisbursement($disbursement);

        $created = [];

        $config = $this->resolveConfiguration($disbursement->application_id);

        DB::transaction(function () use ($rows, $disbursement, $config, &$created) {
            foreach ($rows as $row) {
                $existing = CommissionTransaction::where('loan_disbursement_id', $disbursement->id)
                    ->where('beneficiary_type', $row['beneficiary_type'])
                    ->where('beneficiary_id', $row['beneficiary_id'])
                    ->first();

                if ($existing) {
                    continue;
                }

                $created[] = CommissionTransaction::create([
                    'commission_no' => $this->commissionNo(),
                    'application_id' => $disbursement->application_id,
                    'commission_configuration_id' => $config?->id,
                    'loan_disbursement_id' => $disbursement->id,
                    'beneficiary_type' => $row['beneficiary_type'],
                    'beneficiary_id' => $row['beneficiary_id'],
                    'base_amount' => $disbursement->actual_disbursed_amount,
                    'rate' => $config?->rate ?? 0,
                    'amount' => $row['amount'],
                    'basis' => 'loan_disbursement',
                    'status' => 'PENDING',
                ]);
            }
        });

        return $created;
    }

    /**
     * Calculate commission for a completed, paid non-loan application.
     *
     * amount = eligible paid service charge x rate / 100
     */
    public function calculateForApplication(Application $application): array
    {
        if ($application->status !== 'COMPLETED') {
            return [];
        }

        $paid = WalletTransaction::where('reference_type', 'application')
            ->where('reference_id', $application->id)
            ->where('direction', 'debit')
            ->where('type', 'service_charge')
            ->where('status', 'completed')
            ->sum('amount');

        if (bccomp((string) $paid, '0', 2) <= 0) {
            return [];
        }

        $config = $this->resolveConfigurationFor($application);

        if (! $config || $config->basis === 'loan_disbursement') {
            return [];
        }

        $gross = $config->basis === 'fixed'
            ? (string) $config->amount
            : $this->percentage((string) $paid, (string) $config->rate);

        if ($config->cap_amount !== null && bccomp($gross, (string) $config->cap_amount, 2) > 0) {
            $gross = (string) $config->cap_amount;
        }

        $amount = $this->floor($gross);

        if (bccomp($amount, '0', 2) <= 0) {
            return [];
        }

        $rows = [];

        foreach ($this->resolveBeneficiaries($config, $application) as $beneficiary) {
            $share = $this->floor($this->percentage($amount, (string) $beneficiary->share_percent));

            if (bccomp($share, '0', 2) <= 0) {
                continue;
            }

            $rows[] = [
                'beneficiary_type' => $beneficiary->beneficiary_type,
                'beneficiary_id' => $this->beneficiaryId($beneficiary->beneficiary_type, $application),
                'share_percent' => $beneficiary->share_percent,
                'amount' => $share,
            ];
        }

        return $rows;
    }

    public function createForApplication(Application $application): array
    {
        $rows = $this->calculateForApplication($application);
        $created = [];

        DB::transaction(function () use ($rows, $application, &$created) {
            foreach ($rows as $row) {
                $existing = CommissionTransaction::where('application_id', $application->id)
                    ->where('beneficiary_type', $row['beneficiary_type'])
                    ->where('beneficiary_id', $row['beneficiary_id'])
                    ->whereNull('loan_disbursement_id')
                    ->first();

                if ($existing) {
                    continue;
                }

                $created[] = CommissionTransaction::create([
                    'commission_no' => $this->commissionNo(),
                    'application_id' => $application->id,
                    'commission_configuration_id' => $this->resolveConfigurationFor($application)?->id,
                    'beneficiary_type' => $row['beneficiary_type'],
                    'beneficiary_id' => $row['beneficiary_id'],
                    'base_amount' => $application->service_charge,
                    'rate' => $this->resolveConfigurationFor($application)?->rate ?? 0,
                    'amount' => $row['amount'],
                    'basis' => 'service_charge',
                    'status' => 'PENDING',
                ]);
            }
        });

        return $created;
    }

    /**
     * Credit an approved commission into the beneficiary's commission wallet.
     */
    public function credit(CommissionTransaction $commission): ?WalletTransaction
    {
        if ($commission->status !== 'APPROVED') {
            return null;
        }

        return DB::transaction(function () use ($commission) {
            $wallet = $this->walletService->wallet(
                $commission->beneficiary_type,
                $commission->beneficiary_id,
                'commission',
            );

            $transaction = $this->walletService->credit(
                $wallet,
                $commission->amount,
                'commission_credit',
                'commission_transaction',
                $commission->id,
                'Commission credited for '.$commission->commission_no,
                null,
                'SS-CMT-'.$commission->commission_no,
            );

            $commission->forceFill([
                'status' => 'CREDITED',
                'credited_wallet_transaction_id' => $transaction->id,
                'credited_at' => now(),
            ])->save();

            return $transaction;
        });
    }

    /**
     * Reverse a credited commission. The original rows stay intact; a reversal
     * ledger entry and a compensating wallet debit are created.
     */
    public function reverse(CommissionTransaction $commission, string $amount, string $reason): void
    {
        DB::transaction(function () use ($commission, $amount, $reason) {
            \App\Models\CommissionReversal::create([
                'commission_transaction_id' => $commission->id,
                'amount' => $amount,
                'reason' => $reason,
                'status' => 'approved',
            ]);

            if ($commission->status === 'CREDITED' && $commission->credited_wallet_transaction_id) {
                $creditedTransaction = WalletTransaction::find($commission->credited_wallet_transaction_id);
                $wallet = $creditedTransaction?->wallet;

                if ($wallet) {
                    $this->walletService->debit(
                        $wallet,
                        $amount,
                        'commission_reversal',
                        'commission_transaction',
                        $commission->id,
                        'Commission reversal: '.$reason,
                        null,
                        'SS-CMR-'.$commission->commission_no.'-'.now()->timestamp,
                    );
                }
            }

            $commission->forceFill(['status' => 'REVERSED'])->save();
        });
    }

    private function resolveConfiguration(?int $applicationId): ?CommissionConfiguration
    {
        if (! $applicationId) {
            return null;
        }

        $application = Application::find($applicationId);

        if (! $application) {
            return null;
        }

        return $this->resolveConfigurationFor($application);
    }

    private function resolveConfigurationFor(Application $application): ?CommissionConfiguration
    {
        $query = CommissionConfiguration::query()->where('is_active', true);

        if ($application->product_id) {
            $query->where('product_id', $application->product_id);
        } elseif ($application->service_id) {
            $query->where('service_id', $application->service_id);
        } else {
            return null;
        }

        return $query->orderByDesc('id')->first();
    }

    /**
     * @return \Illuminate\Support\Collection<int, \App\Models\CommissionBeneficiary>
     */
    private function resolveBeneficiaries(CommissionConfiguration $config, Application $application)
    {
        $beneficiaries = $config->relationLoaded('beneficiaries')
            ? $config->beneficiaries
            : $config->beneficiaries()->orderBy('tier')->get();

        if ($beneficiaries->isEmpty()) {
            return collect();
        }

        $total = 0.0;

        foreach ($beneficiaries as $b) {
            $total += (float) $b->share_percent;
        }

        if ($total <= 0) {
            return collect();
        }

        return $beneficiaries;
    }

    private function beneficiaryId(string $type, Application $application): int
    {
        return match ($type) {
            'partner' => (int) $application->partner_id,
            'field_agent' => (int) $application->field_agent_id,
            'distributor' => (int) (\App\Models\Partner::where('id', $application->partner_id)->value('distributor_id') ?? 0),
            'master_distributor' => (int) (\App\Models\Partner::where('id', $application->partner_id)->value('master_distributor_id') ?? 0),
            default => 0,
        };
    }

    /**
     * base x rate / 100, computed in decimal arithmetic at 4 dp.
     */
    private function percentage(string $base, string $rate): string
    {
        return bcdiv(bcmul($base, $rate, 4), '100', 4);
    }

    private function floor(string $value): string
    {
        return bcadd($value, '0', 2);
    }

    private function commissionNo(): string
    {
        return sprintf('SS-CMN-%d-%s', now()->year, strtoupper(substr(md5(uniqid('', true)), 0, 8)));
    }
}
