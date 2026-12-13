<?php

namespace App\Services;

use App\Models\BlogPost;
use App\Models\SeoContent;
use App\Models\SeoLocation;
use App\Models\SeoMetadata;
use App\Models\Service;
use App\Models\ServiceCategory;
use Illuminate\Support\Collection;

/**
 * Builds the XML sitemaps of the public site.
 *
 * Only canonical, published and indexable pages are included. Admin, partner
 * dashboard, login, tracking and search pages are excluded by construction:
 * they are simply not part of any of the sources below.
 *
 * The generator produces one sitemap per content type and a sitemap index
 * that points at them.
 */
class SitemapGenerator
{
    /**
     * The static public pages, with their priority and change frequency.
     *
     * @var array<string, array{priority:float, frequency:string}>
     */
    public const STATIC_PAGES = [
        '/' => ['priority' => 1.0, 'frequency' => 'weekly'],
        '/services' => ['priority' => 0.9, 'frequency' => 'weekly'],
        '/blog' => ['priority' => 0.8, 'frequency' => 'daily'],
        '/become-a-partner' => ['priority' => 0.9, 'frequency' => 'monthly'],
        '/partner-benefits' => ['priority' => 0.8, 'frequency' => 'monthly'],
        '/partner-registration' => ['priority' => 0.8, 'frequency' => 'monthly'],
        '/become-a-field-agent' => ['priority' => 0.8, 'frequency' => 'monthly'],
        '/locations' => ['priority' => 0.8, 'frequency' => 'weekly'],
        '/faq' => ['priority' => 0.7, 'frequency' => 'monthly'],
        '/how-it-works' => ['priority' => 0.7, 'frequency' => 'monthly'],
        '/about' => ['priority' => 0.6, 'frequency' => 'yearly'],
        '/contact' => ['priority' => 0.6, 'frequency' => 'monthly'],
        '/help-support' => ['priority' => 0.5, 'frequency' => 'monthly'],
        '/disclaimer' => ['priority' => 0.3, 'frequency' => 'yearly'],
        '/privacy-policy' => ['priority' => 0.3, 'frequency' => 'yearly'],
        '/terms-conditions' => ['priority' => 0.3, 'frequency' => 'yearly'],
        '/refund-policy' => ['priority' => 0.3, 'frequency' => 'yearly'],
    ];

    /**
     * The paths that must never appear in a sitemap.
     *
     * @var array<int, string>
     */
    public const EXCLUDED_PREFIXES = [
        '/dashboard',
        '/admin',
        '/partner',
        '/api',
        '/login',
        '/register',
        '/logout',
        '/track',
        '/pay',
        '/forgot-password',
        '/reset-password',
    ];

    public function __construct(
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The sitemap index, pointing at every child sitemap.
     *
     * @return array<string, mixed>
     */
    public function index(): array
    {
        $now = now()->toAtomString();

        $children = [
            'pages' => 'Static and editorial pages',
            'services' => 'Individual service pages',
            'categories' => 'Service category pages',
            'locations' => 'Location and service area pages',
            'blog' => 'Published blog articles',
        ];

        $items = [];

        foreach ($children as $slug => $label) {
            $items[] = [
                'loc' => $this->canonical->forPath('/sitemaps/'.$slug.'.xml'),
                'lastmod' => $now,
                'label' => $label,
            ];
        }

        return [
            'generated_at' => $now,
            'items' => $items,
        ];
    }

    /**
     * The URLs of one sitemap.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    public function urls(string $type): array
    {
        return match ($type) {
            'pages' => $this->pageUrls(),
            'services' => $this->serviceUrls(),
            'categories' => $this->categoryUrls(),
            'locations' => $this->locationUrls(),
            'blog' => $this->blogUrls(),
            default => [],
        };
    }

    /**
     * The XML of one sitemap.
     */
    public function xml(string $type): string
    {
        $urls = $this->urls($type);

        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];

        foreach ($urls as $url) {
            $lines[] = '  <url>';
            $lines[] = '    <loc>'.htmlspecialchars($url['loc'], ENT_XML1).'</loc>';

            if (! empty($url['lastmod'])) {
                $lines[] = '    <lastmod>'.htmlspecialchars((string) $url['lastmod'], ENT_XML1).'</lastmod>';
            }

            $lines[] = '    <changefreq>'.$url['changefreq'].'</changefreq>';
            $lines[] = '    <priority>'.number_format($url['priority'], 1).'</priority>';
            $lines[] = '  </url>';
        }

        $lines[] = '</urlset>';

        return implode("\n", $lines)."\n";
    }

    /**
     * The XML of the sitemap index.
     */
    public function indexXml(): string
    {
        $index = $this->index();

        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];

        foreach ($index['items'] as $item) {
            $lines[] = '  <sitemap>';
            $lines[] = '    <loc>'.htmlspecialchars($item['loc'], ENT_XML1).'</loc>';
            $lines[] = '    <lastmod>'.htmlspecialchars($item['lastmod'], ENT_XML1).'</lastmod>';
            $lines[] = '  </sitemap>';
        }

        $lines[] = '</sitemapindex>';

