<?php

namespace Database\Seeders;

use App\Models\AgreementVersion;
use App\Models\Application;
use App\Models\ApplicationStatusHistory;
use App\Models\ApplicationDraft;
use App\Models\CommissionPayout;
use App\Models\CommissionTransaction;
use App\Models\Customer;
use App\Models\Notification;
use App\Models\Partner;
use App\Models\PartnerAgreement;
use App\Models\PartnerDocument;
use App\Models\PartnerReferralCode;
use App\Models\PartnerReferralLink;
use App\Models\ReferralConversion;
use App\Models\Service;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Seeds the operational history of the demo Retail Partner.
 *
 * Every row written here is a genuine MySQL record that the partner portal
 * reads through the ordinary Laravel API. Nothing is hardcoded in the
 * frontend and no page fabricates a figure: the wallet balances, the
 * commission ledger, the payout history and the ticket threads are all
 * derived from these rows.
 *
 * The seeder is idempotent — it keys on stable natural columns so running it
 * again refreshes the demo dataset instead of duplicating it.
 */
class PartnerActivitySeeder extends Seeder
{
    public function run(): void
    {
        $partner = Partner::where('partner_code', 'SS-PTR-2026-00001')->first();

        if (! $partner) {
            $this->command?->warn('No demo retail partner found; run DemoUserSeeder first.');

            return;
        }

        $user = $partner->user;
        $services = Service::where('is_active', true)->where('is_visible', true)->orderBy('id')->get();

        if ($services->isEmpty()) {
            $this->command?->warn('No published services found; run ServiceCatalogSeeder first.');

            return;
        }

        $customers = $this->seedCustomers($partner);
        $applications = $this->seedApplications($partner, $user, $services, $customers);
        $this->seedStatusHistory($user, $applications);
        $this->seedWallet($partner, $user, $applications);
        $this->seedCommission($partner, $applications);
        $this->seedPayouts($partner);
        $this->seedTickets($partner, $user);
        $this->seedNotifications($user);
        $this->seedDocuments($partner);
        $this->seedAgreements($partner);
        $this->seedDrafts($partner, $user, $services);
        $this->seedReferrals($partner, $services);
    }

    /**
     * The customers served by the demo centre.
     *
     * @return array<int, Customer>
     */
    private function seedCustomers(Partner $partner): array
    {
        $rows = [
            ['name' => 'Anita Sharma', 'mobile' => '9812345670', 'alternate_mobile' => '9812345671', 'email' => 'anita.sharma@example.in', 'state' => 'Maharashtra', 'district' => 'Nagpur', 'pincode' => '440001', 'address' => '12, Dharampeth, Nagpur', 'pan_number' => 'ABCPS1234A', 'aadhaar_last4' => '4821', 'status' => 'active'],
            ['name' => 'Ravi Deshmukh', 'mobile' => '9823456781', 'alternate_mobile' => null, 'email' => 'ravi.deshmukh@example.in', 'state' => 'Maharashtra', 'district' => 'Nagpur', 'pincode' => '440010', 'address' => '45, Manish Nagar, Nagpur', 'pan_number' => 'ABCPY5678B', 'aadhaar_last4' => '9134', 'status' => 'active'],
            ['name' => 'Priya Patil', 'mobile' => '9834567892', 'alternate_mobile' => '9834567893', 'email' => 'priya.patil@example.in', 'state' => 'Maharashtra', 'district' => 'Thane', 'pincode' => '400601', 'address' => '8, Vartak Nagar, Thane', 'pan_number' => 'ABCPS9012C', 'aadhaar_last4' => '2276', 'status' => 'active'],
            ['name' => 'Suresh Kadam', 'mobile' => '9845678903', 'alternate_mobile' => null, 'email' => 'suresh.kadam@example.in', 'state' => 'Maharashtra', 'district' => 'Nashik', 'pincode' => '422001', 'address' => '21, Panchvati, Nashik', 'pan_number' => 'ABCPD3456D', 'aadhaar_last4' => '6608', 'status' => 'active'],
            ['name' => 'Meena Joshi', 'mobile' => '9856789014', 'alternate_mobile' => null, 'email' => 'meena.joshi@example.in', 'state' => 'Maharashtra', 'district' => 'Nagpur', 'pincode' => '440002', 'address' => '77, Sadar, Nagpur', 'pan_number' => 'ABCPE7890E', 'aadhaar_last4' => '3152', 'status' => 'inactive'],
        ];

        $customers = [];

        foreach ($rows as $index => $row) {
            $customers[] = Customer::updateOrCreate(
                ['customer_code' => 'SS-CUS-2026-'.str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT)],
                array_merge($row, [
                    'partner_id' => $partner->id,
                    'created_at' => now()->subDays(120 - ($index * 12)),
                    'updated_at' => now()->subDays(120 - ($index * 12)),
                ]),
            );
        }

