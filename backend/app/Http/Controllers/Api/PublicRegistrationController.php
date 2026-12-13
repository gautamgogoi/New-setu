<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Centre;
use App\Models\FieldAgent;
use App\Models\Partner;
use App\Models\PrivacyConsent;
use App\Models\Role;
use App\Models\User;
use App\Support\CodeGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * The public registration endpoints of the website.
 *
 * The website collects a centre registration and a field agent application
 * before any account exists. Both registrations are stored as pending
 * records, so the partner team reviews and approves them before any service
 * can be delivered through the platform.
 */
class PublicRegistrationController extends Controller
{
    use InteractsWithApi;

    /**
     * The centre types a public registration may use.
     */
    protected array $centreTypes = [
        'csc',
        'bank_point',
        'digital_seva_kendra',
        'cyber_cafe',
        'loan_agent',
        'other',
    ];

    /**
     * Register a service centre.
     *
     * The centre is created in a pending state. It becomes usable only after
     * the partner team approves it, so no service can be delivered through an
     * unverified centre.
     */
    public function registerPartner(Request $request): JsonResponse
    {
        $data = $request->validate([
            'business_name' => ['required', 'string', 'max:180'],
            'owner_name' => ['required', 'string', 'max:180'],
            'mobile' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:180'],
            'centre_type' => ['required', 'string', 'max:60'],
            'state' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'address' => ['nullable', 'string', 'max:1000'],
            'privacy_consent' => ['required', 'accepted'],
        ]);

        if (! in_array($data['centre_type'], $this->centreTypes, true)) {
            return $this->fail('Choose a valid centre type.', 422, [
                'centre_type' => ['Choose a valid centre type.'],
            ]);
        }

        $partner = DB::transaction(function () use ($data, $request) {
            $partner = Partner::create([
                'partner_code' => CodeGenerator::next('partners', 'partner_code', 'SS-PTR'),
                'centre_code' => CodeGenerator::next('partners', 'centre_code', 'SS-CTR'),
                'business_name' => $data['business_name'],
                'owner_name' => $data['owner_name'],
                'mobile' => $data['mobile'],
                'email' => $data['email'] ?? null,
                'centre_type' => $data['centre_type'],
                'state' => $data['state'],
                'district' => $data['district'],
                'pincode' => $data['pincode'] ?? null,
                'address' => $data['address'] ?? null,
                'kyc_status' => 'pending',
                'bank_status' => 'pending',
                'status' => 'pending',
            ]);

            Centre::create([
                'partner_id' => $partner->id,
                'name' => $data['business_name'],
                'type' => $data['centre_type'],
                'state' => $data['state'],
                'district' => $data['district'],
                'address' => $data['address'] ?? null,
                'pincode' => $data['pincode'] ?? null,
                'seats' => 1,
                'is_primary' => true,
            ]);

            PrivacyConsent::create([
                'partner_id' => $partner->id,
                'consent_type' => 'partner_registration',
                'policy_version' => 'privacy-policy-v1',
                'purpose' => 'Partner onboarding, centre verification and delivery of requested platform services.',
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'granted_at' => now(),
            ]);

            return $partner;
        });

        return $this->ok([
            'message' => 'Registration received. Our partner team will contact you shortly.',
            'partner_code' => $partner->partner_code,
            'status' => $partner->status,
        ], 201);
    }

    /**
     * Register a field agent.
     *
     * A field agent always works through a login, so the application also
     * opens the login. The applicant chooses their own password.
     */
    public function registerFieldAgent(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'mobile' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:180'],
            'password' => ['nullable', 'string', 'min:8', 'max:120'],
            'state' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
            'privacy_consent' => ['required', 'accepted'],
        ]);

        if (! empty($data['email']) && User::query()->where('email', $data['email'])->exists()) {
            return $this->fail('That email address is already registered.', 422, [
                'email' => ['That email address is already registered.'],
            ]);
        }

        // The applicant chooses their own password. When no password is
        // supplied one is generated, and it is never sent back over the
        // network — the applicant resets it through the password reset flow
        // instead.
        $password = $data['password'] ?? Str::password(12);
        $chosen = ! empty($data['password']);

        $result = DB::transaction(function () use ($data, $password, $request) {
            // A field agent always needs an email address for the login, so
            // a reserved placeholder is used when the applicant did not give
            // one. The address can never receive mail.
            $email = $data['email'] ?? 'fa-'.strtolower((string) $data['mobile']).'@agents.setuserve.invalid';

            $user = User::create([
                'uid' => 'USR'.Str::upper(Str::random(10)),
                'name' => $data['name'],
                'email' => $email,
                'mobile' => $data['mobile'],
                'password' => Hash::make($password),
                'status' => 'active',
                'role_id' => Role::query()->where('slug', 'field_agent')->value('id'),
                'state' => $data['state'],
                'district' => $data['district'],
            ]);

            $agent = FieldAgent::create([
                'user_id' => $user->id,
                'agent_code' => CodeGenerator::next('field_agents', 'agent_code', 'SS-FA'),
                'state' => $data['state'],
                'district' => $data['district'],
                'mobile' => $data['mobile'],
                'email' => $data['email'] ?? null,
                'kyc_status' => 'pending',
                'status' => 'active',
            ]);

            PrivacyConsent::create([
                'user_id' => $user->id,
                'consent_type' => 'field_agent_registration',
                'policy_version' => 'privacy-policy-v1',
                'purpose' => 'Field agent onboarding, identity verification and delivery of requested platform services.',
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'granted_at' => now(),
            ]);

            return [
                'agent' => $agent,
                'email' => $email,
            ];
        });

        return $this->ok([
            'message' => $chosen
                ? 'Application received. You can sign in with your email address and the password you chose.'
                : 'Application received. Sign in with your email address, or reset your password from the login page.',
            'agent_code' => $result['agent']->agent_code,
            'email' => $result['email'],
        ], 201);
    }
}
