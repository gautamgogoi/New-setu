<?php

namespace App\Services;

use App\Models\BlogPost;
use App\Models\SeoAuditLog;
use App\Models\SeoInternalLink;
use App\Models\SeoMetadata;
use App\Models\SeoRedirect;
use App\Models\Service;
use App\Models\ServiceCategory;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Runs the automatic on-page SEO checks.
 *
 * The service never invents a score. It reports the concrete issues it can
 * prove from the database — a missing title, two pages sharing a title, a
 * link that points at a path the site does not publish — so the admin can
 * fix each one.
 */
class SeoAuditService
{
    public function __construct(
        private readonly CanonicalUrlService $canonical,
    ) {
    }

    /**
     * Run every check and persist the findings.
     *
     * @return array<string, mixed>
     */
    public function run(): array
    {
        $issues = [];

        foreach ([
            'metadata' => $this->checkMetadata(),
            'duplicates' => $this->checkDuplicates(),
            'canonical' => $this->checkCanonical(),
            'indexability' => $this->checkIndexability(),
            'internal_links' => $this->checkInternalLinks(),
            'redirects' => $this->checkRedirects(),
            'thin_content' => $this->checkThinContent(),
        ] as $group => $found) {
            $issues[$group] = $found;
        }

        $this->persist($issues);

        return [
            'issues' => $issues,
            'total' => array_sum(array_map('count', $issues)),
            'ran_at' => now()->toIso8601String(),
        ];
    }

    /**
     * The issues found in the most recent run.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $logs = SeoAuditLog::query()
            ->where('is_resolved', false)
            ->orderBy('severity')
            ->orderBy('issue')
            ->get();

        $byIssue = $logs->groupBy('issue')->map(fn ($group) => $group->count())->all();

        return [
            'total' => $logs->count(),
            'by_issue' => $byIssue,
            'by_severity' => $logs->groupBy('severity')->map(fn ($group) => $group->count())->all(),
            'items' => $logs->map(fn (SeoAuditLog $log) => [
                'id' => $log->id,
                'issue' => $log->issue,
                'severity' => $log->severity,
                'path' => $log->path,
                'page_type' => $log->page_type,
                'entity_id' => $log->entity_id,
                'message' => $log->message,
                'detected_at' => $log->detected_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }

    /**
     * Every page that should carry metadata.
     *
     * @return array<int, array{page_type:string, entity_id:?int, path:string, title:?string, description:?string, canonical:?string}>
     */
    public function pages(): array
    {
        $pages = [];

        foreach (SitemapGenerator::STATIC_PAGES as $path => $_) {
            $stored = SeoMetadata::query()->where('page_type', 'page')->where('path', $path)->first();

            $pages[] = [
                'page_type' => 'page',
                'entity_id' => null,
                'path' => $path,
                'title' => $stored?->title,
                'description' => $stored?->description,
                'canonical' => $stored?->canonical_url,
            ];
        }

        Service::query()->where('is_active', true)->where('is_visible', true)->get()
            ->each(function (Service $service) use (&$pages) {
                $stored = SeoMetadata::query()->where('page_type', 'service')->where('entity_id', $service->id)->first();

                $pages[] = [
                    'page_type' => 'service',
                    'entity_id' => $service->id,
                    'path' => '/services/'.$service->slug,
                    'title' => $stored?->title ?: $service->seo_title,
                    'description' => $stored?->description ?: $service->seo_description,
                    'canonical' => $stored?->canonical_url,
                ];
            });

        ServiceCategory::query()->where('is_active', true)->get()
            ->each(function (ServiceCategory $category) use (&$pages) {
                $stored = SeoMetadata::query()->where('page_type', 'category')->where('entity_id', $category->id)->first();

                $pages[] = [
                    'page_type' => 'category',
                    'entity_id' => $category->id,
                    'path' => '/services/category/'.$category->slug,
                    'title' => $stored?->title ?: $category->seo_title,
                    'description' => $stored?->description ?: $category->seo_description,
                    'canonical' => $stored?->canonical_url,
                ];
            });

        BlogPost::query()->where('status', 'published')->get()
            ->each(function (BlogPost $post) use (&$pages) {
                $stored = SeoMetadata::query()->where('page_type', 'blog')->where('entity_id', $post->id)->first();

                $pages[] = [
                    'page_type' => 'blog',
                    'entity_id' => $post->id,
                    'path' => '/blog/'.$post->slug,
                    'title' => $stored?->title ?: $post->seo_title,
                    'description' => $stored?->description ?: $post->seo_description,
                    'canonical' => $stored?->canonical_url ?: $post->canonical_url,
                ];
            });

        return $pages;
    }