        return implode("\n", $lines)."\n";
    }

    /**
     * The static and editorial pages.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    private function pageUrls(): array
    {
        $urls = [];

        foreach (self::STATIC_PAGES as $path => $options) {
            if ($this->isExcluded($path)) {
                continue;
            }

            if (! $this->isIndexable($path, 'page')) {
                continue;
            }

            $urls[] = [
                'loc' => $this->canonical->forPath($path),
                'lastmod' => $this->pageLastModified($path),
                'changefreq' => $options['frequency'],
                'priority' => $options['priority'],
            ];
        }

        // The editorial pages stored in seo_content.
        SeoContent::query()->published()->get()->each(function (SeoContent $content) use (&$urls) {
            $path = $content->path ?: '/'.$content->slug;

            if ($this->isExcluded($path)) {
                return;
            }

            $urls[] = [
                'loc' => $this->canonical->forPath($path),
                'lastmod' => ($content->updated_display_at ?: $content->updated_at)?->toAtomString(),
                'changefreq' => 'monthly',
                'priority' => 0.6,
            ];
        });

        return $urls;
    }

    /**
     * The individual service pages.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    private function serviceUrls(): array
    {
        $urls = [];

        Service::query()
            ->where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true)
            ->orderBy('id')
            ->get()
            ->each(function (Service $service) use (&$urls) {
                $path = '/services/'.$service->slug;

                if (! $this->isIndexable($path, 'service', $service->id)) {
                    return;
                }

                $urls[] = [
                    'loc' => $this->canonical->forService($service),
                    'lastmod' => $service->updated_at?->toAtomString(),
                    'changefreq' => 'weekly',
                    'priority' => 0.8,
                ];
            });

        return $urls;
    }

    /**
     * The service category pages.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    private function categoryUrls(): array
    {
        $urls = [];

        ServiceCategory::query()
            ->where('is_active', true)
            ->where('is_visible', true)
            ->where('is_published', true)
            ->where('is_archived', false)
            ->orderBy('id')
            ->get()
            ->each(function (ServiceCategory $category) use (&$urls) {
                $path = '/services/category/'.$category->slug;

                if (! $this->isIndexable($path, 'category', $category->id)) {
                    return;
                }

                $urls[] = [
                    'loc' => $this->canonical->forCategory($category),
                    'lastmod' => $category->updated_at?->toAtomString(),
                    'changefreq' => 'weekly',
                    'priority' => 0.8,
                ];
            });

        return $urls;
    }

    /**
     * The location and service area pages.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    private function locationUrls(): array
    {
        $urls = [];

        SeoLocation::query()->published()->orderBy('sort_order')->get()
            ->each(function (SeoLocation $location) use (&$urls) {
                $path = $location->publicPath();

                if ($this->isExcluded($path) || ! $this->isIndexable($path, 'location', $location->id)) {
                    return;
                }

                $urls[] = [
                    'loc' => $this->canonical->forLocation($location),
                    'lastmod' => $location->updated_at?->toAtomString(),
                    'changefreq' => 'monthly',
                    'priority' => $location->kind === 'state' ? 0.7 : 0.6,
                ];
            });

        return $urls;
    }

    /**
     * The published blog articles.
     *
     * @return array<int, array{loc:string, lastmod:?string, changefreq:string, priority:float}>
     */
    private function blogUrls(): array
    {
        $urls = [];

        BlogPost::query()
            ->where('status', 'published')
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now())
            ->orderBy('published_at')
            ->get()
            ->each(function (BlogPost $post) use (&$urls) {
                $path = '/blog/'.$post->slug;

                if ($this->isExcluded($path) || ! $this->isIndexable($path, 'blog', $post->id)) {
                    return;
                }

                $urls[] = [
                    'loc' => $this->canonical->forPath($path),
                    'lastmod' => $post->updated_at?->toAtomString(),
                    'changefreq' => 'weekly',
                    'priority' => 0.7,
                ];
            });

        return $urls;
    }

    /**
     * Whether the path may appear in a sitemap.
     */
    private function isExcluded(string $path): bool
    {
        foreach (self::EXCLUDED_PREFIXES as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return true;
            }
        }

        return false;
    }

    /**
     * Whether the admin has allowed the page to be indexed.
     */
    private function isIndexable(string $path, string $pageType, ?int $entityId = null): bool
    {
        $query = SeoMetadata::query()->where('robots', 'index');

        if ($entityId !== null) {
            $query->where('page_type', $pageType)->where('entity_id', $entityId);
        } else {
            $query->where('page_type', 'page')->where('path', $this->canonical->normalise($path));
        }

        $explicit = $query->first();

        if ($explicit) {
            return true;
        }

        // When the admin has stored a noindex for the page, it is excluded.
        $blocked = SeoMetadata::query()
            ->where('robots', 'noindex')
            ->where(function ($builder) use ($path, $pageType, $entityId) {
                if ($entityId !== null) {
                    $builder->where('page_type', $pageType)->where('entity_id', $entityId);
                } else {
                    $builder->where('page_type', 'page')->where('path', $this->canonical->normalise($path));
                }
            })
            ->first();

        return $blocked === null;
    }

    /**
     * The last modified date of a static page, taken from its metadata row.
     */
    private function pageLastModified(string $path): ?string
    {
        $row = SeoMetadata::query()
            ->where('page_type', 'page')
            ->where('path', $this->canonical->normalise($path))
            ->first();

        return $row?->updated_at?->toAtomString();
    }

    /**
     * A short summary of what the sitemap contains, for the admin panel.
     *
     * @return array<string, int>
     */
    public function counts(): array
    {
        return [
            'pages' => count($this->pageUrls()),
            'services' => count($this->serviceUrls()),
            'categories' => count($this->categoryUrls()),
            'locations' => count($this->locationUrls()),
            'blog' => count($this->blogUrls()),
        ];
    }

    /**
     * The URLs of one sitemap, as a collection.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function collection(string $type): Collection
    {
        return collect($this->urls($type));
    }
}
