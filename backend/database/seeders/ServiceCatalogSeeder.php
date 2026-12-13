<?php

namespace Database\Seeders;

use App\Models\CommissionBeneficiary;
use App\Models\CommissionConfiguration;
use App\Models\DocumentRule;
use App\Models\Product;
use App\Models\Service;
use App\Models\ServiceCategory;
use Illuminate\Database\Seeder;

class ServiceCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = [
            'Credit Services' => [
                'icon' => 'shield-check',
                'description' => 'Credit report, bureau consultation and account rectification guidance.',
                'services' => [
                    ['Credit Report Assistance', 500, 200, false],
                    ['CIBIL Score Consultation', 300, 100, false],
                    ['Credit Profile Correction Guidance', 1200, 400, false],
                    ['DPD Rectification Guidance', 2500, 900, false],
                    ['Dispute Assistance', 3000, 1100, false],
                    ['Written-Off Account Assistance', 3500, 1300, false],
                ],
            ],
            'Loan Services' => [
                'icon' => 'landmark',
                'description' => 'Assistance across personal, business, home, vehicle and agriculture lending.',
                'services' => [
                    ['Personal Loan', 1500, 500, true],
                    ['Business Loan', 2000, 700, true],
                    ['Home Loan', 5000, 1500, true],
                    ['Car Loan', 2500, 800, true],
                    ['Used Car Loan', 2500, 800, true],
                    ['Agriculture Loan', 1500, 500, true],
                    ['PMEGP Loan', 2000, 700, true],
                    ['Other Loan Products', 1000, 350, true],
                ],
            ],
            'Taxation' => [
                'icon' => 'receipt',
                'description' => 'Income tax return filing and tax consultation services.',
                'services' => [
                    ['ITR Filing', 800, 300, false],
                    ['Tax Consultation', 1000, 400, false],
                ],
            ],
            'GST' => [
                'icon' => 'file-text',
                'description' => 'GST registration, returns, amendment and cancellation support.',
                'services' => [
                    ['GST Registration', 1500, 500, false],
                    ['GST Returns', 1200, 450, false],
                    ['GST Amendment', 800, 300, false],
                    ['GST Cancellation', 800, 300, false],
                ],
            ],
            'Business Registration' => [
                'icon' => 'building-2',
                'description' => 'Company, partnership and MSME registration services.',
                'services' => [
                    ['Private Limited Company', 8000, 3000, false],
                    ['OPC Registration', 6000, 2500, false],
                    ['LLP Registration', 5000, 2000, false],
                    ['Partnership Firm Registration', 2500, 1000, false],
                    ['Proprietorship Registration', 1200, 500, false],
                    ['MSME / Udyam Registration', 800, 300, false],
                ],
            ],
            'Documentation' => [
                'icon' => 'folder-open',
                'description' => 'Project reports, business plans and loan documentation.',
                'services' => [
                    ['Project Report', 3500, 1400, false],
                    ['Detailed Project Report (DPR)', 5000, 2000, false],
                    ['Business Plan', 3000, 1200, false],
                    ['Loan Documentation', 2000, 800, false],
                    ['CMA Reports', 2500, 1000, false],
                ],
            ],
        ];

        foreach ($catalog as $categoryName => $category) {
            $categoryModel = ServiceCategory::updateOrCreate(
                ['slug' => \Illuminate\Support\Str::slug($categoryName)],
                [
                    'name' => $categoryName,
                    'icon' => $category['icon'],
                    'description' => $category['description'],
                    'is_active' => true,
                ],
            );

            foreach ($category['services'] as [$name, $customerPrice, $partnerCharge, $isLoan]) {
                $service = Service::updateOrCreate(
                    ['slug' => \Illuminate\Support\Str::slug($name)],
                    [
                        'service_category_id' => $categoryModel->id,
                        'name' => $name,
                        'description' => $name.' assistance delivered through the SetuServe partner network.',
                        'eligibility' => 'Applicant must be 18 years or older with valid identity and address proof.',
                        'instructions' => 'Submit accurate details and upload legible supporting documents.',
                        'customer_price' => $customerPrice,
                        'partner_service_charge' => $partnerCharge,
                        'is_loan_service' => $isLoan,
                        'is_visible' => true,
                        'is_active' => true,
                    ],
                );

                $this->seedPricing($service, $customerPrice, $partnerCharge);
                $this->seedDocuments($service);
                $this->seedCommission($service, $isLoan);
            }
        }
    }

    private function seedPricing(Service $service, float $customerPrice, float $partnerCharge): void
    {
        \App\Models\ServicePricing::updateOrCreate(
            ['service_id' => $service->id, 'product_id' => null, 'pricing_type' => 'fixed'],
            [
                'amount' => $customerPrice,
                'partner_amount' => $partnerCharge,
                'currency' => 'INR',
                'effective_from' => now()->subDay(),
                'is_active' => true,
            ],
        );
    }

    private function seedDocuments(Service $service): void
    {
        $rules = [
            ['pan_card', 'PAN Card', true],
            ['aadhaar', 'Aadhaar Document', true],
            ['address_proof', 'Address Proof', false],
            ['bank_statement', 'Bank Statement', false],
            ['income_proof', 'Income Proof', false],
        ];

        foreach ($rules as $index => [$type, $label, $mandatory]) {
            DocumentRule::updateOrCreate(
                ['service_id' => $service->id, 'product_id' => null, 'doc_type' => $type],
                [
                    'label' => $label,
                    'is_mandatory' => $mandatory,
                    'max_size_kb' => 5120,
                    'sort_order' => $index,
                ],
            );
        }
    }

    private function seedCommission(Service $service, bool $isLoan): void
    {
        $config = CommissionConfiguration::updateOrCreate(
            ['name' => $service->name.' Commission', 'service_id' => $service->id, 'product_id' => null],
            [
                'basis' => $isLoan ? 'loan_disbursement' : 'percentage',
                'commission_type' => $isLoan ? 'per_disbursed_loan_amount' : 'percentage',
                'calculation_basis' => $isLoan
                    ? 'On verified actual disbursed amount'
                    : 'On eligible service amount',
                'amount' => 0,
                'rate' => $isLoan ? 2 : 15,
                'requires_approval' => true,
                'effective_from' => now()->subDay(),
                'is_active' => true,
            ],
        );

        $beneficiaries = $isLoan
            ? [['partner', 70], ['field_agent', 20], ['distributor', 10]]
            : [['partner', 80], ['field_agent', 20]];

        foreach ($beneficiaries as $index => [$type, $share]) {
            CommissionBeneficiary::updateOrCreate(
                ['commission_configuration_id' => $config->id, 'beneficiary_type' => $type, 'tier' => $index + 1],
                ['share_percent' => $share],
            );
        }
    }
}
