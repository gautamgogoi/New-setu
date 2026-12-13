<?php

namespace App\Support;

/**
 * Deterministic, offline "AI" form proposal generator.
 *
 * There is no external model provider configured, so the proposal is derived
 * from a local keyword rule set. The result is always a DRAFT proposal that
 * an administrator must explicitly review, edit and publish.
 */
class FormAiGenerator
{
    /**
     * @return array{title:string,description:string,instructions:string,sections:array<int,array<string,mixed>>}
     */
    public static function propose(string $prompt): array
    {
        $text = mb_strtolower($prompt);

        if (self::matches($text, ['gst', 'gstin', 'goods and services tax'])) {
            return self::gst($prompt);
        }

        if (self::matches($text, ['itr', 'income tax return', 'tax return', 'assessment year'])) {
            return self::itr($prompt);
        }

        if (self::matches($text, ['cibil', 'credit report', 'credit score', 'credit card'])) {
            return self::cibil($prompt);
        }

        if (self::matches($text, ['loan', 'personal loan', 'business loan', 'home loan', 'emi'])) {
            return self::loan($prompt);
        }

        return self::generic($prompt);
    }

    /**
     * @param  array<int, string>  $keywords
     */
    protected static function matches(string $text, array $keywords): bool
    {
        foreach ($keywords as $keyword) {
            if (str_contains($text, $keyword)) {
                return true;
            }
        }

        return false;
    }

    protected static function title(string $prompt, string $suffix = 'Application Form'): string
    {
        $clean = trim(preg_replace('/\s+/', ' ', $prompt));
        $clean = mb_substr($clean, 0, 90);

        if ($clean === '') {
            $clean = 'Service';
        }

        // Avoid the doubled wording a prompt like "personal loan application
        // form" would otherwise produce.
        $clean = preg_replace(
            '/\s+(application\s+form|application|request\s+form|form)\s*$/i',
            '',
            $clean
        ) ?? $clean;

        $clean = trim($clean);

        if ($clean === '') {
            return $suffix;
        }

        // Only the first letter is capitalised so acronyms in the prompt
        // ("GST", "PAN", "ITR") survive.
        $clean = mb_strtoupper(mb_substr($clean, 0, 1)).mb_substr($clean, 1);

        // A prompt that already reads as a form name keeps its own wording.
        if (stripos($clean, 'form') !== false) {
            return $clean;
        }

        return self::mergeWords($clean, $suffix);
    }

    /**
     * Merge a prompt with a title suffix without repeating shared words.
     *
     * "Business loan" + "Loan Application Form" becomes
     * "Business Loan Application Form", and "GST registration" +
     * "GST Registration Form" becomes "GST Registration Form".
     */
    protected static function mergeWords(string $prompt, string $suffix): string
    {
        $promptWords = preg_split('/\s+/', $prompt) ?: [];
        $suffixWords = preg_split('/\s+/', $suffix) ?: [];

        $lowerPrompt = array_map('mb_strtolower', $promptWords);
        $lowerSuffix = array_map('mb_strtolower', $suffixWords);

        // Find the longest run of trailing prompt words that repeats the
        // leading suffix words.
        $maxOverlap = min(count($promptWords), count($suffixWords));
        $overlap = 0;

        for ($length = $maxOverlap; $length > 0; $length--) {
            $promptSlice = array_slice($lowerPrompt, -$length);
            $suffixSlice = array_slice($lowerSuffix, 0, $length);

            if ($promptSlice === $suffixSlice) {
                $overlap = $length;
                break;
            }
        }

        $head = array_slice($promptWords, 0, count($promptWords) - $overlap);

        // The suffix keeps its own casing, so acronyms stay intact.
        return trim(implode(' ', array_merge($head, $suffixWords)));
    }

    protected static function field(string $label, string $name, string $type, bool $required = false, array $options = [], bool $document = false, bool $declaration = false, ?string $help = null): array
    {
        return [
            'label' => $label,
            'name' => $name,
            'field_type' => $type,
            'is_required' => $required,
            'options' => $options,
            'is_document_upload' => $document,
            'is_declaration' => $declaration,
            'help_text' => $help,
        ];
    }

    protected static function section(string $title, ?string $description, array $fields): array
    {
        return [
            'title' => $title,
            'description' => $description,
            'fields' => $fields,
        ];
    }