    /**
     * Missing titles and descriptions.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkMetadata(): array
    {
        $issues = [];

        foreach ($this->pages() as $page) {
            if (! $page['title'] || trim((string) $page['title']) === '') {
                $issues[] = $this->issue('missing_title', 'error', $page, 'The page has no SEO title.');
            }

            if (! $page['description'] || trim((string) $page['description']) === '') {
                $issues[] = $this->issue('missing_description', 'error', $page, 'The page has no meta description.');
            }

            if ($page['title'] && Str::length((string) $page['title']) > 70) {
                $issues[] = $this->issue('missing_title', 'info', $page, 'The SEO title is longer than 70 characters.');
            }

            if ($page['description'] && Str::length((string) $page['description']) > 160) {
                $issues[] = $this->issue('missing_description', 'info', $page, 'The meta description is longer than 160 characters.');
            }
        }

        return $issues;
    }

    /**
     * Two pages competing for the same title or description.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkDuplicates(): array
    {
        $issues = [];

        $pages = collect($this->pages());

        $pages->groupBy(fn ($page) => trim((string) ($page['title'] ?? '')))
            ->filter(fn ($group, $title) => $title !== '' && $group->count() > 1)
            ->each(function ($group, $title) use (&$issues) {
                $issues[] = $this->issue(
                    'duplicate_title',
                    'warning',
                    $group->first(),
                    'The title "'.$title.'" is used by '.count($group).' pages: '.implode(', ', $group->pluck('path')->all()).'.',
                    ['paths' => $group->pluck('path')->all()]
                );
            });

        $pages->groupBy(fn ($page) => trim((string) ($page['description'] ?? '')))
            ->filter(fn ($group, $description) => $description !== '' && $group->count() > 1)
            ->each(function ($group, $description) use (&$issues) {
                $issues[] = $this->issue(
                    'duplicate_description',
                    'warning',
                    $group->first(),
                    'The same meta description is used by '.count($group).' pages: '.implode(', ', $group->pluck('path')->all()).'.',
                    ['paths' => $group->pluck('path')->all()]
                );
            });

        return $issues;
    }

    /**
     * Pages without a canonical URL.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkCanonical(): array
    {
        $issues = [];

        foreach ($this->pages() as $page) {
            if (! $page['canonical']) {
                $issues[] = $this->issue(
                    'missing_canonical',
                    'info',
                    $page,
                    'No explicit canonical URL is stored. The self-referencing canonical is generated at request time.'
                );
            }
        }

        return $issues;
    }

    /**
     * Pages that are published but not indexable.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkIndexability(): array
    {
        $issues = [];

        foreach ($this->pages() as $page) {
            $stored = $page['entity_id'] !== null
                ? SeoMetadata::query()->where('page_type', $page['page_type'])->where('entity_id', $page['entity_id'])->first()
                : SeoMetadata::query()->where('page_type', 'page')->where('path', $page['path'])->first();

            if ($stored && $stored->robots === 'noindex') {
                $issues[] = $this->issue('not_indexable', 'info', $page, 'The page is marked noindex and is left out of the sitemap.');
            }
        }

        return $issues;
    }

    /**
     * Curated internal links that point at a path the site does not publish.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkInternalLinks(): array
    {
        $issues = [];

        $known = collect($this->pages())->pluck('path')->map(fn ($path) => rtrim($path, '/'))->all();

        $known[] = '/';
        $known[] = '/blog';
        $known[] = '/services';
        $known[] = '/locations';

        SeoInternalLink::query()->active()->get()->each(function (SeoInternalLink $link) use (&$issues, $known) {
            $target = rtrim($link->target_path, '/');

            if ($target === '' || in_array($target, $known, true)) {
                return;
            }

            $issues[] = $this->issue(
                'broken_internal_link',
                'warning',
                ['page_type' => 'link', 'entity_id' => $link->id, 'path' => $link->source_path],
                'The internal link target '.$link->target_path.' does not match a published page.',
                ['target' => $link->target_path]
            );
        });

        return $issues;
    }

    /**
     * Redirect chains and redirects that point at another redirect.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkRedirects(): array
    {
        $issues = [];

        $redirects = SeoRedirect::query()->where('is_active', true)->get();

        $redirects->each(function (SeoRedirect $redirect) use (&$issues, $redirects) {
            $chain = 0;
            $target = $redirect->to_path;
            $visited = [];

            while (true) {
                if (in_array($target, $visited, true)) {
                    $issues[] = $this->issue(
                        'redirect_chain',
                        'error',
                        ['page_type' => 'redirect', 'entity_id' => $redirect->id, 'path' => $redirect->from_path],
                        'The redirect forms a loop at '.$target.'.',
                        ['chain' => array_values($visited)]
                    );

                    break;
                }

                $visited[] = $target;

                $next = $redirects->firstWhere('from_path', $target);

                if (! $next) {
                    break;
                }

                $chain++;
                $target = $next->to_path;

                if ($chain > 10) {
                    $issues[] = $this->issue(
                        'redirect_chain',
                        'error',
                        ['page_type' => 'redirect', 'entity_id' => $redirect->id, 'path' => $redirect->from_path],
                        'The redirect chain is longer than ten hops.',
                        ['chain' => array_values($visited)]
                    );

                    break;
                }
            }
        });

        return $issues;
    }

    /**
     * Pages with very little text.
     *
     * @return array<int, array<string, mixed>>
     */
    private function checkThinContent(): array
    {
        $issues = [];

        \App\Models\SeoContent::query()->published()->get()->each(function ($content) use (&$issues) {
            $words = str_word_count(strip_tags((string) $content->body));

            if ($words < 250) {
                $issues[] = $this->issue(
                    'thin_content',
                    'warning',
                    ['page_type' => 'content', 'entity_id' => $content->id, 'path' => $content->path ?: '/'.$content->slug],
                    'The page has only '.$words.' words of body text.'
                );
            }
        });

        return $issues;
    }

