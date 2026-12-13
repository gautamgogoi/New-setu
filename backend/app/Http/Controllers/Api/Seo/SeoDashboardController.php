<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoAuditLog;
use App\Models\SeoBusinessProfile;
use App\Models\SeoContent;
use App\Models\SeoFaq;
use App\Models\SeoInternalLink;
use App\Models\SeoKeyword;
use App\Models\SeoLocation;
use App\Models\SeoMetadata;
use App\Models\SeoRedirect;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Services\SeoAuditService;
use App\Services\SitemapGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The overview of the SEO Management panel.
 *
 * Every figure on this screen is counted from the real rows in the database.
 * A section with no rows shows zero and is marked as "not configured" — no
 * score, no percentage and no estimate is ever presented.
 */
class SeoDashboardController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly SeoAuditService $audit,
        private readonly SitemapGenerator $sitemaps,
    ) {
    }

    /**
     * The counters and the health summary of the whole SEO surface.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $publishedLocations = SeoLocation::query()->published()->count();
        $totalLocations = SeoLocation::query()->count();
        $publishedContent = SeoContent::query()->published()->count();
        $publishedFaqs = SeoFaq::query()->published()->count();
        $activeKeywords = SeoKeyword::query()->where('is_active', true)->count();
        $activeRedirects = SeoRedirect::query()->where('is_active', true)->count();
        $activeLinks = SeoInternalLink::query()->active()->count();
        $openIssues = SeoAuditLog::query()->where('is_resolved', false)->count();

        $auditSummary = $this->audit->summary();

        $configured = [
            'business_profile' => SeoBusinessProfile::query()->count() > 0,
            'business_profile_details' => $this->businessProfileComplete(),
            'keywords' => $activeKeywords > 0,
            'locations' => $publishedLocations > 0,
            'content' => $publishedContent > 0,
            'faqs' => $publishedFaqs > 0,
            'redirects' => $activeRedirects > 0,
            'internal_links' => $activeLinks > 0,
        ];

        return $this->ok([
            'counts' => [
                'metadata' => SeoMetadata::query()->count(),
                'keywords' => SeoKeyword::query()->count(),
                'keyword_mappings' => \App\Models\SeoKeywordMapping::query()->count(),
                'locations' => $totalLocations,
                'published_locations' => $publishedLocations,
                'content' => SeoContent::query()->count(),
                'published_content' => $publishedContent,
                'faqs' => SeoFaq::query()->count(),
                'published_faqs' => $publishedFaqs,
                'internal_links' => SeoInternalLink::query()->count(),
                'redirects' => SeoRedirect::query()->count(),
                'services' => Service::query()->where('is_active', true)->where('is_visible', true)->count(),
                'categories' => ServiceCategory::query()->where('is_active', true)->count(),
            ],
            'configured' => $configured,
            'audit' => [
                'open_issues' => $openIssues,
                'by_issue' => $auditSummary['by_issue'],
                'by_severity' => $auditSummary['by_severity'],
            ],
            'sitemap' => $this->sitemaps->counts(),
        ]);
    }

    /**
     * The list of every page that should carry metadata, with what it
     * currently carries. This is the work list of the metadata editor.
     */
    public function pages(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $pages = $this->audit->pages();

        if ($request->filled('page_type')) {
            $type = $request->input('page_type');
            $pages = array_values(array_filter($pages, fn ($page) => $page['page_type'] === $type));
        }

        if ($request->filled('search')) {
            $search = mb_strtolower(trim((string) $request->input('search')));

            $pages = array_values(array_filter($pages, function ($page) use ($search) {
                return str_contains(mb_strtolower((string) ($page['path'] ?? '')), $search)
                    || str_contains(mb_strtolower((string) ($page['title'] ?? '')), $search);
            }));
        }

        return $this->ok(['pages' => $pages, 'total' => count($pages)]);
    }

    /**
     * Whether the business profile carries the details the LocalBusiness
     * schema needs. Missing fields are listed by name.
     *
     * @return array{complete:bool, missing:array<int,string>}
     */
    private function businessProfileComplete(): array
    {
        $profile = SeoBusinessProfile::primary();

        if (! $profile) {
            return ['complete' => false, 'missing' => ['business profile']];
        }

        $required = [
            'official_name',
            'registered_address',
            'city',
            'state',
            'pincode',
            'phone',
            'support_email',
        ];

        $missing = [];

        foreach ($required as $field) {
            if (trim((string) $profile->{$field}) === '') {
                $missing[] = $field;
            }
        }

        return ['complete' => $missing === [], 'missing' => $missing];
    }
}
