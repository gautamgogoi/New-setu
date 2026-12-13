<?php

namespace App\Services;

use App\Models\SeoBusinessProfile;
use App\Models\SeoLocation;
use App\Models\SeoSocialProfile;
use App\Models\Service;
use App\Models\ServiceCategory;

/**
 * Builds the canonical URL of every public page.
 *
 * The canonical URL is always absolute and always points at the production
 * origin that the admin has configured in the SEO settings. When no origin is
 * configured the request host is used, so a preview deployment still emits
 * self-referencing canonicals instead of pointing at production.
 */
class CanonicalUrlService
{
    /**
     * The site origin without a trailing slash.
     */
    public function origin(): string
    {
        $configured = (string) $this->setting('site.origin', '');

        if ($configured !== '') {
            return rtrim($configured, '/');
        }

        return rtrim((string) config('app.url'), '/');
    }

    /**
     * The canonical URL of a public path.
     */
    public function forPath(string $path): string
    {
        $path = '/'.ltrim($path, '/');

        return $this->origin().($path === '/' ? '' : $path);
    }

    /**
     * The canonical URL of a published service.
     */
    public function forService(Service $service): string
    {
        return $this->forPath('/services/'.$service->slug);
    }

    /**
     * The canonical URL of a service category.
     */
    public function forCategory(ServiceCategory $category): string
    {
        return $this->forPath('/services/category/'.$category->slug);
    }

    /**
     * The canonical URL of a location page.
     */
    public function forLocation(SeoLocation $location): string
    {
        return $this->forPath($location->publicPath());
    }

    /**
     * Normalise a path so that it always has one leading slash and no
     * trailing slash, except for the site root.
     */
    public function normalise(string $path): string
    {
        $path = trim($path);

        if ($path === '' || $path === '/') {
            return '/';
        }

        return '/'.trim($path, '/');
    }

    /**
     * The Organization structured data for the business.
     *
     * Only information the business has confirmed is emitted. A missing
     * address or phone is simply left out rather than invented.
     *
     * @return array<string, mixed>
     */
    public function organization(): array
    {
        $profile = SeoBusinessProfile::primary();

        $organization = [
            '@context' => 'https://schema.org',
            '@type' => 'Organization',
            'name' => $profile?->official_name ?: 'SetuServe',
        ];

        if ($profile?->brand_name) {
            $organization['alternateName'] = $profile->brand_name;
        }

        if ($profile?->parent_company) {
            $organization['parentOrganization'] = ['@type' => 'Organization', 'name' => $profile->parent_company];
        }

        $organization['url'] = $this->origin();

        if ($profile?->logo_path) {
            $organization['logo'] = $this->absoluteAsset($profile->logo_path);
        }

        if ($profile?->business_description) {
            $organization['description'] = $profile->business_description;
        }

        $address = $this->postalAddress($profile);

        if ($address) {
            $organization['address'] = $address;
        }

        if ($profile?->phone) {
            $organization['telephone'] = $profile->phone;
        }

        if ($profile?->support_email) {
            $organization['email'] = $profile->support_email;
        }

        $sameAs = SeoSocialProfile::query()->active()->pluck('url')->filter()->values()->all();

        if ($sameAs !== []) {
            $organization['sameAs'] = $sameAs;
        }

        $areas = $profile?->serviceAreas()->where('is_active', true)->get() ?? collect();

        if ($areas->isNotEmpty()) {
            $organization['areaServed'] = $areas->map(fn ($area) => [
                '@type' => 'Place',
                'name' => $area->name,
            ])->values()->all();
        }

        return $organization;
    }

    /**
     * The PostalAddress of the business, when it is known.
     *
     * @return array<string, string>|null
     */
    public function postalAddress(?SeoBusinessProfile $profile = null): ?array
    {
        $profile ??= SeoBusinessProfile::primary();

        if (! $profile) {
            return null;
        }

        // The office address is the one customers can actually visit, so it
        // is preferred over the registered address.
        $street = $profile->office_address ?: $profile->registered_address;

        if (! $street && ! $profile->city && ! $profile->state) {
            return null;
        }

        $address = [
            '@type' => 'PostalAddress',
            'streetAddress' => $street,
            'addressLocality' => $profile->city,
            'addressRegion' => $profile->state,
            'postalCode' => $profile->pincode,
            'addressCountry' => $profile->country ?: 'IN',
        ];

        return array_filter($address, fn ($value) => $value !== null && $value !== '');
    }

    /**
     * The WebSite structured data for the home page.
     *
     * A SearchAction is only emitted when the site really has a search that
     * returns results, which SetuServe does not, so it is left out.
     *
     * @return array<string, mixed>
     */
    public function website(): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'WebSite',
            'name' => 'SetuServe',
            'url' => $this->origin(),
            'publisher' => ['@id' => $this->origin().'/#organization'],
        ];
    }

    /**
     * Turn a stored asset path into an absolute URL.
     */
    public function absoluteAsset(string $path): string
    {
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return $this->origin().'/'.ltrim($path, '/');
    }

    /**
     * Read a SEO setting.
     */
    private function setting(string $key, string $fallback = ''): string
    {
        $row = \App\Models\SeoSetting::where('key', $key)->first();

        return $row && $row->value !== null ? (string) $row->value : $fallback;
    }
}
