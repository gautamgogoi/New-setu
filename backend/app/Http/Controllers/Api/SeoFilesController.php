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
use App\Services\SitemapGenerator;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * The machine readable SEO files.
 *
 * The sitemap index, the child sitemaps, robots.txt and llms.txt are all
 * generated from the real published content at request time. Nothing is
 * hard coded and nothing is cached in a file that could go stale.
 */
class SeoFilesController extends Controller
{
    use InteractsWithApi;

    /**
     * The types of child sitemap that exist.
     *
     * @var array<int, string>
     */
    public const SITEMAP_TYPES = ['pages', 'services', 'categories', 'locations', 'blog'];

    public function __construct(
        private readonly SitemapGenerator $sitemaps,
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The sitemap index.
     */
    public function sitemapIndex(): Response
    {
        return response($this->sitemaps->indexXml(), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
        ]);
    }

    /**
     * One child sitemap.
     */
    public function sitemap(Request $request, string $type): Response
    {
        if (! in_array($type, self::SITEMAP_TYPES, true)) {
            return response('Not found.', 404);
        }

        return response($this->sitemaps->xml($type), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
        ]);
    }

    /**
     * The robots.txt of the site.
     *
     * The admin, dashboard, checkout and account areas are disallowed, and
     * the sitemap index is advertised.
     */
    public function robots(): Response
    {
        $origin = $this->canonical->origin();

        $lines = [
            'User-agent: *',
            'Allow: /',
            'Disallow: /admin',
            'Disallow: /dashboard',
            'Disallow: /partner',
            'Disallow: /api/',
            'Disallow: /setup',
            'Disallow: /login',
            'Disallow: /register',
            'Disallow: /logout',
            'Disallow: /track',
            'Disallow: /pay/',
            'Disallow: /forgot-password',
            'Disallow: /reset-password',
            '',
            'Sitemap: '.$origin.'/sitemaps/index.xml',
        ];

        return response(implode("\n", $lines)."\n", 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
        ]);
    }

    /**
     * The llms.txt of the site.
     *
     * The file describes the site for a large language model: what the
     * business is, which pages exist and which content can be cited. It
     * lists only published content.
     */
    public function llms(): Response
    {
        $origin = $this->canonical->origin();
        $profile = SeoBusinessProfile::primary();

        $lines = [];

        $lines[] = '# '.(($profile?->brand_name ?: $profile?->official_name) ?: 'SetuServe');
        $lines[] = '';

        if ($profile?->business_description) {
            $lines[] = '> '.trim((string) $profile->business_description);
            $lines[] = '';
        } else {
            $lines[] = '> SetuServe is a digital services platform that connects customers in India';
            $lines[] = '> with a network of retail partners, field agents and distributors.';
            $lines[] = '';
        }

        $lines[] = '## Key pages';
        $lines[] = '';

        foreach ([
            '/' => 'Home',
            '/services' => 'The full service catalogue',
            '/blog' => 'Articles and guides',
            '/locations' => 'Locations the platform serves',
            '/become-a-partner' => 'Partner programme',
            '/how-it-works' => 'How the platform works',
            '/about' => 'About the business',
            '/contact' => 'Contact details',
        ] as $path => $label) {
            $lines[] = '- ['.$label.']('.$origin.$path.')';
        }

        $locations = SeoLocation::query()->published()->orderBy('sort_order')->limit(50)->get();

        if ($locations->isNotEmpty()) {
            $lines[] = '';
            $lines[] = '## Locations';
            $lines[] = '';

            foreach ($locations as $location) {
                $lines[] = '- ['.$location->name.']('.$origin.$location->publicPath().')'
                    .($location->description ? ': '.trim(strip_tags((string) $location->description)) : '');
            }
        }

        $contents = SeoContent::query()->published()->orderByDesc('published_at')->limit(50)->get();

        if ($contents->isNotEmpty()) {
            $lines[] = '';
            $lines[] = '## Editorial pages';
            $lines[] = '';

            foreach ($contents as $content) {
                $path = $content->path ?: '/'.ltrim((string) $content->slug, '/');
                $lines[] = '- ['.$content->title.']('.$origin.$path.')'
                    .($content->excerpt ? ': '.trim(strip_tags((string) $content->excerpt)) : '');
            }
        }

        $faqs = SeoFaq::query()->published()->orderBy('display_order')->limit(50)->get();

        if ($faqs->isNotEmpty()) {
            $lines[] = '';
            $lines[] = '## Common questions';
            $lines[] = '';

            foreach ($faqs as $faq) {
                $lines[] = '### '.$faq->question;
                $lines[] = '';
                $lines[] = trim(strip_tags((string) $faq->answer));
                $lines[] = '';
            }
        }

        $socials = SeoSocialProfile::query()->active()->get();

        if ($socials->isNotEmpty()) {
            $lines[] = '';
            $lines[] = '## Official profiles';
            $lines[] = '';

            foreach ($socials as $social) {
                $lines[] = '- ['.($social->label ?: $social->network).']('.$social->url.')';
            }
        }

        $lines[] = '';

        return response(implode("\n", $lines)."\n", 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
        ]);
    }
}
