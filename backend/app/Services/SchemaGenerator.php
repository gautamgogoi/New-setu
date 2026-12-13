<?php

namespace App\Services;

use App\Models\SeoBusinessProfile;
use App\Models\SeoFaq;
use App\Models\SeoLocation;
use App\Models\Service;
use App\Models\ServiceCategory;

/**
 * Builds the JSON-LD structured data for the public pages.
 *
 * Every builder emits only what the visible page actually shows. No rating,
 * no review, no price and no address is invented: when the business has not
 * confirmed a detail the field is left out of the markup.
 */
class SchemaGenerator
{
    public function __construct(
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The Service structured data of one service page.
     *
     * @return array<string, mixed>
     */
    public function service(Service $service): array
    {
        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'Service',
            'name' => $service->name,
            'url' => $this->canonical->forService($service),
            'provider' => ['@type' => 'Organization', 'name' => $this->brandName()],
        ];

        if ($service->description) {
            $schema['description'] = $service->description;
        }

        if ($service->category) {
            $schema['category'] = $service->category->name;
        }

        // The price is only emitted when the business publishes it.
        if ($service->show_customer_charge && (float) $service->customer_price > 0) {
            $schema['offers'] = [
                '@type' => 'Offer',
                'price' => number_format((float) $service->customer_price, 2, '.', ''),
                'priceCurrency' => 'INR',
                'availability' => 'https://schema.org/InStock',
                'url' => $this->canonical->forService($service),
            ];
        }

        // The areas the business genuinely serves.
        $areas = \App\Models\SeoServiceArea::query()
            ->where('is_active', true)
            ->get()
            ->pluck('name')
            ->filter()
            ->values()
            ->all();

        if ($areas !== []) {
            $schema['areaServed'] = array_map(fn ($area) => [
                '@type' => 'Place',
                'name' => $area,
            ], $areas);
        }

        return $schema;
    }

    /**
     * The ServiceCategory structured data of a category page.
     *
     * @return array<string, mixed>
     */
    public function category(ServiceCategory $category): array
    {
        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'Service',
            'name' => $category->name,
            'url' => $this->canonical->forCategory($category),
            'provider' => ['@type' => 'Organization', 'name' => $this->brandName()],
        ];

        if ($category->description) {
            $schema['description'] = $category->description;
        }

        $services = $category->services()
            ->where('is_active', true)
            ->where('is_visible', true)
            ->get();

        if ($services->isNotEmpty()) {
            $schema['hasOfferCatalog'] = [
                '@type' => 'OfferCatalog',
                'name' => $category->name,
                'itemListElement' => $services->map(fn (Service $service) => [
                    '@type' => 'Offer',
                    'itemOffered' => [
                        '@type' => 'Service',
                        'name' => $service->name,
                        'url' => $this->canonical->forService($service),
                    ],
                ])->values()->all(),
            ];
        }

