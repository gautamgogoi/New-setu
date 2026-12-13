<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoBusinessProfile;
use App\Models\SeoContent;
use App\Models\SeoFaq;
use App\Models\SeoLocation;
use App\Models\SeoSocialProfile;
use App\Services\CanonicalUrlService;
use App\Services\SchemaGenerator;
use App\Services\SeoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The public SEO endpoints.
 *
 * They expose only what is genuinely published. A draft location, an
 * unpublished FAQ and an unpublished content page never appear here, and
 * the metadata of a page always comes from the real stored configuration.
 */
class PublicSeoController extends Controller
{
    use InteractsWithApi;

    public function __construct(
        private readonly SeoService $seo,
        private readonly SchemaGenerator $schema,
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The published location pages.
     */
    public function locations(Request $request): JsonResponse
    {
        $query = SeoLocation::query()->published()->orderBy('sort_order')->orderBy('name');

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('kind')) {
            $query->where('kind', $request->input('kind'));
        }

        $locations = $query->get();

        return response()->json([
            'locations' => $locations->map(fn (SeoLocation $location) => [
                'name' => $location->name,
                'slug' => $location->slug,
                'kind' => $location->kind,
                'state' => $location->state,
                'district' => $location->district,
                'path' => $location->publicPath(),
                'description' => $location->description,
                'services' => $location->services ?? [],
                'service_mode' => $location->service_mode,
                'availability_note' => $location->availability_note,
                'is_physical_office' => (bool) $location->is_physical_office,
                'canonical_url' => $location->canonical_url ?: $this->canonical->forLocation($location),
            ])->values()->all(),
        ]);
    }

    /**
     * One published location page with its FAQs.
     *
     * The segment may be the location slug or the last segment of its public
     * path, so both `/locations/dhemaji` and `/locations/assam/dhemaji`
     * resolve to the same published page.
     */
    public function location(Request $request, string $slug): JsonResponse
    {
        $location = SeoLocation::query()->published()->where('slug', $slug)->first();

        if (! $location) {
            $location = SeoLocation::query()
                ->published()
                ->where('path', 'like', '%/'.$slug)
                ->first();
        }

        if (! $location) {
            return response()->json(['message' => 'Location not found.'], 404);
        }

        $metadata = $this->seo->forLocation($location);

        return response()->json([
            'location' => [
                'name' => $location->name,
                'slug' => $location->slug,
                'kind' => $location->kind,
                'state' => $location->state,
                'district' => $location->district,
                'path' => $location->publicPath(),
                'description' => $location->description,
                'content' => $location->content,
                'services' => $location->services ?? [],
                'service_mode' => $location->service_mode,
                'availability_note' => $location->availability_note,
                'contact_note' => $location->contact_note,
                'is_physical_office' => (bool) $location->is_physical_office,
                'latitude' => $location->latitude,
                'longitude' => $location->longitude,
                'phone' => $location->phone,
            ],
            'metadata' => $metadata,
            'faqs' => $location->faqs()->published()->orderBy('display_order')->get()
                ->map(fn (SeoFaq $faq) => [
                    'question' => $faq->question,
                    'answer' => $faq->answer,
                ])->values()->all(),
            'schema' => $this->schema->localBusiness($location),
        ]);
    }

    /**
     * The published FAQ library.
     */
    public function faqs(Request $request): JsonResponse
    {
        $query = SeoFaq::query()->published()->orderBy('category')->orderBy('display_order');

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('service_id')) {
            $query->where('service_id', (int) $request->input('service_id'));
        }

        if ($request->filled('seo_location_id')) {
            $query->where('seo_location_id', (int) $request->input('seo_location_id'));
        }

        $faqs = $query->get();

