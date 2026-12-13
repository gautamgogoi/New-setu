<?php

namespace Tests\Feature;

use App\Models\CentreRegistration;
use App\Models\FieldAgent;
use App\Models\FieldAgentIncentive;
use App\Models\FieldAgentIncentiveConfig;
use App\Models\Partner;
use App\Models\PaymentOrder;
use App\Models\PaymentTransaction;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Services\CentreOnboardingService;
use App\Services\OnboardingPaymentService;
use App\Services\PartnerWalletCreditService;
use App\Support\PermissionHelper;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Guards the financial rules of the centre onboarding workflow:
 *  - the Rs 2,000 application fee is credited only after a gateway verified
 *    payment,
 *  - it always lands in the Retail Partner Main Wallet,
 *  - the Field Agent never receives any part of it,
 *  - a rejected application is never credited,
 *  - the credit is idempotent and can be retried safely.
 */
class OnboardingWalletCreditTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        SystemSetting::create([
            'group' => 'payment',
            'key' => 'payment.razorpay_key_id',
            'value' => 'rzp_test_setuserve',
        ]);

        SystemSetting::create([
            'group' => 'payment',
            'key' => 'payment.razorpay_key_secret',
            'value' => 'setuserve_test_secret_key',
        ]);

        FieldAgentIncentiveConfig::create([
            'incentive_type' => 'ONBOARDING_BONUS',
            'label' => 'Centre onboarding bonus',
            'amount' => '250.00',
            'is_active' => true,
        ]);
    }

    protected function fieldAgent(): FieldAgent
    {
        $role = PermissionHelper::resolveRole('field_agent');

        $user = User::create([
            'uid' => 'FA-TEST-0001',
            'name' => 'Test Field Agent',
            'email' => 'fa.test@setuserve.in',
            'mobile' => '9000000099',
            'password' => 'SetuServe@2026',
            'status' => 'active',
            'role_id' => $role->id,
        ]);

        return FieldAgent::create([
            'user_id' => $user->id,
            'agent_code' => 'SS-AGT-TEST-00001',
            'state' => 'Maharashtra',
            'district' => 'Nagpur',
            'email' => 'fa.test@setuserve.in',
            'mobile' => '9000000099',
            'status' => 'active',
        ]);
    }

    protected function adminUser(): User
    {
        $role = PermissionHelper::resolveRole('super_admin');

        return User::create([
            'uid' => 'AD-TEST-0001',
            'name' => 'Test Admin',
            'email' => 'admin.test@setuserve.in',
            'password' => 'SetuServe@2026',
            'status' => 'active',
            'role_id' => $role->id,
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    protected function registration(FieldAgent $agent, array $overrides = []): CentreRegistration
    {
        return CentreRegistration::create(array_merge([
            'registration_id' => 'CTR-MH-900001',
            'field_agent_id' => $agent->id,
            'centre_name' => 'Test Digital Seva Kendra',
            'owner_name' => 'Test Owner',
            'owner_mobile' => '9876500000',
            'state' => 'Maharashtra',
            'district' => 'Nagpur',
            'status' => CentreRegistration::STATUS_UNDER_REVIEW,
            'payment_status' => CentreRegistration::PAYMENT_SUCCESS,
            'application_fee' => '2000.00',
            'wallet_credit_status' => CentreRegistration::CREDIT_NOT_ELIGIBLE,
        ], $overrides));
    }

    public function test_a_verified_payment_is_required_before_any_credit(): void
    {
        $agent = $this->fieldAgent();

        $registration = $this->registration($agent, [
            'payment_status' => CentreRegistration::PAYMENT_PENDING,
        ]);

        $this->expectException(\RuntimeException::class);

        app(PartnerWalletCreditService::class)->creditApplicationFee($registration);
    }

    public function test_an_unpaid_application_cannot_be_approved(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent, [
            'payment_status' => CentreRegistration::PAYMENT_PENDING,
        ]);

        $this->expectException(\RuntimeException::class);

        app(CentreOnboardingService::class)->approve($registration, $admin->id);
    }

    public function test_the_fee_is_credited_to_the_partner_main_wallet(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent);

        $approved = app(CentreOnboardingService::class)->approve($registration, $admin->id);

        $this->assertSame(CentreRegistration::STATUS_APPROVED, $approved->status);
        $this->assertSame(CentreRegistration::CREDIT_CREDITED, $approved->wallet_credit_status);

        $partner = Partner::findOrFail($approved->partner_id);

        $wallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'main')
            ->firstOrFail();

        $this->assertSame('2000.00', number_format((float) $wallet->balance, 2, '.', ''));

        $transaction = WalletTransaction::where('transaction_no', 'SS-POW-'.$approved->registration_id)->firstOrFail();

        $this->assertSame(PartnerWalletCreditService::TRANSACTION_TYPE, $transaction->type);
        $this->assertSame('2000.00', number_format((float) $transaction->amount, 2, '.', ''));
        $this->assertSame('100% Application Payment Credited to Partner Wallet', $transaction->description);
    }

    public function test_the_field_agent_never_receives_the_application_fee(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent);

        $approved = app(CentreOnboardingService::class)->approve($registration, $admin->id);

        $agentWallet = Wallet::where('owner_type', 'field_agent')
            ->where('owner_id', $agent->id)
            ->first();

        // The field agent may or may not have a wallet yet, but it must never
        // hold the application fee.
        if ($agentWallet) {
            $this->assertSame('0.00', number_format((float) $agentWallet->balance, 2, '.', ''));
            $this->assertSame(0, WalletTransaction::where('wallet_id', $agentWallet->id)->count());
        }

        $this->assertSame(0, WalletTransaction::where('type', PartnerWalletCreditService::TRANSACTION_TYPE)
            ->whereIn('wallet_id', Wallet::where('owner_type', 'field_agent')->pluck('id'))
            ->count());

        // The incentive is a separate, admin approved amount.
        $incentive = FieldAgentIncentive::where('centre_registration_id', $approved->id)->first();

        $this->assertNotNull($incentive);
        $this->assertSame('pending', $incentive->approval_status);
    }

    public function test_the_credit_is_idempotent(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent);

        $approved = app(CentreOnboardingService::class)->approve($registration, $admin->id);

        $partner = Partner::findOrFail($approved->partner_id);

        $wallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'main')
            ->firstOrFail();

        // A second approval and a manual retry must not credit twice.
        app(CentreOnboardingService::class)->approve($approved->fresh(), $admin->id);
        app(PartnerWalletCreditService::class)->creditApplicationFee($approved->fresh(), $admin->id);

        $this->assertSame('2000.00', number_format((float) $wallet->fresh()->balance, 2, '.', ''));
        $this->assertSame(1, WalletTransaction::where('wallet_id', $wallet->id)->count());
    }

    public function test_a_rejected_application_is_never_credited(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent);

        $rejected = app(CentreOnboardingService::class)->reject($registration, 'KYC could not be verified', $admin->id);

        $this->assertSame(CentreRegistration::STATUS_REJECTED, $rejected->status);
        $this->assertSame(CentreRegistration::CREDIT_NOT_ELIGIBLE, $rejected->wallet_credit_status);
        $this->assertNull($rejected->partner_id);

        $this->assertSame(0, WalletTransaction::count());
    }

    public function test_a_tampered_payment_signature_is_rejected(): void
    {
        $agent = $this->fieldAgent();

        $registration = $this->registration($agent, [
            'status' => CentreRegistration::STATUS_PAYMENT_PENDING,
            'payment_status' => CentreRegistration::PAYMENT_PENDING,
        ]);

        $order = PaymentOrder::create([
            'order_no' => 'SS-OBP-TEST-0001',
            'centre_registration_id' => $registration->id,
            'amount' => '2000.00',
            'currency' => 'INR',
            'gateway' => 'razorpay',
            'status' => 'created',
            'gateway_order_id' => 'order_SS-OBP-TEST-0001',
        ]);

        try {
            app(OnboardingPaymentService::class)->verifyCallback([
                'razorpay_order_id' => $order->gateway_order_id,
                'razorpay_payment_id' => 'pay_test_bad',
                'razorpay_signature' => 'deadbeef',
            ]);

            $this->fail('A tampered signature must never be accepted.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('signature', strtolower($e->getMessage()));
        }

        $this->assertSame(CentreRegistration::PAYMENT_PENDING, $registration->fresh()->payment_status);
        $this->assertSame(0, PaymentTransaction::count());
    }

    public function test_a_verified_payment_can_be_replayed_without_double_counting(): void
    {
        $agent = $this->fieldAgent();

        $registration = $this->registration($agent, [
            'status' => CentreRegistration::STATUS_PAYMENT_PENDING,
            'payment_status' => CentreRegistration::PAYMENT_PENDING,
        ]);

        $order = PaymentOrder::create([
            'order_no' => 'SS-OBP-TEST-0002',
            'centre_registration_id' => $registration->id,
            'amount' => '2000.00',
            'currency' => 'INR',
            'gateway' => 'razorpay',
            'status' => 'created',
            'gateway_order_id' => 'order_SS-OBP-TEST-0002',
        ]);

        $signature = hash_hmac('sha256', $order->gateway_order_id.'|pay_test_good', 'setuserve_test_secret_key');

        $payload = [
            'razorpay_order_id' => $order->gateway_order_id,
            'razorpay_payment_id' => 'pay_test_good',
            'razorpay_signature' => $signature,
        ];

        $service = app(OnboardingPaymentService::class);

        $service->verifyCallback($payload);
        $service->verifyCallback($payload);

        $this->assertSame(1, PaymentTransaction::count());
        $this->assertSame(CentreRegistration::PAYMENT_SUCCESS, $registration->fresh()->payment_status);
        $this->assertSame(CentreRegistration::STATUS_UNDER_REVIEW, $registration->fresh()->status);
    }

    public function test_the_partner_only_ever_owns_a_main_wallet_credit(): void
    {
        $agent = $this->fieldAgent();
        $admin = $this->adminUser();

        $registration = $this->registration($agent);

        $approved = app(CentreOnboardingService::class)->approve($registration, $admin->id);

        $partner = Partner::findOrFail($approved->partner_id);

        $credits = WalletTransaction::where('type', PartnerWalletCreditService::TRANSACTION_TYPE)->get();

        $this->assertCount(1, $credits);
        $this->assertSame($partner->id, $credits->first()->wallet->owner_id);
        $this->assertSame('partner', $credits->first()->wallet->owner_type);
        $this->assertSame('main', $credits->first()->wallet->wallet_type);
    }
}
