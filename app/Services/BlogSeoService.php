<?php

namespace App\Services;

use App\Models\BlogPost;
use Illuminate\Support\Str;

/**
 * Builds the local (geo targeted) and global (brand / national) SEO payloads
 * for every blog post.
 *
 * Every post receives both scopes:
 *  - local_seo  : city / state / service level metadata used for geo targeted
 *                 searches (for example "CIBIL report in Nagpur").
 *  - global_seo : national level metadata, Open Graph, Twitter and robots
 *                 directives used for brand and discovery searches.
 *
 * Admins may override any field in the admin blog form. Anything left blank is
 * generated automatically so no published post is ever missing SEO metadata.
 */
class BlogSeoService
{
    public const BRAND = 'SetuServe';

    public const COMPANY = 'ScoreCare Solutions OPC Private Limited';

    public const DEFAULT_CITY = 'India';

    /**
     * Build the merged local + global SEO payload for a post.
     *
     * @return array{local: array<string, mixed>, global: array<string, mixed>}
     */
    public function resolve(BlogPost $post): array
    {
        $storedLocal = is_array($post->local_seo) ? $post->local_seo : [];
        $storedGlobal = is_array($post->global_seo) ? $post->global_seo : [];

        $local = $this->buildLocal($post, $storedLocal);
        $global = $this->buildGlobal($post, $storedGlobal);

        return ['local' => $local, 'global' => $global];
    }

    /**
     * Persist the generated SEO payload onto the post (without touching the
     * values an admin typed in).
     *
     * @param  array<string, mixed>  $localInput
     * @param  array<string, mixed>  $globalInput
     */
    public function apply(BlogPost $post, array $localInput = [], array $globalInput = []): BlogPost
    {
        $local = $this->buildLocal($post, array_merge(
            is_array($post->local_seo) ? $post->local_seo : [],
            $this->normaliseInput($localInput),
        ));

        $global = $this->buildGlobal($post, array_merge(
            is_array($post->global_seo) ? $post->global_seo : [],
            $this->normaliseInput($globalInput),
        ));

        $post->local_seo = $local;
        $post->global_seo = $global;

        return $post;
    }

    /**
     * @param  array<string, mixed>  $stored
     * @return array<string, mixed>
     */
    private function buildLocal(BlogPost $post, array $stored): array
    {
        $focus = trim((string) ($post->focus_keyword ?: $post->title));
        $city = $this->str($stored['city'] ?? '');
        $state = $this->str($stored['state'] ?? '');
        $serviceSlug = $this->str($stored['service_slug'] ?? '');

        $baseTitle = trim((string) ($post->seo_title ?: $post->title));
        $localTitle = $this->str($stored['meta_title'] ?? '');
        if ($localTitle === '') {
            $localTitle = $city !== ''
                ? Str::limit($baseTitle.' in '.$city, 70, '')
                : Str::limit($baseTitle, 70, '');
        }

        $description = $this->str($stored['meta_description'] ?? '');
        if ($description === '') {
            $description = $this->str($post->seo_description)
                ?: $this->str($post->excerpt)
                ?: Str::limit(strip_tags((string) $post->content), 155, '');
        }
        if ($city !== '' && ! Str::contains($description, $city)) {
            $description = Str::limit(rtrim($description).' Available in '.($state !== '' ? $state.', ' : '').$city.'.', 158, '');
        }

        $keywords = $this->keywords($stored['keywords'] ?? []);
        if ($keywords === []) {
            $keywords = array_values(array_unique(array_filter([
                $focus,
                $city !== '' ? $focus.' '.$city : null,
                $state !== '' ? $focus.' '.$state : null,
                $serviceSlug !== '' ? Str::of($serviceSlug)->replace('-', ' ')->toString() : null,
            ])));
        }

        return [
            'meta_title' => $localTitle,
            'meta_description' => $description,
            'keywords' => $keywords,
            'city' => $city,
            'state' => $state,
            'service_slug' => $serviceSlug,
        ];
    }

    /**
     * @param  array<string, mixed>  $stored
     * @return array<string, mixed>
     */
    private function buildGlobal(BlogPost $post, array $stored): array
    {
        $focus = trim((string) ($post->focus_keyword ?: $post->title));
        $category = $post->relationLoaded('category') && $post->category
            ? (string) $post->category->name
            : '';

        $title = $this->str($stored['meta_title'] ?? '');
        if ($title === '') {
            $title = $this->str($post->seo_title);
        }
        if ($title === '') {
            $title = Str::limit($post->title.' | '.self::BRAND, 65, '');
        }

        $description = $this->str($stored['meta_description'] ?? '');
        if ($description === '') {
            $description = $this->str($post->seo_description)
                ?: $this->str($post->excerpt)
                ?: Str::limit(strip_tags((string) $post->content), 155, '');
        }

        $keywords = $this->keywords($stored['keywords'] ?? []);
        if ($keywords === []) {
            $keywords = array_values(array_unique(array_filter([
                $focus,
                self::BRAND,
                $category !== '' ? $category.' services' : null,
                'online service partner India',
                'digital service centre India',
            ])));
        }

        $canonical = $this->str($stored['canonical_url'] ?? '') ?: $this->str($post->canonical_url);

        $ogTitle = $this->str($stored['og_title'] ?? '') ?: $title;
        $ogDescription = $this->str($stored['og_description'] ?? '') ?: $description;

        return [
            'meta_title' => $title,
            'meta_description' => $description,
            'keywords' => $keywords,
            'canonical_url' => $canonical,
            'og_title' => $ogTitle,
            'og_description' => $ogDescription,
            'og_type' => 'article',
            'twitter_card' => $this->str($stored['twitter_card'] ?? '') ?: 'summary_large_image',
            'robots' => $this->str($stored['robots'] ?? '') ?: 'index, follow',
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function normaliseInput(array $input): array
    {
        $out = [];

        foreach (['meta_title', 'meta_description', 'city', 'state', 'service_slug', 'canonical_url', 'og_title', 'og_description', 'og_type', 'twitter_card', 'robots'] as $key) {
            if (array_key_exists($key, $input)) {
                $out[$key] = $this->str($input[$key]);
            }
        }

        if (array_key_exists('keywords', $input)) {
            $out['keywords'] = $this->keywords($input['keywords']);
        }

        return $out;
    }

    /**
     * Accepts either an array or a comma separated string.
     *
     * @return array<int, string>
     */
    private function keywords(mixed $value): array
    {
        if (is_string($value)) {
            $value = explode(',', $value);
        }

        if (! is_array($value)) {
            return [];
        }

        $out = [];

        foreach ($value as $item) {
            $item = trim((string) $item);
            if ($item !== '') {
                $out[] = $item;
            }
        }

        return array_values(array_unique($out));
    }

    private function str(mixed $value): string
    {
        if ($value === null || is_array($value)) {
            return '';
        }

        return trim((string) $value);
    }
}
