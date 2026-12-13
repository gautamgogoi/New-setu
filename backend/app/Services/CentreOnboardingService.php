<?php

namespace App\Services;

use App\Models\CentreRegistration;
use App\Models\FieldAgent;
use App\Models\FieldAgentIncentive;
use App\Models\FieldAgentIncentiveConfig;
use App\Models\Partner;
use App\Models\Centre;
use App\Support\StateCodes;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Owns the centre onboarding workflow.
 *
 * Status machine:
 *   DRAFT -> PAYMENT_PENDING -> PAYMENT_SUCCESS -> UNDER_REVIEW
 *         -> APPROVED | REJECTED
 *
 * The Rs 2,000 application fee is credited to the approved Retail Partner's
 * Main Wallet and never to the field agent. The credit itself lives in
 * PartnerWalletCreditService.
 */
class CentreOnboardingService
{
    /**
     * The mandatory centre registration application fee.
     */
    public const APPLICATION_FEE = '2000.00';

    public function __construct(protected PartnerWalletCreditService $walletCredit) {}

    /**
     * The temporary password issued to a newly activated partner account.
     * It is only available right after an approval.
     */
    protected ?string $lastTemporaryPassword = null;

    public function temporaryPassword(): ?string
    {
        return $this->lastTemporaryPassword;
    }

