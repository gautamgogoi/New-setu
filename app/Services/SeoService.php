<?php

namespace App\Services;

use App\Models\SeoMetadata;
use Illuminate\Support\Str;

/**
 * Resolves the SEO metadata of a public page.
 *
 * The resolution order is:
 *
 *  1. The admin managed `seo_metadata` row for the page. This is the single
 *     place the admin edits title, description, canonical, robots, Open Graph
 *     and Twitter values for every page type.
 *  2. The page's own columns — a service already carries `seo_title` and
 *     `seo_description`, a blog post carries its own SEO fields.
 *  3. A generated fallback built from the page's real content.
 *
 * The result always contains a title, a description, a canonical URL and a
 * robots directive, so no public page is ever published without metadata.
 */
class SeoService
{
    public const BRAND = 'SetuServe';

    public const COMPANY = 'ScoreCare Solutions OPC Private Limited';

    public function __construct(
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * The metadata of a static page, addressed by its path.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    public function forPage(string $path, array $fallback = []): array
    {
        $normalised = $this->canonical->normalise($path);

        $stored = SeoMetadata::query()
            ->where('page_type', 'page')
            ->where('path', $normalised)
            ->published()
            ->first();

        return $this->compose($stored, $normalised, $fallback);
    }

    /**
     * The metadata of a service page.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    public function forService(object $service, array $fallback = []): array
    {
        $path = '/services/'.$service->slug;

        $stored = SeoMetadata::query()
            ->where('page_type', 'service')
            ->where('entity_id', $service->id)
            ->published()
            ->first();

        $fallback = array_merge([
            'title' => $service->seo_title ?: $service->name,
            'description' => $service->seo_description ?: $service->short_description ?: $service->description,
        ], $fallback);

        return $this->compose($stored, $path, $fallback);
    }

    /**
     * The metadata of a category page.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    public function forCategory(object $category, array $fallback = []): array
    {
        $path = '/services/category/'.$category->slug;

        $stored = SeoMetadata::query()
            ->where('page_type', 'category')
            ->where('entity_id', $category->id)
            ->published()
            ->first();

        $fallback = array_merge([
            'title' => $category->seo_title ?: $category->name,
            'description' => $category->seo_description ?: $category->description,
        ], $fallback);

        return $this->compose($stored, $path, $fallback);
    }

    /**
     * The metadata of a blog article.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    public function forBlog(object $post, array $fallback = []): array
    {
        $path = '/blog/'.$post->slug;

        $stored = SeoMetadata::query()
            ->where('page_type', 'blog')
            ->where('entity_id', $post->id)
            ->published()
            ->first();

        $fallback = array_merge([
            'title' => $post->seo_title ?: $post->title,
            'description' => $post->seo_description ?: $post->excerpt,
        ], $fallback);

        return $this->compose($stored, $path, $fallback);
    }

    /**
     * The metadata of a location page.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    public function forLocation(object $location, array $fallback = []): array
    {
        $path = $location->publicPath();

        $stored = SeoMetadata::query()
            ->where('page_type', 'location')
            ->where('entity_id', $location->id)
            ->published()
            ->first();

        $fallback = array_merge([
            'title' => $location->meta_title ?: $location->name,
            'description' => $location->meta_description ?: $location->description,
        ], $fallback);

        return $this->compose($stored, $path, $fallback);
    }

    /**
     * Build the final metadata payload.
     *
     * @param  array<string, mixed>  $fallback
     * @return array<string, mixed>
     */
    private function compose(?SeoMetadata $stored, string $path, array $fallback): array
    {
        $fallbackTitle = trim((string) ($fallback['title'] ?? ''));
        $fallbackDescription = trim((string) ($fallback['description'] ?? ''));

        $title = $this->text($stored?->title) ?: $fallbackTitle;
        $description = $this->text($stored?->description) ?: $fallbackDescription;

        if ($title === '') {
            $title = self::BRAND;
        }

        if ($description === '') {
            $description = self::BRAND.' — digital services, loan assistance and partner network across India.';
        }

        $canonical = $this->text($stored?->canonical_url) ?: $this->canonical->forPath($path);

        $robots = $this->text($stored?->robots) ?: 'index';
        $follow = $stored?->is_follow ?? true;

        $robotsDirective = trim($robots === 'noindex' ? 'noindex, follow' : $robots.', '.($follow ? 'follow' : 'nofollow'));

        $ogTitle = $this->text($stored?->og_title) ?: $title;
        $ogDescription = $this->text($stored?->og_description) ?: $description;

        $keywords = [];

        if ($stored) {
            $keywords = $stored->keywordList();
        }

        if ($keywords === [] && ! empty($fallback['keywords'])) {
            $keywords = array_values(array_filter(array_map('trim', (array) $fallback['keywords'])));
        }

        return [
            'title' => Str::limit($title, 70, ''),
            'description' => Str::limit($description, 160, ''),
            'canonical_url' => $canonical,
            'robots' => $robotsDirective,
            'og_title' => $ogTitle,
            'og_description' => Str::limit($ogDescription, 160, ''),
            'og_image' => $this->text($stored?->og_image) ?: null,
            'twitter_card' => $this->text($stored?->twitter_card) ?: 'summary_large_image',
            'keywords' => $keywords,
            'focus_keyword' => $this->text($stored?->focus_keyword) ?: null,
            'schema_type' => $this->text($stored?->schema_type) ?: null,
            'path' => $path,
            'page_type' => $stored?->page_type ?? 'page',
            'entity_id' => $stored?->entity_id,
        ];
    }

    /**
     * A plain string, trimmed.
     */
    private function text(mixed $value): string
    {
        if ($value === null || is_array($value)) {
            return '';
        }

        return trim((string) $value);
    }
}
