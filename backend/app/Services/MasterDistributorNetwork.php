<?php

namespace App\Services;

use App\Models\Application;
use App\Models\Distributor;
use App\Models\MasterDistributor;
use App\Models\Partner;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Support\Money;
use Illuminate\Support\Collection;

/**
 * Resolves the Master Distributor's own network.
 *
 * Every Master Distributor endpoint goes through this service, so the
 * parent-child isolation is enforced in one place: a Master Distributor only
 * ever sees the distributors, retail partners, applications, wallets and
 * commission rows that belong to their own account.
 */
class MasterDistributorNetwork
{
    /**
     * The Master Distributor record of the signed in user.
     */
    public function forUser($user): ?MasterDistributor
    {
        if (! $user) {
            return null;
        }

        return MasterDistributor::where('user_id', $user->id)->first();
    }

    /**
     * The Master Distributor of the signed in user, aborting when there is
     * none.
     */
    public function require($user): MasterDistributor
    {
        $master = $this->forUser($user);

        abort_if($master === null, 403, 'This panel is only available to a Master Distributor account.');

        return $master;
    }

    /**
     * The distributors of the Master Distributor.
     *
     * @return Collection<int, Distributor>
     */
    public function distributors(int $masterId): Collection
    {
        return Distributor::where('master_distributor_id', $masterId)->orderBy('id')->get();
    }

    /**
     * The retail partners of the Master Distributor's distributors.
     *
     * @return Collection<int, Partner>
     */
    public function distributorPartners(int $masterId): Collection
    {
        $distributorIds = $this->distributors($masterId)->pluck('id');

        if ($distributorIds->isEmpty()) {
            return collect();
        }

        return Partner::whereIn('distributor_id', $distributorIds)->orderBy('id')->get();
    }

    /**
     * The retail partners the Master Distributor onboarded directly.
     *
     * @return Collection<int, Partner>
     */
    public function directPartners(int $masterId): Collection
    {
        return Partner::where('master_distributor_id', $masterId)
            ->where(function ($query) {
                $query->where('partner_type', 'DIRECT')->orWhereNull('distributor_id');
            })
            ->orderBy('id')
            ->get();
    }

    /**
     * Every retail partner in the Master Distributor's network.
     *
     * @return Collection<int, Partner>
     */
    public function allPartners(int $masterId): Collection
    {
        return $this->distributorPartners($masterId)
            ->merge($this->directPartners($masterId))
            ->unique('id')
            ->values();
    }

    /**
     * The partner ids of the whole network.
     *
     * @return array<int, int>
     */
    public function partnerIds(int $masterId): array
    {
        return $this->allPartners($masterId)->pluck('id')->map(fn ($id) => (int) $id)->all();
    }

    /**
     * The applications raised inside the network.
     */
    public function applications(int $masterId)
    {
        $partnerIds = $this->partnerIds($masterId);

        if ($partnerIds === []) {
            return Application::query()->whereRaw('1 = 0');
        }

        return Application::query()->whereIn('partner_id', $partnerIds);
    }

    /**
     * The main wallet of the Master Distributor.
     */
    public function wallet(int $masterId): ?Wallet
    {
        return Wallet::where('owner_type', 'master_distributor')
            ->where('owner_id', $masterId)
            ->where('wallet_type', 'main')
            ->first();
    }

    /**
     * The commission wallet of the Master Distributor.
     */
    public function commissionWallet(int $masterId): ?Wallet
    {
        return Wallet::where('owner_type', 'master_distributor')
            ->where('owner_id', $masterId)
            ->where('wallet_type', 'commission')
            ->first();
    }

    /**
     * The wallet ledger of the Master Distributor.
     */
    public function transactions(int $masterId, ?Wallet $wallet = null)
    {
        $wallet ??= $this->wallet($masterId);

        if (! $wallet) {
            return WalletTransaction::query()->whereRaw('1 = 0');
        }

        return WalletTransaction::query()->where('wallet_id', $wallet->id);
    }

    /**
     * The service charge collected by the network.
     */
    public function networkServiceCharge(int $masterId): string
    {
        return Money::normalise(
            $this->applications($masterId)->sum('service_charge')
        );
    }
}