        return $schema;
    }

    /**
     * The BlogPosting structured data of an article.
     *
     * @param  array<string, mixed>  $post
     * @return array<string, mixed>
     */
    public function article(array $post): array
    {
        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'BlogPosting',
            'headline' => $post['title'] ?? 'SetuServe',
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id' => $post['canonical_url'] ?? $this->canonical->forPath('/blog/'.($post['slug'] ?? '')),
            ],
        ];

        if (! empty($post['excerpt'])) {
            $schema['description'] = $post['excerpt'];
        }

        if (! empty($post['featured_image_path'])) {
            $schema['image'] = $this->canonical->absoluteAsset((string) $post['featured_image_path']);
        }

        if (! empty($post['published_at'])) {
            $schema['datePublished'] = $post['published_at'];
        }

        if (! empty($post['updated_at'])) {
            $schema['dateModified'] = $post['updated_at'];
        }

        // The author is only named when the article really has one.
        if (! empty($post['author']['name'])) {
            $schema['author'] = ['@type' => 'Person', 'name' => $post['author']['name']];
        }

        $schema['publisher'] = [
            '@type' => 'Organization',
            'name' => $this->brandName(),
            'url' => $this->canonical->origin(),
        ];

        return $schema;
    }

    /**
     * The FAQPage structured data.
     *
     * The markup must match the questions that are actually visible on the
     * page, so this is only ever called with the FAQ list the page renders.
     *
     * @param  array<int, SeoFaq|array<string, mixed>>  $faqs
     * @return array<string, mixed>
     */
    public function faqPage(array $faqs): array
    {
        $entities = [];

        foreach ($faqs as $faq) {
            $question = $faq instanceof SeoFaq ? $faq->question : ($faq['question'] ?? '');
            $answer = $faq instanceof SeoFaq ? $faq->answer : ($faq['answer'] ?? '');

            if ($question === '' || $answer === '') {
                continue;
            }

            $entities[] = [
                '@type' => 'Question',
                'name' => $question,
                'acceptedAnswer' => [
                    '@type' => 'Answer',
                    'text' => strip_tags((string) $answer),
                ],
            ];
        }

        if ($entities === []) {
            return [];
        }

        return [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => $entities,
        ];
    }

    /**
     * The BreadcrumbList structured data.
     *
     * @param  array<int, array{name:string, url?:string}>  $items
     * @return array<string, mixed>
     */
    public function breadcrumbs(array $items): array
    {
        $list = [];

        foreach (array_values($items) as $index => $item) {
            $entry = [
                '@type' => 'ListItem',
                'position' => $index + 1,
                'name' => $item['name'],
            ];

            if (! empty($item['url'])) {
                $entry['item'] = $item['url'];
            }

            $list[] = $entry;
        }

        return [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => $list,
        ];
    }

    /**
     * The LocalBusiness structured data of a genuine office page.
     *
     * A service area that is served remotely or through the partner network
     * does not get LocalBusiness markup — it would be a false claim of a
     * physical location.
     *
     * @return array<string, mixed>
     */
    public function localBusiness(SeoLocation $location): array
    {
        $profile = SeoBusinessProfile::primary();

        $type = $this->localBusinessType($location);

        $schema = [
            '@context' => 'https://schema.org',
            '@type' => $type,
            'name' => $location->name,
            'url' => $this->canonical->forLocation($location),
        ];

        $address = $this->canonical->postalAddress($profile);

        if ($address) {
            $schema['address'] = $address;
        }

        if ($location->phone) {
            $schema['telephone'] = $location->phone;
        } elseif ($profile?->phone) {
            $schema['telephone'] = $profile->phone;
        }

        // Geo coordinates are only emitted when they have been verified.
        if ($location->latitude && $location->longitude) {
            $schema['geo'] = [
                '@type' => 'GeoCoordinates',
                'latitude' => $location->latitude,
                'longitude' => $location->longitude,
            ];
        }

        $hours = $this->openingHours($profile);

        if ($hours !== []) {
            $schema['openingHours'] = $hours;
        }

        if ($profile?->logo_path) {
            $schema['logo'] = $this->canonical->absoluteAsset($profile->logo_path);
        }

        $sameAs = \App\Models\SeoSocialProfile::query()->active()->pluck('url')->filter()->values()->all();

        if ($sameAs !== []) {
            $schema['sameAs'] = $sameAs;
        }

        $area = $location->services ?? [];

        if (is_array($area) && $area !== []) {
            $schema['areaServed'] = array_map(fn ($item) => [
                '@type' => 'Place',
                'name' => is_array($item) ? ($item['name'] ?? '') : (string) $item,
            ], $area);
        }

        return $schema;
    }

    /**
     * The most specific LocalBusiness subtype that fits the location.
     */
    private function localBusinessType(SeoLocation $location): string
    {
        return match ($location->kind) {
            'state' => 'Organization',
            'district' => 'Organization',
            default => 'ProfessionalService',
        };
    }

    /**
     * The opening hours of the business, when they are configured.
     *
     * @return array<int, array<string, string>>
     */
    private function openingHours(?SeoBusinessProfile $profile): array
    {
        $hours = $profile?->opening_hours;

        if (! is_array($hours) || $hours === []) {
            return [];
        }

        $specifications = [];

        foreach ($hours as $day => $time) {
            if (! is_string($time) || trim($time) === '') {
                continue;
            }

            // "09:00-18:00" becomes an OpeningHoursSpecification.
            if (str_contains($time, '-')) {
                [$opens, $closes] = array_pad(explode('-', $time, 2), 2, null);
                $specifications[] = array_filter([
                    '@type' => 'OpeningHoursSpecification',
                    'dayOfWeek' => $day,
                    'opens' => trim($opens),
                    'closes' => trim($closes),
                ], fn ($value) => $value !== null);
            } else {
                $specifications[] = array_filter([
                    '@type' => 'OpeningHoursSpecification',
                    'dayOfWeek' => $day,
                    'opens' => trim($time),
                ], fn ($value) => $value !== null);
            }
        }

        return $specifications;
    }

    /**
     * The business name used in the publisher and provider fields.
     */
    private function brandName(): string
    {
        $profile = SeoBusinessProfile::primary();

        return $profile?->brand_name ?: ($profile?->official_name ?: 'SetuServe');
    }
}
