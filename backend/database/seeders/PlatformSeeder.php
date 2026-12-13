<?php

namespace Database\Seeders;

use App\Models\ApplicationStatus;
use App\Models\FormField;
use App\Models\FormSection;
use App\Models\FormVersion;
use App\Models\ApplicationForm;
use App\Models\Service;
use App\Models\StatusTransition;
use App\Models\SystemSetting;
use App\Models\WebsiteSetting;
use App\Support\AiSettings;
use App\Support\PaymentSettings;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PlatformSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedStatuses();
        $this->seedForms();
        $this->seedSettings();
        $this->seedPaymentSettings();
        $this->seedAiSettings();
        $this->seedWebsiteContent();
    }

    private function seedStatuses(): void
    {
        $statuses = [
            ['NEW', 'New', 1, false],
            ['SUBMITTED', 'Submitted', 2, false],
            ['UNDER_REVIEW', 'Under Review', 3, false],
            ['DOCUMENT_REQUIRED', 'Document Required', 4, false],
            ['DOCUMENT_VERIFICATION', 'Document Verification', 5, false],
            ['APPROVED', 'Approved', 6, false],
            ['IN_PROCESS', 'In Process', 7, false],
            ['DISBURSED', 'Disbursed', 8, false],
            ['COMPLETED', 'Completed', 9, true],
            ['REJECTED', 'Rejected', 10, true],
            ['ON_HOLD', 'On Hold', 11, false],
            ['CANCELLED', 'Cancelled', 12, true],
        ];

        foreach ($statuses as [$code, $label, $order, $terminal]) {
            ApplicationStatus::updateOrCreate(
                ['code' => $code],
                ['label' => $label, 'sort_order' => $order, 'is_terminal' => $terminal, 'is_active' => true],
            );
        }

        $transitions = [
            ['NEW', 'SUBMITTED'], ['NEW', 'UNDER_REVIEW'], ['NEW', 'ON_HOLD'], ['NEW', 'CANCELLED'],
            ['SUBMITTED', 'UNDER_REVIEW'], ['SUBMITTED', 'DOCUMENT_REQUIRED'], ['SUBMITTED', 'ON_HOLD'],
            ['UNDER_REVIEW', 'DOCUMENT_REQUIRED'], ['UNDER_REVIEW', 'DOCUMENT_VERIFICATION'],
            ['UNDER_REVIEW', 'APPROVED'], ['UNDER_REVIEW', 'REJECTED'], ['UNDER_REVIEW', 'ON_HOLD'],
            ['DOCUMENT_REQUIRED', 'DOCUMENT_VERIFICATION'], ['DOCUMENT_REQUIRED', 'CANCELLED'],
            ['DOCUMENT_VERIFICATION', 'APPROVED'], ['DOCUMENT_VERIFICATION', 'REJECTED'],
            ['DOCUMENT_VERIFICATION', 'DOCUMENT_REQUIRED'],
            ['APPROVED', 'IN_PROCESS'], ['APPROVED', 'DISBURSED'], ['APPROVED', 'ON_HOLD'],
            ['IN_PROCESS', 'DISBURSED'], ['IN_PROCESS', 'COMPLETED'], ['IN_PROCESS', 'ON_HOLD'],
            ['DISBURSED', 'COMPLETED'], ['DISBURSED', 'IN_PROCESS'],
            ['ON_HOLD', 'UNDER_REVIEW'], ['ON_HOLD', 'IN_PROCESS'], ['ON_HOLD', 'CANCELLED'], ['ON_HOLD', 'REJECTED'],
        ];

        foreach ($transitions as [$from, $to]) {
            StatusTransition::updateOrCreate(
                ['from_status_id' => ApplicationStatus::where('code', $from)->value('id'),
                 'to_status_id' => ApplicationStatus::where('code', $to)->value('id')],
                ['is_active' => true],
            );
        }
    }

    private function seedForms(): void
    {
        $service = Service::where('slug', 'personal-loan')->first();

        if (! $service) {
            return;
        }

        $form = ApplicationForm::updateOrCreate(
            ['slug' => 'personal-loan-application'],
            [
                'service_id' => $service->id,
                'title' => 'Personal Loan Application',
                'description' => 'Apply for a personal loan through a SetuServe partner centre.',
                'instructions' => 'Provide accurate personal and income details, and upload legible PAN and Aadhaar documents.',
                'status' => 'published',
                'current_version' => 1,
                'generated_by' => 'manual',
            ],
        );

        $version = FormVersion::updateOrCreate(
            ['application_form_id' => $form->id, 'version' => 1],
            ['status' => 'published', 'published_at' => now()],
        );

        if ($version->sections()->exists()) {
            return;
        }

        $sections = [
            [
                'title' => 'Applicant Details',
                'description' => 'Basic identity and contact information.',
                'fields' => [
                    ['Applicant Name', 'applicant_name', 'short_text', true, false, false, 'As printed on your PAN card'],
                    ['Mobile Number', 'mobile', 'mobile', true, false, false, '10 digit mobile number'],
                    ['Email Address', 'email', 'email', false, false, false, null],
                    ['Date of Birth', 'date_of_birth', 'date', true, false, false, null],
                    ['PAN Number', 'pan_number', 'pan', true, false, false, 'Format: ABCDE1234F'],
                ],
            ],
            [
                'title' => 'Employment and Income',
                'description' => 'Your occupation and income details.',
                'fields' => [
                    ['Occupation', 'occupation', 'dropdown', true, false, false, null],
                    ['Monthly Income', 'monthly_income', 'number', true, false, false, null],
                    ['Employer or Business Name', 'employer_name', 'short_text', false, false, false, null],
                ],
            ],
            [
                'title' => 'Address',
                'description' => 'Your current residential address.',
                'fields' => [
                    ['Address Line 1', 'address_line_1', 'short_text', true, false, false, null],
                    ['City', 'city', 'short_text', true, false, false, null],
                    ['State', 'state', 'dropdown', true, false, false, null],
                    ['District', 'district', 'dropdown', true, false, false, null],
                    ['Pincode', 'pincode', 'pincode', true, false, false, '6 digit pincode'],
                ],
            ],
            [
                'title' => 'Bank Details',
                'description' => 'Account used for disbursement and repayment.',
                'fields' => [
                    ['Bank Name', 'bank_name', 'short_text', true, false, false, null],
                    ['Account Number', 'bank_account_number', 'bank_details', true, false, false, null],
                    ['Account Holder Name', 'bank_account_name', 'short_text', true, false, false, null],
                    ['IFSC Code', 'bank_ifsc', 'short_text', true, false, false, null],
                ],
            ],
            [
                'title' => 'Documents',
                'description' => 'Upload clear, legible copies.',
                'fields' => [
                    ['PAN Card', 'pan_document', 'file_upload', true, true, false, null],
                    ['Aadhaar Document', 'aadhaar_document', 'file_upload', true, true, false, null],
                    ['Income Proof', 'income_proof_document', 'file_upload', false, true, false, null],
                    ['Address Proof', 'address_proof_document', 'file_upload', false, true, false, null],
                ],
            ],
            [
                'title' => 'Declaration',
                'description' => 'Applicant declaration and consent.',
                'fields' => [
                    ['I declare that the information provided is true and I authorise SetuServe to verify the uploaded documents.', 'declaration', 'declaration', true, false, true, null],
                    ['Signature', 'signature', 'signature', true, false, true, null],
                ],
            ],
        ];

        foreach ($sections as $sectionIndex => $section) {
            $sectionModel = FormSection::create([
                'form_version_id' => $version->id,
                'title' => $section['title'],
                'description' => $section['description'],
                'sort_order' => $sectionIndex,
            ]);

            foreach ($section['fields'] as $fieldIndex => $field) {
                FormField::create([
                    'form_section_id' => $sectionModel->id,
                    'label' => $field[0],
                    'name' => Str::snake($field[1]),
                    'field_type' => $field[2],
                    'is_required' => $field[3],
                    'is_document_upload' => $field[4],
                    'is_declaration' => $field[5],
                    'help_text' => $field[6],
                    'sort_order' => $fieldIndex,
                ]);
            }
        }
    }

    private function seedSettings(): void
    {
        $settings = [
            ['general', 'platform_name', 'SetuServe', 'string'],
            ['general', 'company_name', 'ScoreCare Solutions OPC Private Limited', 'string'],
            ['general', 'support_email', 'support@setuserve.in', 'string'],
            ['general', 'support_phone', '+91 00000 00000', 'string'],
            ['general', 'support_address', 'India', 'string'],
            ['general', 'default_currency', 'INR', 'string'],
            ['application', 'application_id_prefix', 'SS-APP', 'string'],
            ['application', 'partner_id_prefix', 'SS-PTR', 'string'],
            ['application', 'customer_id_prefix', 'SS-CUS', 'string'],
            ['application', 'commission_id_prefix', 'SS-CMN', 'string'],
            ['wallet', 'minimum_recharge', '100', 'string'],
            ['wallet', 'maximum_recharge', '500000', 'string'],
            ['wallet', 'minimum_payout', '500', 'string'],
            ['wallet', 'currency', 'INR', 'string'],
            ['commission', 'loan_basis', 'verified_actual_disbursement', 'string'],
            ['commission', 'service_basis', 'paid_service_charge', 'string'],
            ['commission', 'default_approval_required', 'true', 'boolean'],
            ['payment', 'gateway', 'razorpay', 'string'],
            ['payment', 'razorpay_key_id', '', 'string'],
            ['payment', 'razorpay_key_secret', '', 'string'],
            ['payment', 'webhook_secret', '', 'string'],
            ['sms', 'provider', 'none', 'string'],
            ['sms', 'api_key', '', 'string'],
            ['sms', 'sender_id', 'SETUSRV', 'string'],
            ['email', 'driver', 'log', 'string'],
            ['email', 'from_address', 'support@setuserve.in', 'string'],
            ['whatsapp', 'enabled', 'false', 'boolean'],
            ['whatsapp', 'phone_number_id', '', 'string'],
            ['whatsapp', 'provider_endpoint', '', 'string'],
            ['whatsapp', 'provider_token', '', 'string'],
            ['whatsapp', 'sender', '', 'string'],
        ];

        foreach ($settings as [$group, $key, $value, $type]) {
            SystemSetting::updateOrCreate(
                ['key' => $key],
                ['group' => $group, 'value' => $value, 'type' => $type,
                    'is_secret' => $this->isSecretSetting($group, $key)],
            );
        }
    }

    /**
     * Credentials are stored masked and are never returned to the browser.
     */
    private function isSecretSetting(string $group, string $key): bool
    {
        if (in_array($key, ['razorpay_key_secret', 'webhook_secret', 'provider_token'], true)) {
            return true;
        }

        if ($group === 'sms' && in_array($key, ['api_key'], true)) {
            return true;
        }

        if ($group === 'ai' && $key === 'openrouter_api_key') {
            return true;
        }

        return false;
    }

    private function seedPaymentSettings(): void
    {
        PaymentSettings::seedDefaults();
    }

    /**
     * AI form proposal settings (OpenRouter credentials and model).
     */
    private function seedAiSettings(): void
    {
        AiSettings::seedDefaults();
    }

    private function seedWebsiteContent(): void
    {
        $settings = [
            ['site', 'site.name', 'SetuServe'],
            ['site', 'site.tagline', 'Connecting Services. Empowering Businesses.'],
            ['site', 'site.company', 'ScoreCare Solutions OPC Private Limited'],
            ['contact', 'contact.email', 'support@setuserve.in'],
            ['contact', 'contact.phone', '+91 00000 00000'],
            ['contact', 'contact.address', 'India'],
            ['hero', 'hero.headline', 'One platform for every digital service your customers need'],
            ['hero', 'hero.subheadline', 'Join a PAN-India partner network and deliver credit, loan, tax, GST and registration services with a full digital workflow.'],
            ['faq', 'faqs', json_encode([
                ['question' => 'How do I become a SetuServe partner?', 'answer' => 'Register as a partner, submit your centre details and KYC documents, and our team will review and activate your Partner ID.'],
                ['question' => 'How is my commission calculated?', 'answer' => 'Loan commission is calculated on the verified amount actually disbursed. For other services it is calculated on the service charge you paid once the application is completed.'],
                ['question' => 'Do I need to keep money in my wallet?', 'answer' => 'Yes. The partner service charge for each application is deducted from your prepaid Main Wallet. You can recharge by UPI, card or net banking.'],
                ['question' => 'How do customers track their application?', 'answer' => 'Customers enter their application ID and registered mobile number on the Track Service page to see the current status and pending requirements.'],
            ], JSON_UNESCAPED_SLASHES)],
            ['testimonials', 'testimonials', json_encode([
                ['quote' => 'The application flow is clear and my centre can submit a case in minutes.', 'name' => 'Partner Operations Lead', 'designation' => 'Banking Point Owner', 'city' => 'Nagpur'],
            ], JSON_UNESCAPED_SLASHES)],
        ];

        foreach ($settings as [$group, $key, $value]) {
            WebsiteSetting::updateOrCreate(
                ['key' => $key],
                ['group' => $group, 'value' => $value, 'type' => str_ends_with($key, 's') ? 'json' : 'string'],
            );
        }
    }
}
