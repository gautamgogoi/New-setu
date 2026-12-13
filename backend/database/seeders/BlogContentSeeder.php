<?php

namespace Database\Seeders;

use App\Models\BlogBanner;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\ServiceCategory;
use App\Services\BlogSeoService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class BlogContentSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedCategories();
        $this->seedPosts();
        $this->seedBanners();
    }

    private function seedCategories(): void
    {
        $categories = [
            ['Guides', 'guides', 'Practical how-to guides for partners, agents and customers.'],
            ['Credit & Loans', 'credit-loans', 'Credit score, loan and documentation awareness content.'],
            ['Partner News', 'partner-news', 'Platform updates, network news and success stories.'],
        ];

        foreach ($categories as [$name, $slug, $description]) {
            BlogCategory::updateOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'description' => $description, 'is_active' => true, 'sort_order' => 0],
            );
        }
    }

    private function seedPosts(): void
    {
        $category = BlogCategory::where('slug', 'credit-loans')->first();
        $seo = app(BlogSeoService::class);

        $posts = [
            [
                'title' => 'How to check your CIBIL score the right way',
                'slug' => 'how-to-check-your-cibil-score-the-right-way',
                'excerpt' => 'A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan.',
                'content' => "A credit report is a financial snapshot that lenders use to decide whether to approve a loan application. Understanding what sits inside your report is the fastest way to improve your chances.\n\nStart by checking the four bureau reports once a year. Look at the repayment history first, because every missed EMI stays on your record for up to 24 months. Next, verify that the loan accounts listed actually belong to you — a wrong address or a duplicate account pulls the score down.\n\nIf you spot an error, raise a dispute with the bureau and keep the acknowledgement. Most disputes are resolved within 30 days.\n\nFinally, keep your credit utilisation below 30 per cent of the sanctioned limit. Revolving a small amount every month is far safer than maxing out one card.",
                'category' => 'credit-loans',
                'focus_keyword' => 'CIBIL score',
                'local' => ['city' => 'Nagpur', 'state' => 'Maharashtra', 'service_slug' => 'cibil-score-consultation'],
                'global' => [],
            ],
            [
                'title' => 'What documents do you need for a personal loan?',
                'slug' => 'documents-needed-for-a-personal-loan',
                'excerpt' => 'PAN, Aadhaar, income proof and bank statements — the exact list, and how to keep each one acceptable.',
                'content' => "Lenders usually ask for four things: identity, address, income and bank statements.\n\nKeep your PAN card and Aadhaar ready, with the name and date of birth matching each other exactly. For salaried applicants, the last three months of salary slips plus the latest bank statement cover income proof. Self-employed applicants need filed ITRs and the same bank statements for the same period.\n\nScanned documents should be legible, full page and unedited. Photograph the original rather than a photocopy so the text stays sharp on screen.\n\nA SetuServe partner can collect and verify these documents for you at your centre, so you do not need to visit a branch.",
                'category' => 'credit-loans',
                'focus_keyword' => 'personal loan documents',
                'local' => ['city' => 'Pune', 'state' => 'Maharashtra', 'service_slug' => 'personal-loan'],
                'global' => [],
            ],
            [
                'title' => 'Starting a service centre: the first 30 days',
                'slug' => 'starting-a-service-centre-first-30-days',
                'excerpt' => 'How new SetuServe partners set up their centre, onboard their first customers and start earning commission.',
                'content' => "The first month decides how profitable a centre becomes. Register on SetuServe, complete your KYC and get your Partner ID active before you accept walk-ins.\n\nNext, learn the four highest-margin services on the platform and keep their document checklist printed near your counter. When a customer arrives, run the application on the tablet or a laptop and submit it while they wait.\n\nTrack every application in the dashboard. Applications that sit in document verification for more than 48 hours cost you commission, so chase the customer the same day.\n\nBy day 30, aim for five completed applications. That is enough to understand your footfall and to plan whether you need a second counter.",
                'category' => 'guides',
                'focus_keyword' => 'service centre business',
                'local' => ['city' => 'Indore', 'state' => 'Madhya Pradesh', 'service_slug' => 'business-loan'],
                'global' => [],
            ],
            [
                'title' => 'How SetuServe commission is calculated',
                'slug' => 'how-setuserve-commission-is-calculated',
                'excerpt' => 'Loan commission is earned on verified disbursement, other commission on the service charge you actually paid.',
                'content' => "SetuServe pays two kinds of commission.\n\nLoan commission is calculated on the amount a lender actually disbursed, and only after the disbursement has been verified. This means the commission on a loan that is sanctioned but not disbursed is not counted.\n\nFor every other service, commission is calculated on the partner service charge you paid, and it is credited once the application reaches the completed state.\n\nYour wallet balance, commission ledger and payout statements are all available in the partner dashboard, with a full history of every credit and debit.",
                'category' => 'partner-news',
                'focus_keyword' => 'partner commission',
                'local' => ['city' => 'Jaipur', 'state' => 'Rajasthan', 'service_slug' => ''],
                'global' => [],
            ],
        ];

        foreach ($posts as $item) {
            $post = BlogPost::updateOrCreate(
                ['slug' => $item['slug']],
                [
                    'title' => $item['title'],
                    'excerpt' => $item['excerpt'],
                    'content' => $item['content'],
                    'blog_category_id' => BlogCategory::where('slug', $item['category'])->value('id'),
                    'status' => 'published',
                    'published_at' => now()->subDays(random_int(1, 30)),
                    'seo_title' => Str::limit($item['title'].' | SetuServe', 70, ''),
                    'seo_description' => Str::limit($item['excerpt'], 158, ''),
                    'focus_keyword' => $item['focus_keyword'],
                ],
            );

            $seo->apply($post, $item['local'], $item['global']);
            $post->save();
        }
    }

    private function seedBanners(): void
    {
        $credit = ServiceCategory::where('slug', 'credit-services')->value('id');
        $loans = ServiceCategory::where('slug', 'loan-services')->value('id');

        $banners = [
            [
                'key' => 'cibil-detailed-report',
                'title' => 'Check your CIBIL Detailed report at ₹149/-',
                'subtitle' => 'No OTP required',
                'description' => 'Get a detailed CIBIL report from a SetuServe partner centre. No OTP, no hidden charges and instant assistance.',
                'badge' => 'Limited offer',
                'cta_label' => 'Check your report',
                'cta_url' => '/services#credit-services',
                'placement' => 'index_hero',
                'service_category_id' => $credit,
                'theme' => 'orange',
                'sort_order' => 1,
            ],
            [
                'key' => 'become-a-partner',
                'title' => 'Become a Partner',
                'subtitle' => 'Start earning from day one',
                'description' => 'Join thousands of CSC centres, banking points and digital seva kendras already delivering services on SetuServe.',
                'badge' => 'Partner programme',
                'cta_label' => 'Become a Partner',
                'cta_url' => '/become-a-partner',
                'placement' => 'index_hero',
                'service_category_id' => null,
                'theme' => 'navy',
                'sort_order' => 2,
            ],
            [
                'key' => 'post-category-service-ads',
                'title' => 'Post category type service ads',
                'subtitle' => 'Reach the right customers',
                'description' => 'Publish service ads by category and reach customers actively looking for that service near them.',
                'badge' => 'Advertising',
                'cta_label' => 'Post your ad',
                'cta_url' => '/services',
                'placement' => 'index_hero',
                'service_category_id' => null,
                'theme' => 'blue',
                'sort_order' => 3,
            ],
            [
                'key' => 'loan-in-a-minute',
                'title' => 'Get a Loan in a minute up to ₹40L',
                'subtitle' => 'Fast assistance, faster processing',
                'description' => 'Submit a personal or business loan application in minutes and get partner assistance at your nearest centre.',
                'badge' => 'Loan services',
                'cta_label' => 'Apply now',
                'cta_url' => '/services#loan-services',
                'placement' => 'index_hero',
                'service_category_id' => $loans,
                'theme' => 'brand',
                'sort_order' => 4,
            ],
            [
                'key' => 'cibil-inline',
                'title' => 'Check your CIBIL Detailed report at ₹149/-',
                'subtitle' => 'No OTP required',
                'description' => 'Available at every SetuServe partner centre across India.',
                'badge' => 'Limited offer',
                'cta_label' => 'Check your report',
                'cta_url' => '/services#credit-services',
                'placement' => 'index_inline',
                'service_category_id' => $credit,
                'theme' => 'orange',
                'sort_order' => 1,
            ],
            [
                'key' => 'partner-inline',
                'title' => 'Become a Partner',
                'subtitle' => 'Grow with the SetuServe network',
                'description' => 'Registration, KYC and activation support for new service centres.',
                'badge' => 'Partner programme',
                'cta_label' => 'Become a Partner',
                'cta_url' => '/become-a-partner',
                'placement' => 'index_inline',
                'service_category_id' => null,
                'theme' => 'navy',
                'sort_order' => 2,
            ],
            [
                'key' => 'post-top',
                'title' => 'Post category type service ads',
                'subtitle' => 'Promote your services to the right audience',
                'description' => 'Choose a service category and publish an ad that reaches customers searching for it.',
                'badge' => 'Advertising',
                'cta_label' => 'Post your ad',
                'cta_url' => '/services',
                'placement' => 'post_top',
                'service_category_id' => null,
                'theme' => 'blue',
                'sort_order' => 1,
            ],
            [
                'key' => 'post-bottom-loan',
                'title' => 'Get a Loan in a minute up to ₹40L',
                'subtitle' => 'Personal, business and home loan assistance',
                'description' => 'Visit a SetuServe partner centre and get help with your loan application end to end.',
                'badge' => 'Loan services',
                'cta_label' => 'Apply now',
                'cta_url' => '/services#loan-services',
                'placement' => 'post_bottom',
                'service_category_id' => $loans,
                'theme' => 'brand',
                'sort_order' => 1,
            ],
        ];

        foreach ($banners as $banner) {
            BlogBanner::updateOrCreate(
                ['key' => $banner['key']],
                $banner + ['is_active' => true],
            );
        }
    }
}