    protected static function loan(string $prompt): array
    {
        return [
            'title' => self::title($prompt, 'Loan Application Form'),
            'description' => 'Application form for a loan service. Applicant details collected below are used for eligibility assessment and document verification.',
            'instructions' => 'Please provide accurate details. Upload legible PAN and Aadhaar documents. Declaration at the end is mandatory.',
            'sections' => [
                self::section('Applicant Details', 'Basic identity and contact information of the applicant.', [
                    self::field('Applicant Name', 'applicant_name', 'short_text', true, [], false, false, 'As per PAN card'),
                    self::field('Mobile Number', 'mobile', 'mobile', true, [], false, false, '10 digit mobile number'),
                    self::field('Email', 'email', 'email', false),
                    self::field('PAN Number', 'pan_number', 'pan', true, [], false, false, 'Format: ABCDE1234F'),
                    self::field('Date of Birth', 'date_of_birth', 'date', true),
                    self::field('Gender', 'gender', 'dropdown', true, ['male', 'female', 'other']),
                    self::field('Occupation', 'occupation', 'dropdown', true, ['salaried', 'self_employed', 'business', 'professional', 'homemaker', 'retired', 'other']),
                    self::field('Monthly Income', 'monthly_income', 'number', true),
                    self::field('Existing EMIs', 'existing_emis', 'number', false),
                ]),
                self::section('Address', 'Residential and permanent address of the applicant.', [
                    self::field('Address Line 1', 'address_line_1', 'short_text', true),
                    self::field('City', 'city', 'short_text', true),
                    self::field('State', 'state', 'short_text', true),
                    self::field('District', 'district', 'short_text', true),
                    self::field('Pincode', 'pincode', 'pincode', true, [], false, false, '6 digit pincode'),
                ]),
                self::section('Bank Details', 'Account used for disbursement and repayment.', [
                    self::field('Bank Name', 'bank_name', 'short_text', true),
                    self::field('Account Number', 'bank_account_number', 'short_text', true),
                    self::field('Account Holder Name', 'bank_account_name', 'short_text', true),
                    self::field('IFSC Code', 'bank_ifsc', 'short_text', true),
                ]),
                self::section('Documents', 'Upload the mandatory supporting documents.', [
                    self::field('PAN Card', 'pan_document', 'file_upload', true, [], true),
                    self::field('Aadhaar Document', 'aadhaar_document', 'file_upload', true, [], true),
                    self::field('Income Proof', 'income_proof_document', 'file_upload', false, [], true),
                ]),
                self::section('Declaration', 'Applicant declaration and consent.', [
                    self::field('I hereby declare that the information provided is true and I authorise verification of the uploaded documents.', 'declaration', 'declaration', true, [], false, true),
                ]),
            ],
        ];
    }

    protected static function gst(string $prompt): array
    {
        return [
            'title' => self::title($prompt, 'GST Registration Form'),
            'description' => 'GST registration / amendment application form for a business entity.',
            'instructions' => 'Provide GSTIN and business details exactly as recorded with the GST portal. Upload supporting documents where applicable.',
            'sections' => [
                self::section('Business Details', 'Legal and trade details of the business.', [
                    self::field('Trade Name', 'trade_name', 'short_text', true),
                    self::field('Legal Name', 'legal_name', 'short_text', true),
                    self::field('GSTIN', 'gstin', 'short_text', true, [], false, false, 'Format: 15 characters'),
                    self::field('Business Type', 'business_type', 'dropdown', true, ['proprietorship', 'partnership', 'private_limited', 'public_limited', 'llp', 'huf', 'trust', 'society', 'other']),
                    self::field('Constitution Date', 'constitution_date', 'date', false),
                    self::field('PAN Number', 'pan_number', 'pan', true),
                    self::field('Annual Turnover', 'annual_turnover', 'number', false),
                ]),
                self::section('Registration Address', 'Principal place of business.', [
                    self::field('Address Line 1', 'registration_address_line_1', 'short_text', true),
                    self::field('City', 'registration_city', 'short_text', true),
                    self::field('State', 'registration_state', 'short_text', true),
                    self::field('District', 'registration_district', 'short_text', false),
                    self::field('Pincode', 'registration_pincode', 'pincode', true),
                ]),
                self::section('Documents', 'Supporting documents for registration.', [
                    self::field('GST Registration Certificate', 'gst_certificate_document', 'file_upload', false, [], true),
                    self::field('PAN Card', 'pan_document', 'file_upload', true, [], true),
                    self::field('Address Proof', 'address_proof_document', 'file_upload', false, [], true),
                ]),
                self::section('Declaration', 'Declaration of the applicant.', [
                    self::field('I declare that the information furnished is true and I agree to the verification process.', 'declaration', 'declaration', true, [], false, true),
                ]),
            ],
        ];
    }