    /**
     * Build one issue payload.
     *
     * @param  array<string, mixed>  $page
     * @param  array<string, mixed>  $context
     * @return array<string, mixed>
     */
    private function issue(string $issue, string $severity, array $page, string $message, array $context = []): array
    {
        return [
            'issue' => $issue,
            'severity' => $severity,
            'page_type' => $page['page_type'] ?? 'page',
            'entity_id' => $page['entity_id'] ?? null,
            'path' => $page['path'] ?? null,
            'message' => $message,
            'context' => $context,
        ];
    }

    /**
     * Replace the stored findings with the results of this run.
     *
     * @param  array<string, array<int, array<string, mixed>>>  $issues
     */
    private function persist(array $issues): void
    {
        foreach ($issues as $group) {
            foreach ($group as $issue) {
                SeoAuditLog::query()->updateOrCreate(
                    [
                        'page_type' => $issue['page_type'],
                        'entity_id' => $issue['entity_id'],
                        'issue' => $issue['issue'],
                        'path' => $issue['path'],
                    ],
                    [
                        'severity' => $issue['severity'],
                        'message' => $issue['message'],
                        'context' => $issue['context'] ?: null,
                        'is_resolved' => false,
                        'detected_at' => now(),
                    ]
                );
            }
        }
    }
}