        return response()->json([
            'faqs' => $faqs->map(fn (SeoFaq $faq) => [
                'id' => $faq->id,
                'question' => $faq->question,
                'answer' => $faq->answer,
                'category' => $faq->category,
                'service_id' => $faq->service_id,
                'seo_location_id' => $faq->seo_location_id,
            ])->values()->all(),
            'schema' => [
                '@context' => 'https://schema.org',
                '@type' => 'FAQPage',
                'mainEntity' => $faqs->map(fn (SeoFaq $faq) => [
                    '@type' => 'Question',
                    'name' => $faq->question,
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => $faq->answer,
                    ],
                ])->values()->all(),
            ],
        ]);
    }

    /**
     * The published editorial pages.
     */
    public function contents(Request $request): JsonResponse
    {
        $query = SeoContent::query()->published()->orderByDesc('published_at');

        if ($request->filled('content_type')) {
            $query->where('content_type', $request->input('content_type'));
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('locale')) {
            $query->locale($request->input('locale'));
        }

        if ($request->boolean('footer')) {
            $query->inFooter();
        }

        $contents = $query->get();

        return response()->json([
            'contents' => $contents->map(fn (SeoContent $content) => [
                'content_type' => $content->content_type,
                'slug' => $content->slug,
                'title' => $content->title,
                'excerpt' => $content->excerpt,
                'path' => $content->path ?: '/'.ltrim((string) $content->slug, '/'),
                'category' => $content->category,
                'locale' => $content->locale,
                'effective_date' => $content->effective_date?->toDateString(),
                'footer_visible' => (bool) $content->footer_visible,
                'footer_order' => (int) $content->footer_order,
                'meta_title' => $content->meta_title,
                'meta_description' => $content->meta_description,
                'published_at' => $content->published_at?->toIso8601String(),
            ])->values()->all(),
        ]);
    }

    /**
     * The legal pages that the footer links to.
     *
     * Only published pages that are marked as visible in the footer are
     * returned, so a draft or an unpublished policy can never appear on the
     * site. The result is grouped by the policy category, which is what the
     * footer renders as its policy columns.
     */
    public function legalLinks(Request $request): JsonResponse
    {
        $locale = $request->input('locale');

        $contents = SeoContent::query()
            ->published()
            ->inFooter()
            ->whereNotNull('category')
            ->where('category', '!=', '')
            ->locale(is_string($locale) && $locale !== '' ? $locale : null)
            ->orderBy('category')
            ->orderBy('footer_order')
            ->orderBy('title')
            ->get();

        return response()->json([
            'locale' => $locale ?: 'en',
            'links' => $contents->map(fn (SeoContent $content) => [
                'id' => $content->id,
                'title' => $content->title,
                'slug' => $content->slug,
                'category' => $content->category,
                'path' => $content->path ?: '/legal/'.ltrim((string) $content->slug, '/'),
                'effective_date' => $content->effective_date?->toDateString(),
                'last_updated_at' => ($content->updated_display_at ?: $content->updated_at)?->toIso8601String(),
                'footer_order' => (int) $content->footer_order,
            ])->values()->all(),
        ]);
    }

    /**
     * One published editorial page.
     *
     * The slug identifies the page. A translated page carries the language
     * as a suffix of the base slug (`privacy-policy-hi`), so a requested
     * language is preferred when that translation exists and the base page
     * is used as the fallback.
     */
    public function content(Request $request, string $slug): JsonResponse
    {
        $locale = $request->input('locale');
        $locale = is_string($locale) && $locale !== '' ? $locale : null;

        $content = null;

        if ($locale) {
            $content = SeoContent::query()
                ->published()
                ->where('slug', $slug.'-'.$locale)
                ->first();
        }

        $content ??= SeoContent::query()->published()->where('slug', $slug)->first();

        if (! $content) {
            return response()->json(['message' => 'Content not found.'], 404);
        }

        $path = $content->path ?: '/'.ltrim((string) $content->slug, '/');

        return response()->json([
            'content' => [
                'content_type' => $content->content_type,
                'slug' => $content->slug,
                'title' => $content->title,
                'excerpt' => $content->excerpt,
                'body' => $content->body,
                'path' => $path,
                'category' => $content->category,
                'locale' => $content->locale,
                'effective_date' => $content->effective_date?->toDateString(),
                'published_at' => $content->published_at?->toIso8601String(),
                'updated_display_at' => $content->updated_display_at?->toIso8601String(),
                'last_updated_at' => ($content->updated_display_at ?: $content->updated_at)?->toIso8601String(),
            ],
            'metadata' => $this->seo->forPage($path, [
                'title' => $content->meta_title ?: $content->title,
                'description' => $content->meta_description ?: $content->excerpt,
            ]),
        ]);
    }

    /**
     * The business information and the site wide structured data.
     */
    public function business(Request $request): JsonResponse
    {
        $profile = SeoBusinessProfile::primary();

        return response()->json([
            'business' => $profile ? [
                'official_name' => $profile->official_name,
                'brand_name' => $profile->brand_name,
                'registered_address' => $profile->registered_address,
                'office_address' => $profile->office_address,
                'city' => $profile->city,
                'district' => $profile->district,
                'state' => $profile->state,
                'pincode' => $profile->pincode,
                'country' => $profile->country,
                'phone' => $profile->phone,
                'whatsapp' => $profile->whatsapp,
                'support_email' => $profile->support_email,
                'website' => $profile->website,
                'opening_hours' => $profile->opening_hours ?? [],
                'description' => $profile->business_description,
                'latitude' => $profile->latitude,
                'longitude' => $profile->longitude,
                'service_areas' => $profile->serviceAreas->where('is_active', true)->map(fn ($area) => [
                    'name' => $area->name,
                    'kind' => $area->kind,
                    'state' => $area->state,
                    'district' => $area->district,
                ])->values()->all(),
            ] : null,
            'social_profiles' => SeoSocialProfile::query()->active()->get()
                ->map(fn (SeoSocialProfile $profile) => [
                    'network' => $profile->network,
                    'url' => $profile->url,
                    'label' => $profile->label,
                ])->values()->all(),
            'schema' => $this->canonical->organization(),
        ]);
    }

    /**
     * The metadata of a page, resolved exactly as the page itself sees it.
     */
    public function metadata(Request $request): JsonResponse
    {
        $path = '/'.ltrim((string) $request->input('path', '/'), '/');

        return $this->ok($this->seo->forPage($path));
    }
}