    protected static function itr(string $prompt): array
    {
        return [
            'title' => self::title($prompt, 'Income Tax Return Form'),
            'description' => 'Income tax return / refund assistance application form.',
            'instructions' => 'Share PAN and assessment year accurately. Income sources may be added multiple times with the same field name and a suffix.',
            'sections' => [
                self::section('Taxpayer Details', 'Identification and assessment details.', [
                    self::field('Taxpayer Name', 'taxpayer_name', 'short_text', true),
                    self::field('PAN Number', 'pan_number', 'pan', true),
                    self::field('Mobile Number', 'mobile', 'mobile', true),
                    self::field('Date of Birth', 'date_of_birth', 'date', false),
                    self::field('Assessment Year', 'assessment_year', 'short_text', true, [], false, false, 'e.g. 2025-26'),
                    self::field('Taxpayer Category', 'taxpayer_category', 'dropdown', true, ['individual', 'huf', 'firm', 'company', 'trust']),
                ]),
                self::section('Income Sources', 'Declare every source of income for the assessment year.', [
                    self::field('Income Source', 'income_source', 'short_text', true, [], false, false, 'Salary, business, capital gains, house property etc.'),
                    self::field('Gross Income', 'gross_income', 'number', true),
                    self::field('Deductions', 'deductions', 'number', false),
                ]),
                self::section('Refund', 'Refund claim details.', [
                    self::field('Refund Claimed', 'refund_claimed', 'number', false),
                    self::field('Refund Status', 'refund_status', 'dropdown', false, ['not_claimed', 'claimed', 'processed', 'received']),
                    self::field('Bank Account Number', 'bank_account_number', 'short_text', false),
                    self::field('IFSC Code', 'bank_ifsc', 'short_text', false),
                ]),
                self::section('Declaration', 'Taxpayer declaration.', [
                    self::field('I declare that the information provided is complete and accurate.', 'declaration', 'declaration', true, [], false, true),
                ]),
            ],
        ];
    }

    protected static function cibil(string $prompt): array
    {
        return [
            'title' => self::title($prompt, 'Credit Report Request Form'),
            'description' => 'Credit report / credit score request form.',
            'instructions' => 'Consent is mandatory before the credit report is pulled. Ensure the mobile number is registered with the bureau.',
            'sections' => [
                self::section('Applicant Details', 'Identity of the applicant.', [
                    self::field('Applicant Name', 'applicant_name', 'short_text', true),
                    self::field('Mobile Number', 'mobile', 'mobile', true),
                    self::field('PAN Number', 'pan_number', 'pan', true),
                    self::field('Date of Birth', 'date_of_birth', 'date', true),
                    self::field('Email', 'email', 'email', false),
                ]),
                self::section('Credit Card Details', 'Cards to be included in the credit report.', [
                    self::field('Credit Card Issuer', 'credit_card_issuer', 'short_text', true),
                    self::field('Credit Card Number (last 4 digits)', 'credit_card_last4', 'short_text', true),
                    self::field('Credit Limit', 'credit_limit', 'number', false),
                ]),
                self::section('Consent', 'Bureau consent.', [
                    self::field('I authorise SetuServe to obtain my credit report and I confirm the information provided is accurate.', 'consent_declaration', 'declaration', true, [], false, true),
                ]),
            ],
        ];
    }

    protected static function generic(string $prompt): array
    {
        return [
            'title' => self::title($prompt, 'Service Request Form'),
            'description' => 'General service request form generated from the supplied description.',
            'instructions' => 'Fill in the details as accurately as possible. Fields marked required must be completed.',
            'sections' => [
                self::section('Applicant Details', 'Who is requesting the service.', [
                    self::field('Applicant Name', 'applicant_name', 'short_text', true),
                    self::field('Mobile Number', 'mobile', 'mobile', true),
                    self::field('Email', 'email', 'email', false),
                    self::field('State', 'state', 'short_text', true),
                    self::field('District', 'district', 'short_text', true),
                ]),
                self::section('Service Details', 'Details about the requested service.', [
                    self::field('Service Description', 'service_description', 'long_text', true),
                    self::field('Preferred Contact Time', 'preferred_contact_time', 'short_text', false),
                ]),
                self::section('Declaration', 'Applicant declaration.', [
                    self::field('I confirm that the details provided above are correct.', 'declaration', 'declaration', true, [], false, true),
                ]),
            ],
        ];
    }
}