    /**
     * Allocate the next sequential registration id for a state.
     *
     * Format: CTR-<STATECODE>-<000001>. The counter row is locked so two
     * concurrent requests can never receive the same number.
     */
    public function nextRegistrationId(string $state): string
    {
        $stateCode = StateCodes::for($state);

        return DB::transaction(function () use ($stateCode) {
            $row = DB::table('centre_registration_sequences')
                ->where('state_code', $stateCode)
                ->lockForUpdate()
                ->first();

            if (! $row) {
                DB::table('centre_registration_sequences')->insert([
                    'state_code' => $stateCode,
                    'last_number' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                $number = 1;
            } else {
                $number = ((int) $row->last_number) + 1;

                DB::table('centre_registration_sequences')
                    ->where('state_code', $stateCode)
                    ->update(['last_number' => $number, 'updated_at' => now()]);
            }

            return sprintf('CTR-%s-%06d', $stateCode, $number);
        });
    }

    /**
     * Create a draft registration for a field agent.
     *
     * @param  array<string, mixed>  $data
     */
    public function createDraft(FieldAgent $agent, array $data): CentreRegistration
    {
        $state = (string) ($data['state'] ?? '');

        return CentreRegistration::create([
            'registration_id' => $this->nextRegistrationId($state),
            'field_agent_id' => $agent->id,
            'centre_category_id' => $data['centre_category_id'] ?? null,
            'centre_name' => $data['centre_name'],
            'owner_name' => $data['owner_name'],
            'owner_mobile' => $data['owner_mobile'],
            'alternate_mobile' => $data['alternate_mobile'] ?? null,
            'email' => $data['email'] ?? null,
            'owner_dob' => $data['owner_dob'] ?? null,
            'gender' => $data['gender'] ?? null,
            'state' => $state,
            'district' => $data['district'],
            'subdivision' => $data['subdivision'] ?? null,
            'village_town' => $data['village_town'] ?? null,
            'address' => $data['address'] ?? null,
            'pincode' => $data['pincode'] ?? null,
            'business_type' => $data['business_type'] ?? null,
            'services_offered' => $data['services_offered'] ?? null,
            'pan_number' => $data['pan_number'] ?? null,
            'aadhaar_last4' => $data['aadhaar_last4'] ?? null,
            'bank_name' => $data['bank_name'] ?? null,
            'bank_account_number' => $data['bank_account_number'] ?? null,
            'bank_account_name' => $data['bank_account_name'] ?? null,
            'bank_ifsc' => $data['bank_ifsc'] ?? null,
            'latitude' => $data['latitude'] ?? null,
            'longitude' => $data['longitude'] ?? null,
            'location_captured_at' => isset($data['latitude']) ? now() : null,
            'location_consent_given' => (bool) ($data['location_consent_given'] ?? false),
            'status' => CentreRegistration::STATUS_DRAFT,
            'payment_status' => CentreRegistration::PAYMENT_PENDING,
            'application_fee' => self::APPLICATION_FEE,
        ]);
    }

    /**
     * Update the editable fields of a registration. Only a draft or a
     * registration that is still awaiting payment may be edited.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(CentreRegistration $registration, array $data): CentreRegistration
    {
        if (! in_array($registration->status, [
            CentreRegistration::STATUS_DRAFT,
            CentreRegistration::STATUS_PAYMENT_PENDING,
        ], true)) {
            throw new \RuntimeException('This registration can no longer be edited. Raise a correction request instead.');
        }

        $fillable = [
            'centre_category_id', 'centre_name', 'owner_name', 'owner_mobile',
            'alternate_mobile', 'email', 'owner_dob', 'gender', 'state',
            'district', 'subdivision', 'village_town', 'address', 'pincode',
            'business_type', 'services_offered', 'pan_number', 'aadhaar_last4',
            'bank_name', 'bank_account_number', 'bank_account_name', 'bank_ifsc',
            'latitude', 'longitude', 'location_consent_given',
        ];

        foreach ($fillable as $key) {
            if (array_key_exists($key, $data)) {
                $registration->{$key} = $data[$key];
            }
        }

        if (array_key_exists('latitude', $data) || array_key_exists('longitude', $data)) {
            $registration->location_captured_at = now();
        }

        $registration->save();

        return $registration;
    }

    /**
     * Move a registration into PAYMENT_PENDING and stamp the submission.
     */
    public function submit(CentreRegistration $registration): CentreRegistration
    {
        if ($registration->status === CentreRegistration::STATUS_DRAFT) {
            $registration->status = CentreRegistration::STATUS_PAYMENT_PENDING;
        }

        $registration->payment_status = CentreRegistration::PAYMENT_PENDING;
        $registration->submitted_at = $registration->submitted_at ?? now();
        $registration->save();

        return $registration;
    }

    /**
     * Flag a registration so the applicant must supply more information.
     */
    public function requestAdditionalInfo(CentreRegistration $registration, string $note): CentreRegistration
    {
        $registration->additional_info_requested = $note;
        $registration->additional_info_requested_at = now();
        $registration->save();

        return $registration;
    }

    /**
     * Approve a registration.
     *
     * Creates (or activates) the Retail Partner account, generates the
     * Partner ID, makes sure the partner Main Wallet exists and then credits
     * exactly the application fee to it. The credit is idempotent and safe to
     * retry: a failure leaves the application approved with a PENDING wallet
     * credit so an authorised user can retry it later.
     */
    public function approve(CentreRegistration $registration, int $adminUserId): CentreRegistration
    {
        if ($registration->status === CentreRegistration::STATUS_APPROVED) {
            // Already approved - never run the workflow twice.
            return $registration;
        }

        if (! $registration->isPaid()) {
            throw new \RuntimeException('An application can only be approved after the application fee has been verified.');
        }

        $partner = DB::transaction(function () use ($registration, $adminUserId) {
            $partner = $registration->partner;
            $temporaryPassword = null;

            if (! $partner) {
                $partner = Partner::create([
                    'partner_code' => $this->nextPartnerCode(),
                    'centre_code' => $registration->registration_id,
                    'business_name' => $registration->centre_name,
                    'owner_name' => $registration->owner_name,
                    'mobile' => $registration->owner_mobile,
                    'alternate_mobile' => $registration->alternate_mobile,
                    'email' => $registration->email,
                    'centre_type' => $registration->category?->name ?? ($registration->business_type ?? 'RETAIL_CENTRE'),
                    'state' => $registration->state,
                    'district' => $registration->district,
                    'pincode' => $registration->pincode,
                    'address' => $registration->address,
                    'latitude' => $registration->latitude,
                    'longitude' => $registration->longitude,
                    'bank_name' => $registration->bank_name,
                    'bank_account_number' => $registration->bank_account_number,
                    'bank_account_name' => $registration->bank_account_name,
                    'bank_ifsc' => $registration->bank_ifsc,
                    'pan_number' => $registration->pan_number,
                    'aadhaar_last4' => $registration->aadhaar_last4,
                    'field_agent_id' => $registration->field_agent_id,
                    'kyc_status' => 'verified',
                    'bank_status' => 'verified',
                    'status' => 'approved',
                    'approved_by' => $adminUserId,
                    'approved_at' => now(),
                ]);
            } else {
                $partner->forceFill([
                    'status' => 'approved',
                    'kyc_status' => 'verified',
                    'bank_status' => 'verified',
                    'approved_by' => $adminUserId,
                    'approved_at' => now(),
                    'rejection_reason' => null,
                ])->save();
            }

            // Activate (or create) the partner login account so the centre
            // owner can see the registration status and the credited wallet.
            $temporaryPassword = $this->ensurePartnerAccount($partner);

            Centre::updateOrCreate(
                ['partner_id' => $partner->id, 'name' => $registration->centre_name],
                [
                    'type' => $registration->category?->name ?? ($registration->business_type ?? 'RETAIL_CENTRE'),
                    'state' => $registration->state,
                    'district' => $registration->district,
                    'address' => $registration->address,
                    'pincode' => $registration->pincode,
                    'geo_lat' => $registration->latitude !== null ? (string) $registration->latitude : null,
                    'geo_long' => $registration->longitude !== null ? (string) $registration->longitude : null,
                    'is_primary' => true,
                ],
            );

            $registration->forceFill([
                'status' => CentreRegistration::STATUS_APPROVED,
                'approved_at' => now(),
                'approved_by' => $adminUserId,
                'partner_id' => $partner->id,
                'partner_code' => $partner->partner_code,
                'wallet_credit_status' => CentreRegistration::CREDIT_PENDING,
                'rejection_reason' => null,
                'rejected_at' => null,
                'rejected_by' => null,
            ])->save();

            return [$partner, $temporaryPassword];
        });

        [$partner, $temporaryPassword] = $partner;

        $this->lastTemporaryPassword = $temporaryPassword;

        // Credit the partner Main Wallet. A failure must never undo the
        // approval - it is surfaced as a pending wallet credit task.
        try {
            $this->walletCredit->creditApplicationFee($registration->fresh(), $adminUserId);
        } catch (\Throwable $e) {
            $registration->forceFill([
                'wallet_credit_status' => CentreRegistration::CREDIT_FAILED,
                'wallet_credit_error' => Str::limit($e->getMessage(), 500),
            ])->save();

            throw $e;
        }

        $this->awardIncentive($registration->fresh());

        return $registration->fresh();
    }
    /**
     * Reject a registration. No wallet credit ever happens for a rejected
     * application.
     */
    public function reject(CentreRegistration $registration, string $reason, int $adminUserId): CentreRegistration
    {
        $registration->forceFill([
            'status' => CentreRegistration::STATUS_REJECTED,
            'rejection_reason' => $reason,
            'rejected_at' => now(),
            'rejected_by' => $adminUserId,
            'wallet_credit_status' => CentreRegistration::CREDIT_NOT_ELIGIBLE,
        ])->save();

        return $registration;
    }

    /**
     * Create a separately configured field agent incentive for an approved
     * registration. The incentive is never part of the Rs 2,000 application
     * fee and is never auto paid - it stays pending until Super Admin
     * approves it.
     */
    public function awardIncentive(CentreRegistration $registration): ?FieldAgentIncentive
    {
        if (! $registration->field_agent_id) {
            return null;
        }

        $config = FieldAgentIncentiveConfig::query()
            ->where('is_active', true)
            ->where(function ($q) use ($registration) {
                $q->whereNull('state')->orWhere('state', $registration->state);
            })
            ->where(function ($q) use ($registration) {
                $q->whereNull('district')->orWhere('district', $registration->district);
            })
            ->orderByDesc('amount')
            ->first();

        if (! $config) {
            return null;
        }

        $existing = FieldAgentIncentive::where('centre_registration_id', $registration->id)
            ->where('incentive_config_id', $config->id)
            ->first();

        if ($existing) {
            return $existing;
        }

        return FieldAgentIncentive::create([
            'incentive_id' => 'INC-'.now()->year.'-'.strtoupper(substr(md5((string) $registration->id.'|'.$config->id), 0, 10)),
            'field_agent_id' => $registration->field_agent_id,
            'centre_registration_id' => $registration->id,
            'incentive_config_id' => $config->id,
            'incentive_type' => $config->incentive_type,
            'amount' => Money::normalise($config->amount),
            'eligibility_status' => 'eligible',
            'approval_status' => 'pending',
            'transaction_date' => now(),
        ]);
    }

    /**
     * Activate (or create) the partner login account for an approved centre.
     *
     * The centre owner needs an account so they can see the approval status
     * and the credited Main Wallet. The account is created in the
     * "retail_partner" role and linked to the partner record.
     */
    protected function ensurePartnerAccount(Partner $partner): ?string
    {
        if ($partner->user_id) {
            $user = \App\Models\User::find($partner->user_id);

            if ($user && $user->status !== 'active') {
                $user->forceFill(['status' => 'active'])->save();
            }

            return null;
        }

        $email = $partner->email ?: Str::lower($partner->partner_code).'@partners.setuserve.in';

        if (\App\Models\User::where('email', $email)->exists()) {
            return null;
        }

        $role = \App\Support\PermissionHelper::resolveRole('retail_partner');

        $temporaryPassword = 'SetuServe@'.Str::upper(Str::random(4));

        $user = \App\Models\User::create([
            'uid' => 'SS-PTR-'.strtoupper(Str::random(8)),
            'name' => $partner->owner_name,
            'email' => $email,
            'mobile' => $partner->mobile,
            'password' => $temporaryPassword,
            'status' => 'active',
            'role_id' => $role->id,
            'state' => $partner->state,
            'district' => $partner->district,
            'email_verified_at' => now(),
        ]);

        $partner->forceFill(['user_id' => $user->id])->save();

        return $temporaryPassword;
    }

    /**
     * Generate the next Partner ID.
     */
    public function nextPartnerCode(): string
    {
        $year = (int) date('Y');
        $base = sprintf('SS-PTR-%d-', $year);

        $max = 0;

        foreach (\App\Models\Partner::where('partner_code', 'like', $base.'%')->pluck('partner_code') as $code) {
            $suffix = (int) substr((string) $code, strlen($base));

            if ($suffix > $max) {
                $max = $suffix;
            }
        }

        return $base.str_pad((string) ($max + 1), 5, '0', STR_PAD_LEFT);
    }
}
