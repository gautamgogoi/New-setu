<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\CentreRegistration;
use App\Models\Partner;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Services\PartnerWalletCreditService;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The Retail Partner / Centre Owner facing side of the onboarding workflow.
 *
 * A partner can see the status of their own registration and the Main
 * Wallet that the application fee was credited to. They can never see the
 * wallet of any other owner.
 */
class PartnerOnboardingController extends Controller
{
    use InteractsWithApi;

    public function __construct(protected PartnerWalletCreditService $walletCredit) {}

    /**
     * Resolve the partner behind the authenticated user.
     */
    protected function partner(Request $request): Partner
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $partner = Partner::where('user_id', $user->id)->first();

        abort_if(! $partner, 403, 'This account is not linked to a retail partner profile.');

        return $partner;
    }

    /**
     * The partner's own registration(s).
     */
    public function registrations(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $registrations = CentreRegistration::where('partner_id', $partner->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (CentreRegistration $r) => $this->present($r))
            ->all();

        return $this->ok($registrations);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $registration = CentreRegistration::where('partner_id', $partner->id)->findOrFail($id);

        return $this->ok($this->present($registration));
    }

    /**
     * The partner Main Wallet with the onboarding credit highlighted.
     */
    public function wallet(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $wallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'main')
            ->first();

        $credit = WalletTransaction::where('transaction_no', 'SS-POW-'.$partner->centre_code)
            ->orWhere(function ($q) use ($partner) {
                $q->where('type', PartnerWalletCreditService::TRANSACTION_TYPE)
                    ->whereIn('wallet_id', Wallet::where('owner_type', 'partner')->where('owner_id', $partner->id)->pluck('id'));
            })
            ->orderByDesc('id')
            ->first();

        return $this->ok([
            'wallet' => $wallet,
            'balance' => Money::normalise($wallet?->balance),
            'total_recharged' => Money::normalise($wallet?->total_recharged),
            'total_deducted' => Money::normalise($wallet?->total_deducted),
            'onboarding_credit' => $credit ? [
                'transaction_no' => $credit->transaction_no,
                'amount' => Money::normalise($credit->amount),
                'balance_after' => Money::normalise($credit->balance_after),
                'description' => $credit->description,
                'created_at' => $credit->created_at?->toIso8601String(),
            ] : null,
        ]);
    }

    /**
     * The partner Main Wallet transaction history.
     */
    public function transactions(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        $wallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'main')
            ->first();

        if (! $wallet) {
            return $this->ok(['data' => [], 'meta' => ['total' => 0]]);
        }

        $paginator = WalletTransaction::where('wallet_id', $wallet->id)
            ->orderByDesc('id')
            ->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (WalletTransaction $t) => [
                'id' => $t->id,
                'transaction_no' => $t->transaction_no,
                'direction' => $t->direction,
                'type' => $t->type,
                'amount' => Money::normalise($t->amount),
                'balance_after' => Money::normalise($t->balance_after),
                'description' => $t->description,
                'created_at' => $t->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * A rejected partner may ask for a refund. The refund is then processed
     * by finance through the original payment method.
     */
    public function requestRefund(Request $request, int $id): JsonResponse
    {
        $partner = $this->partner($request);

        $registration = CentreRegistration::where('partner_id', $partner->id)->findOrFail($id);

        if ($registration->status !== CentreRegistration::STATUS_REJECTED) {
            return $this->fail('A refund can only be requested for a rejected application.', 422);
        }

        if ($registration->payment_status !== CentreRegistration::PAYMENT_SUCCESS) {
            return $this->fail('There is no verified payment to refund for this application.', 422);
        }

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $existing = \App\Models\CentreRegistrationRefund::where('centre_registration_id', $registration->id)
            ->whereIn('status', ['pending', 'processing', 'refunded'])
            ->exists();

        if ($existing) {
            return $this->fail('A refund has already been requested for this application.', 422);
        }

        $refund = \App\Models\CentreRegistrationRefund::create([
            'refund_id' => 'REF-'.now()->year.'-'.strtoupper(substr(md5((string) $registration->id.'|'.uniqid('', true)), 0, 10)),
            'centre_registration_id' => $registration->id,
            'payment_order_id' => $registration->payment_order_id,
            'amount' => Money::normalise($registration->application_fee),
            'method' => 'original_payment_method',
            'status' => 'pending',
            'reason' => $data['reason'],
            'requested_by' => $request->user()?->id,
            'requested_at' => now(),
        ]);

        $registration->forceFill([
            'payment_status' => CentreRegistration::PAYMENT_REFUND_PENDING,
        ])->save();

        return $this->ok($refund, 201);
    }

    /**
     * @return array<string, mixed>
     */
    protected function present(CentreRegistration $registration): array
    {
        return [
            'id' => $registration->id,
            'registration_id' => $registration->registration_id,
            'centre_name' => $registration->centre_name,
            'owner_name' => $registration->owner_name,
            'partner_code' => $registration->partner_code,
            'status' => $registration->status,
            'payment_status' => $registration->payment_status,
            'payment_reference' => $registration->payment_reference,
            'payment_verified_at' => $registration->payment_verified_at?->toIso8601String(),
            'application_fee' => Money::normalise($registration->application_fee),
            'wallet_credit_status' => $registration->wallet_credit_status,
            'wallet_credited_at' => $registration->wallet_credited_at?->toIso8601String(),
            'kyc_status' => $registration->kyc_status,
            'rejection_reason' => $registration->rejection_reason,
            'additional_info_requested' => $registration->additional_info_requested,
            'approved_at' => $registration->approved_at?->toIso8601String(),
            'rejected_at' => $registration->rejected_at?->toIso8601String(),
            'created_at' => $registration->created_at?->toIso8601String(),
        ];
    }
}