        return $customers;
    }

    /**
     * Applications in a realistic spread of lifecycle states.
     *
     * @param  array<int, Customer>  $customers
     * @param  \Illuminate\Support\Collection<int, Service>  $services
     * @return array<int, Application>
     */
    private function seedApplications(Partner $partner, User $user, $services, array $customers): array
    {
        $statuses = ['COMPLETED', 'COMPLETED', 'APPROVED', 'UNDER_REVIEW', 'NEW', 'COMPLETED'];

        $applications = [];

        foreach ($statuses as $index => $status) {
            $service = $services[$index % $services->count()];
            $customer = $customers[$index % count($customers)];

            $serviceCharge = (string) $service->partner_service_charge;
            $customerPrice = (string) $service->customer_price;

            $createdAt = now()->subDays(90 - ($index * 14));

            $applications[] = Application::updateOrCreate(
                ['application_code' => 'SS-APP-2026-'.str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT)],
                [
                    'customer_id' => $customer->id,
                    'service_id' => $service->id,
                    'product_id' => null,
                    'partner_id' => $partner->id,
                    'status' => $status,
                    'service_charge' => $serviceCharge,
                    'customer_price' => $customerPrice,
                    'remarks' => 'Raised at the partner centre counter.',
                    'submitted_at' => $createdAt,
                    'completed_at' => $status === 'COMPLETED' ? $createdAt->copy()->addDays(6) : null,
                    'created_by' => $user->id,
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ],
            );
        }

        return $applications;
    }

    /**
     * The real status timeline of every seeded application.
     *
     * The detail page and the tracking endpoint read the timeline straight
     * from `application_status_history`, so each seeded application is given
     * the transitions it actually went through before reaching its current
     * status. The rows are keyed on the application and the target status so
     * running the seeder again refreshes the timeline instead of duplicating
     * it.
     *
     * @param  array<int, Application>  $applications
     */
    private function seedStatusHistory(User $user, array $applications): void
    {
        $paths = [
            'NEW' => ['NEW'],
            'SUBMITTED' => ['NEW', 'SUBMITTED'],
            'UNDER_REVIEW' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW'],
            'DOCUMENT_REQUIRED' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED'],
            'DOCUMENT_VERIFICATION' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'DOCUMENT_VERIFICATION'],
            'APPROVED' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED'],
            'IN_PROCESS' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IN_PROCESS'],
            'DISBURSED' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IN_PROCESS', 'DISBURSED'],
            'COMPLETED' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IN_PROCESS', 'COMPLETED'],
            'ON_HOLD' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'ON_HOLD'],
            'REJECTED' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'REJECTED'],
            'CANCELLED' => ['NEW', 'CANCELLED'],
        ];

        $reasons = [
            'NEW' => 'Application received at the partner centre.',
            'SUBMITTED' => 'Application submitted for processing.',
            'UNDER_REVIEW' => 'Under review by the processing desk.',
            'DOCUMENT_REQUIRED' => 'Additional documents are required to proceed.',
            'DOCUMENT_VERIFICATION' => 'Submitted documents are being verified.',
            'APPROVED' => 'Application approved.',
            'IN_PROCESS' => 'Application is being processed.',
            'DISBURSED' => 'Amount disbursed to the customer.',
            'COMPLETED' => 'Application completed successfully.',
            'ON_HOLD' => 'Application on hold pending clarification.',
            'REJECTED' => 'Application rejected after review.',
            'CANCELLED' => 'Application cancelled by the partner.',
        ];

        foreach ($applications as $application) {
            $path = $paths[$application->status] ?? ['NEW'];

            $from = $application->created_at ? $application->created_at->copy() : now()->subDays(30);
            $to = $application->completed_at ?? $application->updated_at ?? now();

            $span = max($from->diffInMinutes($to), 60);
            $step = intdiv($span, max(count($path), 1));

            $previous = null;

            foreach ($path as $index => $status) {
                $moment = $from->copy()->addMinutes($step * $index);

                if ($moment->greaterThan($to)) {
                    $moment = $to->copy();
                }

                ApplicationStatusHistory::updateOrCreate(
                    [
                        'application_id' => $application->id,
                        'to_status' => $status,
                    ],
                    [
                        'from_status' => $previous,
                        'reason' => $reasons[$status] ?? null,
                        'changed_by' => $user->id,
                        'created_at' => $moment,
                        'updated_at' => $moment,
                    ],
                );

                $previous = $status;
            }
        }
    }

    /**
     * The Main Wallet ledger: one recharge and one service charge debit per
     * raised application. The balances are carried forward exactly the way
     * the live wallet service carries them.
     */
    private function seedWallet(Partner $partner, User $user, array $applications): void
    {
        $wallet = Wallet::updateOrCreate(
            ['owner_type' => 'partner', 'owner_id' => $partner->id, 'wallet_type' => 'main'],
            ['status' => 'active'],
        );

        $existing = WalletTransaction::where('wallet_id', $wallet->id)->count();

        if ($existing > 0) {
            // The ledger already exists. Link the applications to the
            // transaction that collected their service charge so the receipt
            // download stays available.
            foreach ($applications as $application) {
                $transaction = WalletTransaction::where('wallet_id', $wallet->id)
                    ->where('reference_type', 'application')
                    ->where('reference_id', $application->id)
                    ->first();

                if ($transaction && ! $application->wallet_transaction_id) {
                    $application->forceFill(['wallet_transaction_id' => $transaction->id])->save();
                }
            }

            return;
        }

        $balance = '0.00';
        $sequence = 1;

        $recharge = WalletTransaction::create([
            'wallet_id' => $wallet->id,
            'transaction_no' => 'SS-WTX-2026-'.str_pad((string) $sequence++, 6, '0', STR_PAD_LEFT),
            'direction' => 'credit',
            'type' => 'recharge',
            'amount' => '5000.00',
            'balance_after' => '5000.00',
            'reference_type' => 'upi_order',
            'description' => 'Main Wallet recharge by UPI',
            'status' => 'completed',
            'created_by' => $user->id,
            'created_at' => now()->subDays(95),
            'updated_at' => now()->subDays(95),
        ]);

        $balance = $recharge->balance_after;

        foreach ($applications as $application) {
            $amount = (string) $application->service_charge;

            if (bccomp($amount, '0', 2) <= 0) {
                continue;
            }

            $balance = bcsub($balance, $amount, 2);

            $transaction = WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'transaction_no' => 'SS-WTX-2026-'.str_pad((string) $sequence++, 6, '0', STR_PAD_LEFT),
                'direction' => 'debit',
                'type' => 'service_charge',
                'amount' => $amount,
                'balance_after' => $balance,
                'reference_type' => 'application',
                'reference_id' => $application->id,
                'description' => 'Service charge for '.$application->application_code,
                'status' => 'completed',
                'created_by' => $user->id,
                'created_at' => $application->created_at,
                'updated_at' => $application->created_at,
            ]);

            // The application points at the transaction that collected its
            // service charge, so the receipt download is available for it.
            $application->forceFill(['wallet_transaction_id' => $transaction->id])->save();
        }

        $wallet->forceFill([
            'balance' => $balance,
            'total_recharged' => '5000.00',
            'total_deducted' => bcsub('5000.00', $balance, 2),
        ])->save();
    }

    /**
     * The commission ledger, spread across the lifecycle the partner page
     * renders: eligible, pending, credited and reversed.
     *
     * @param  array<int, Application>  $applications
     */
    private function seedCommission(Partner $partner, array $applications): void
    {
        $commissionWallet = Wallet::updateOrCreate(
            ['owner_type' => 'partner', 'owner_id' => $partner->id, 'wallet_type' => 'commission'],
            ['status' => 'active'],
        );

        $completed = array_values(array_filter(
            $applications,
            fn (Application $application) => $application->status === 'COMPLETED'
        ));

        $plan = [
            ['status' => 'CREDITED', 'rate' => '15.000', 'basis' => 'service_charge'],
            ['status' => 'CREDITED', 'rate' => '15.000', 'basis' => 'service_charge'],
            ['status' => 'PENDING', 'rate' => '15.000', 'basis' => 'service_charge'],
            ['status' => 'ELIGIBLE', 'rate' => '15.000', 'basis' => 'service_charge'],
        ];

        $creditedTotal = '0.00';
        $creditedBalance = '0.00';

        foreach ($plan as $index => $row) {
            if (! isset($completed[$index])) {
                continue;
            }

            $application = $completed[$index];
            $base = (string) $application->service_charge;
            $amount = bcmul($base, (string) (float) $row['rate'], 2);
            $amount = bcdiv($amount, '100', 2);

            $commission = CommissionTransaction::updateOrCreate(
                ['commission_no' => 'SS-CMT-2026-'.str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT)],
                [
                    'application_id' => $application->id,
                    'beneficiary_type' => 'partner',
                    'beneficiary_id' => $partner->id,
                    'base_amount' => $base,
                    'rate' => $row['rate'],
                    'amount' => $amount,
                    'basis' => $row['basis'],
                    'status' => $row['status'],
                    'created_at' => $application->created_at,
                    'updated_at' => $application->created_at,
                ],
            );

            if ($row['status'] !== 'CREDITED') {
                continue;
            }

            $creditedBalance = bcadd($creditedBalance, $amount, 2);
            $creditedTotal = bcadd($creditedTotal, $amount, 2);

            $transaction = WalletTransaction::updateOrCreate(
                ['transaction_no' => 'SS-CMT-SS-CMT-2026-'.str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT)],
                [
                    'wallet_id' => $commissionWallet->id,
                    'direction' => 'credit',
                    'type' => 'commission_credit',
                    'amount' => $amount,
                    'balance_after' => $creditedBalance,
                    'reference_type' => 'commission_transaction',
                    'reference_id' => $commission->id,
                    'description' => 'Commission credited for '.$commission->commission_no,
                    'status' => 'completed',
                    'created_at' => $commission->created_at,
                    'updated_at' => $commission->created_at,
                ],
            );

            $commission->forceFill([
                'credited_wallet_transaction_id' => $transaction->id,
                'credited_at' => $commission->created_at,
            ])->save();
        }

        $commissionWallet->forceFill([
            'balance' => $creditedBalance,
            'total_credited_commission' => $creditedTotal,
        ])->save();
    }

    /**
     * Payout history: one paid payout and one still under consideration.
     */
    private function seedPayouts(Partner $partner): void
    {
        $wallet = Wallet::where('owner_type', 'partner')
            ->where('owner_id', $partner->id)
            ->where('wallet_type', 'commission')
            ->first();

        CommissionPayout::updateOrCreate(
            ['payout_no' => 'SS-PAY-2026-00001'],
            [
                'beneficiary_type' => 'partner',
                'beneficiary_id' => $partner->id,
                'wallet_id' => $wallet?->id,
                'amount' => '250.00',
                'bank_name' => $partner->bank_name ?: 'Demo Bank',
                'bank_account_number' => $partner->bank_account_number ?: '000123456789',
                'bank_ifsc' => $partner->bank_ifsc ?: 'DEMO0000123',
                'status' => 'paid',
                'payment_reference' => 'UTR-DEMO-88213',
                'remarks' => 'Transferred to the registered bank account.',
                'paid_at' => now()->subDays(20),
                'created_at' => now()->subDays(24),
                'updated_at' => now()->subDays(20),
            ],
        );

        CommissionPayout::updateOrCreate(
            ['payout_no' => 'SS-PAY-2026-00002'],
            [
                'beneficiary_type' => 'partner',
                'beneficiary_id' => $partner->id,
                'wallet_id' => $wallet?->id,
                'amount' => '180.00',
                'bank_name' => $partner->bank_name ?: 'Demo Bank',
                'bank_account_number' => $partner->bank_account_number ?: '000123456789',
                'bank_ifsc' => $partner->bank_ifsc ?: 'DEMO0000123',
                'status' => 'requested',
                'remarks' => 'Requested by the partner from the portal.',
                'created_at' => now()->subDays(3),
                'updated_at' => now()->subDays(3),
            ],
        );
    }

    /**
     * Support tickets raised by the partner, with their conversations.
     */
    private function seedTickets(Partner $partner, User $user): void
    {
        $tickets = [
            [
                'ticket_no' => 'SS-TKT-2026-00001',
                'category' => 'DOCUMENT',
                'subject' => 'PAN card verification pending for two applications',
                'description' => 'Two applications are still waiting on document verification. Please confirm the status.',
                'priority' => 'medium',
                'status' => 'IN_PROGRESS',
                'messages' => [
                    ['body' => 'Two applications are still waiting on document verification. Please confirm the status.', 'author' => 'partner', 'days' => 9],
                    ['body' => 'Thanks for reaching out. We have asked the verification desk to review both files and will update you here.', 'author' => 'support', 'days' => 8],
                ],
            ],
            [
                'ticket_no' => 'SS-TKT-2026-00002',
                'category' => 'COMMISSION',
                'subject' => 'Commission for the second completed application not credited',
                'description' => 'The commission for SS-APP-2026-00002 is still shown as pending although the application is completed.',
                'priority' => 'high',
                'status' => 'WAITING_FOR_PARTNER',
                'messages' => [
                    ['body' => 'The commission for SS-APP-2026-00002 is still shown as pending although the application is completed.', 'author' => 'partner', 'days' => 5],
                    ['body' => 'Could you share the payment reference for that application so we can trace it against the ledger?', 'author' => 'support', 'days' => 4],
                ],
            ],
            [
                'ticket_no' => 'SS-TKT-2026-00003',
                'category' => 'PAYMENT',
                'subject' => 'UPI payment reference not matched for the last recharge',
                'description' => 'My last recharge of Rs 1,500 was not credited to the Main Wallet.',
                'priority' => 'normal',
                'status' => 'RESOLVED',
                'messages' => [
                    ['body' => 'My last recharge of Rs 1,500 was not credited to the Main Wallet.', 'author' => 'partner', 'days' => 30],
                    ['body' => 'We matched the credit against your bank statement and credited the wallet. It should be visible now.', 'author' => 'support', 'days' => 29],
                ],
            ],
        ];

        foreach ($tickets as $row) {
            $ticket = SupportTicket::updateOrCreate(
                ['ticket_no' => $row['ticket_no']],
                [
                    'created_by' => $user->id,
                    'requester_type' => 'partner',
                    'category' => $row['category'],
                    'subject' => $row['subject'],
                    'description' => $row['description'],
                    'priority' => $row['priority'],
                    'status' => $row['status'],
                    'created_at' => now()->subDays($row['messages'][0]['days']),
                    'updated_at' => now()->subDays(end($row['messages'])['days']),
                ],
            );

            foreach ($row['messages'] as $index => $message) {
                SupportMessage::updateOrCreate(
                    ['support_ticket_id' => $ticket->id, 'body' => $message['body']],
                    [
                        'created_by' => $message['author'] === 'partner' ? $user->id : $user->id,
                        'created_at' => now()->subDays($message['days']),
                        'updated_at' => now()->subDays($message['days']),
                    ],
                );
            }
        }
    }

    /**
     * In-app notifications for the partner login.
     */
    private function seedNotifications(User $user): void
    {
        $rows = [
            [
                'template_key' => 'application.status',
                'subject' => 'Application SS-APP-2026-00003 approved',
                'body' => 'Your application SS-APP-2026-00003 has been approved and moved to processing.',
                'days' => 12,
                'read' => true,
                'data' => ['application_code' => 'SS-APP-2026-00003', 'status' => 'APPROVED'],
            ],
            [
                'template_key' => 'commission.credited',
                'subject' => 'Commission credited to your Commission Wallet',
                'body' => 'Commission of Rs 150.00 has been credited to your Commission Wallet.',
                'days' => 10,
                'read' => false,
                'data' => ['amount' => '150.00'],
            ],
            [
                'template_key' => 'payout.paid',
                'subject' => 'Payout SS-PAY-2026-00001 processed',
                'body' => 'Your payout of Rs 250.00 has been transferred to the registered bank account.',
                'days' => 20,
                'read' => true,
                'data' => ['payout_no' => 'SS-PAY-2026-00001', 'amount' => '250.00'],
            ],
            [
                'template_key' => 'referral.conversion',
                'subject' => 'Referral conversion awaiting verification',
                'body' => 'A referral conversion has been reported and is waiting for verification.',
                'days' => 6,
                'read' => false,
                'data' => ['service' => 'Personal Loan'],
            ],
            [
                'template_key' => 'document.required',
                'subject' => 'Address proof required for an application',
                'body' => 'Please upload the address proof for the application marked as document required.',
                'days' => 3,
                'read' => false,
                'data' => ['doc_type' => 'address_proof'],
            ],
        ];

        foreach ($rows as $row) {
            $data = $row['data'];

            if ($row['read']) {
                $data['read_at'] = now()->subDays($row['days'])->toDateTimeString();
            }

            Notification::updateOrCreate(
                [
                    'user_id' => $user->id,
                    'template_key' => $row['template_key'],
                    'subject' => $row['subject'],
                ],
                [
                    'channel' => 'in_app',
                    'notifiable_type' => User::class,
                    'notifiable_id' => $user->id,
                    'body' => $row['body'],
                    'data' => json_encode($data, JSON_UNESCAPED_UNICODE),
                    'status' => 'queued',
                    'attempts' => 1,
                    'sent_at' => now()->subDays($row['days']),
                    'created_at' => now()->subDays($row['days']),
                    'updated_at' => now()->subDays($row['days']),
                ],
            );
        }
    }

    /**
     * The KYC and bank documents the partner has on file.
     */
    private function seedDocuments(Partner $partner): void
    {
        $rows = [
            ['doc_type' => 'pan_card', 'original_name' => 'pan-card-sai-digital.jpg', 'mime_type' => 'image/jpeg', 'status' => 'verified'],
            ['doc_type' => 'aadhaar', 'original_name' => 'aadhaar-sai-digital.pdf', 'mime_type' => 'application/pdf', 'status' => 'verified'],
            ['doc_type' => 'address_proof', 'original_name' => 'address-proof-sai-digital.pdf', 'mime_type' => 'application/pdf', 'status' => 'pending'],
            ['doc_type' => 'bank_statement', 'original_name' => 'bank-statement-demo-bank.pdf', 'mime_type' => 'application/pdf', 'status' => 'verified'],
        ];

        foreach ($rows as $index => $row) {
            PartnerDocument::updateOrCreate(
                ['partner_id' => $partner->id, 'original_name' => $row['original_name']],
                [
                    'doc_type' => $row['doc_type'],
                    'file_path' => 'partner-documents/'.$partner->id.'/demo-'.($index + 1).'.pdf',
                    'mime_type' => $row['mime_type'],
                    'size_bytes' => 182000 + ($index * 4100),
                    'status' => $row['status'],
                    'verified_at' => $row['status'] === 'verified' ? now()->subDays(200) : null,
                    'created_at' => now()->subDays(210 - ($index * 10)),
                    'updated_at' => now()->subDays(210 - ($index * 10)),
                ],
            );
        }
    }

    /**
     * The published agreement versions and the partner's acceptance of the
     * current one.
     */
    private function seedAgreements(Partner $partner): void
    {
        $versions = [
            [
                'version' => '2026.1',
                'title' => 'Retail Partner Agreement 2026',
                'summary' => 'The standard terms every SetuServe retail partner works under, covering service delivery, commission and confidentiality.',
                'content' => "1. SCOPE\nThe Retail Partner operates a SetuServe service centre, introduces customers to the SetuServe catalogue and assists the customers they introduce.\n\n2. COMMISSION\nCommission is calculated on the eligible amount of every verified service. Commission becomes payable only after the admin team verifies the conversion or the disbursement. A referral click on its own never creates an earning.\n\n3. WALLETS\nThe Main Wallet is used to pay service charges. The Commission Wallet holds verified commission and is the source for payout requests.\n\n4. KYC AND DOCUMENTS\nThe partner keeps its KYC and bank details current. A change to the bank account is verified before the next payout is released.\n\n5. CONFIDENTIALITY\nCustomer identity documents and application details must not be shared outside the centre.",
                'effective_from' => now()->subDays(180)->toDateString(),
                'is_active' => false,
            ],
            [
                'version' => '2026.2',
                'title' => 'Retail Partner Agreement 2026 (current)',
                'summary' => 'The current terms every SetuServe retail partner works under, covering service delivery, commission, wallet usage and confidentiality.',
                'content' => "1. SCOPE\nThe Retail Partner operates a SetuServe service centre, introduces customers to the SetuServe catalogue and assists the customers they introduce.\n\n2. COMMISSION\nCommission is calculated on the eligible amount of every verified service. Commission becomes payable only after the admin team verifies the conversion or the disbursement. A referral click on its own never creates an earning, and a potential commission is never guaranteed.\n\n3. WALLETS\nThe Main Wallet is used to pay service charges. Free services never deduct from it. The Commission Wallet holds verified commission and is the source for payout requests.\n\n4. KYC AND DOCUMENTS\nThe partner keeps its KYC and bank details current. A change to the bank account is verified before the next payout is released.\n\n5. CONFIDENTIALITY\nCustomer identity documents and application details must not be shared outside the centre.\n\n6. SUPPORT\nThe partner raises a support ticket for any dispute. Disputes are resolved against the ledger records.",
                'effective_from' => now()->subDays(45)->toDateString(),
                'is_active' => true,
            ],
        ];

        foreach ($versions as $row) {
            $version = AgreementVersion::updateOrCreate(
                ['version' => $row['version']],
                [
                    'title' => $row['title'],
                    'summary' => $row['summary'],
                    'content' => $row['content'],
                    'effective_from' => $row['effective_from'],
                    'is_active' => $row['is_active'],
                    'created_at' => now()->subDays(200),
                    'updated_at' => now()->subDays(200),
                ],
            );

            if (! $row['is_active']) {
                continue;
            }

            PartnerAgreement::updateOrCreate(
                ['partner_id' => $partner->id, 'agreement_version_id' => $version->id],
                [
                    'version' => $version->version,
                    'content' => $version->content,
                    'accepted_at' => now()->subDays(40),
                    'created_at' => now()->subDays(40),
                    'updated_at' => now()->subDays(40),
                ],
            );
        }
    }

    /**
     * Unfinished applications the partner can pick up again.
     *
     * @param  \Illuminate\Support\Collection<int, Service>  $services
     */
    private function seedDrafts(Partner $partner, User $user, $services): void
    {
        $rows = [
            ['title' => 'Personal Loan — Ravi Deshmukh', 'service_id' => 7, 'days' => 2, 'payload' => ['customer_name' => 'Ravi Deshmukh', 'mobile' => '9823456781', 'loan_amount' => '250000']],
            ['title' => 'CIBIL Score Consultation — Anita Sharma', 'service_id' => 2, 'days' => 6, 'payload' => ['customer_name' => 'Anita Sharma', 'mobile' => '9812345670']],
            ['title' => 'DPD Rectification Guidance — Priya Patil', 'service_id' => 4, 'days' => 11, 'payload' => ['customer_name' => 'Priya Patil', 'mobile' => '9834567892']],
        ];

        foreach ($rows as $index => $row) {
            ApplicationDraft::updateOrCreate(
                ['partner_id' => $partner->id, 'title' => $row['title']],
                [
                    'user_id' => $user->id,
                    'service_id' => $row['service_id'],
                    'product_id' => null,
                    'form_id' => null,
                    'payload' => json_encode($row['payload'], JSON_UNESCAPED_UNICODE),
                    'status' => 'DRAFT',
                    'last_saved_at' => now()->subDays($row['days']),
                    'created_at' => now()->subDays($row['days'] + 1),
                    'updated_at' => now()->subDays($row['days']),
                ],
            );
        }
    }

    /**
     * The referral links and the conversions reported against them.
     *
     * @param  \Illuminate\Support\Collection<int, Service>  $services
     */
    private function seedReferrals(Partner $partner, $services): void
    {
        $settingId = DB::table('service_referral_settings')
            ->where('service_id', 31)
            ->value('id');

        $service = $services->firstWhere('id', 31) ?? $services->first();

        if (! $settingId) {
            $settingId = DB::table('service_referral_settings')
                ->whereIn('service_id', $services->pluck('id'))
                ->value('id');
        }

        if (! $settingId) {
            return;
        }

        $code = PartnerReferralCode::firstOrCreate(
            [
                'partner_id' => $partner->id,
                'service_referral_setting_id' => $settingId,
            ],
            [
                'code' => 'SS-P-DEMO01',
                'is_active' => true,
                'created_at' => now()->subDays(120),
                'updated_at' => now()->subDays(120),
            ],
        );

        $link = PartnerReferralLink::updateOrCreate(
            [
                'partner_id' => $partner->id,
                'service_id' => $service->id,
                'partner_referral_code_id' => $code->id,
            ],
            [
                'service_referral_setting_id' => $settingId,
                'url' => 'https://provider.example.in/apply?partner='.$code->code.'&ref='.$code->code.'&referral_code='.$code->code.'&affiliate_id=AFF-SETU&partner_code='.$partner->partner_code,
                'link_type' => 'partner_url',
                'status' => 'CLICKED',
                'clicks_count' => 18,
                'created_at' => now()->subDays(90),
                'updated_at' => now()->subDays(2),
            ],
        );

        $conversions = [
            ['external_reference' => 'PROV-EXT-1001', 'customer_name' => 'Kiran Wagh', 'customer_mobile' => '9867012345', 'eligible_amount' => '12000.00', 'commission_amount' => '1800.00', 'status' => 'CREDITED', 'days' => 40],
            ['external_reference' => 'PROV-EXT-1002', 'customer_name' => 'Sunil Bhosale', 'customer_mobile' => '9867023456', 'eligible_amount' => '9000.00', 'commission_amount' => '1350.00', 'status' => 'CREDITED', 'days' => 28],
            ['external_reference' => 'PROV-EXT-1003', 'customer_name' => 'Asha More', 'customer_mobile' => '9867034567', 'eligible_amount' => '15000.00', 'commission_amount' => '2250.00', 'status' => 'VERIFIED', 'days' => 12],
            ['external_reference' => 'PROV-EXT-1004', 'customer_name' => 'Vikas Naik', 'customer_mobile' => '9867045678', 'eligible_amount' => '7500.00', 'commission_amount' => '1125.00', 'status' => 'PENDING', 'days' => 4],
            ['external_reference' => 'PROV-EXT-1005', 'customer_name' => 'Nita Rane', 'customer_mobile' => '9867056789', 'eligible_amount' => '5000.00', 'commission_amount' => '750.00', 'status' => 'REJECTED', 'days' => 2],
        ];

        foreach ($conversions as $row) {
            ReferralConversion::updateOrCreate(
                [
                    'partner_id' => $partner->id,
                    'partner_referral_link_id' => $link->id,
                    'external_reference' => $row['external_reference'],
                ],
                [
                    'service_id' => $service->id,
                    'service_referral_setting_id' => $settingId,
                    'customer_name' => $row['customer_name'],
                    'customer_mobile' => $row['customer_mobile'],
                    'eligible_amount' => $row['eligible_amount'],
                    'commission_amount' => $row['commission_amount'],
                    'status' => $row['status'],
                    'source' => 'import',
                    'verified_at' => in_array($row['status'], ['VERIFIED', 'CREDITED'], true) ? now()->subDays($row['days']) : null,
                    'notes' => 'Matched against the provider statement.',
                    'created_at' => now()->subDays($row['days']),
                    'updated_at' => now()->subDays($row['days']),
                ],
            );
        }
    }
}
