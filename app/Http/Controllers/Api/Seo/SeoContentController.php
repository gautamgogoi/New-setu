<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoContent;
use App\Models\SeoFaq;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The editorial content library and the FAQ library.
 *
 * The content library holds the pages that are not services, not locations
 * and not blog articles — the partner recruitment pages and the long form
 * guides. The FAQ library is the single source of the questions that appear
 * on the service, category and location pages.
 */
class SeoContentController extends Controller
{
    use InteractsWithApi;

    /**
     * The editorial pages.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $query = SeoContent::query();

        if ($request->filled('content_type')) {
            $query->where('content_type', $request->input('content_type'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('title', 'like', '%'.$search.'%')
                ->orWhere('slug', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderByDesc('updated_at')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoContent $row) => $this->present($row))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * One editorial page.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        return $this->ok($this->present(SeoContent::findOrFail($id)));
    }

    /**
     * Create an editorial page.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $this->validated($request);

        $data['slug'] = $data['slug'] ?: Str::slug($data['title']);

        if (SeoContent::query()->where('slug', $data['slug'])->exists()) {
            $data['slug'] = $data['slug'].'-'.substr(md5((string) microtime(true)), 0, 6);
        }

        $data['author_id'] = $request->user()?->id;
        $data['updated_by'] = $request->user()?->id;

        $content = SeoContent::create($data);

        $this->audit(
            $request,
            'seo.content.create',
            SeoContent::class,
            $content->id,
            'Content page created: '.$content->title
        );

        return $this->ok($this->present($content->fresh()), 201);
    }

    /**
     * Update an editorial page.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $content = SeoContent::findOrFail($id);
        $data = $this->validated($request);

        if (! empty($data['slug'])) {
            $data['slug'] = SeoContent::query()
                ->where('slug', $data['slug'])
                ->where('id', '!=', $content->id)
                ->exists()
                ? $data['slug'].'-'.substr(md5((string) microtime(true)), 0, 6)
                : $data['slug'];
        }

        $data['updated_by'] = $request->user()?->id;
        $data['updated_display_at'] = now();

        $content->fill($data);
        $content->save();

        $this->audit(
            $request,
            'seo.content.update',
            SeoContent::class,
            $content->id,
            'Content page updated: '.$content->title
        );

        return $this->ok($this->present($content->fresh()));
    }

    /**
     * Delete an editorial page.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $content = SeoContent::findOrFail($id);
        $content->delete();

        $this->audit(
            $request,
            'seo.content.delete',
            SeoContent::class,
            $id,
            'Content page removed: '.$content->title
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The FAQ library.
     */
    public function faqs(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.faq', ['super_admin', 'admin_staff']);

        $query = SeoFaq::query();

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('is_published')) {
            $query->where('is_published', $request->input('is_published') === '1' || $request->input('is_published') === true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('question', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderBy('category')->orderBy('display_order')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoFaq $row) => $this->presentFaq($row))->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Create a FAQ entry.
     */
    public function storeFaq(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.faq', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'question' => ['required', 'string', 'max:255'],
            'answer' => ['required', 'string', 'max:10000'],
            'category' => ['required', 'string', 'max:80'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'service_category_id' => ['nullable', 'integer', 'exists:service_categories,id'],
            'seo_location_id' => ['nullable', 'integer', 'exists:seo_locations,id'],
            'is_published' => ['nullable', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $data['is_published'] = $data['is_published'] ?? true;
        $data['display_order'] = $data['display_order'] ?? 0;
        $data['slug'] = Str::slug($data['question']);

        $faq = SeoFaq::create($data);

        $this->audit(
            $request,
            'seo.faq.create',
            SeoFaq::class,
            $faq->id,
            'FAQ added: '.$faq->question
        );

        return $this->ok($this->presentFaq($faq), 201);
    }

    /**
     * Update a FAQ entry.
     */
    public function updateFaq(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.faq', ['super_admin', 'admin_staff']);

        $faq = SeoFaq::findOrFail($id);

        $data = $request->validate([
            'question' => ['required', 'string', 'max:255'],
            'answer' => ['required', 'string', 'max:10000'],
            'category' => ['required', 'string', 'max:80'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'service_category_id' => ['nullable', 'integer', 'exists:service_categories,id'],
            'seo_location_id' => ['nullable', 'integer', 'exists:seo_locations,id'],
            'is_published' => ['nullable', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $faq->fill($data);
        $faq->save();

        $this->audit(
            $request,
            'seo.faq.update',
            SeoFaq::class,
            $faq->id,
            'FAQ updated: '.$faq->question
        );

        return $this->ok($this->presentFaq($faq->fresh()));
    }

    /**
     * Delete a FAQ entry.
     */
    public function destroyFaq(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.faq', ['super_admin', 'admin_staff']);

        $faq = SeoFaq::findOrFail($id);
        $faq->delete();

        $this->audit(
            $request,
            'seo.faq.delete',
            SeoFaq::class,
            $id,
            'FAQ removed: '.$faq->question
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'content_type' => ['required', 'string', 'max:60'],
            'category' => ['nullable', 'string', 'max:60'],
            'locale' => ['nullable', 'string', 'max:10'],
            'effective_date' => ['nullable', 'date'],
            'footer_visible' => ['nullable', 'boolean'],
            'footer_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'slug' => ['nullable', 'string', 'max:190'],
            'title' => ['required', 'string', 'max:255'],
            'excerpt' => ['nullable', 'string', 'max:2000'],
            'body' => ['nullable', 'string', 'max:500000'],
            'path' => ['nullable', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:2000'],
            'focus_keyword' => ['nullable', 'string', 'max:160'],
            'canonical_url' => ['nullable', 'string', 'max:255'],
            'og_image' => ['nullable', 'string', 'max:255'],
            'schema_type' => ['nullable', 'string', 'max:60'],
            'status' => ['required', 'in:draft,published'],
            'published_at' => ['nullable', 'date'],
        ]);

        $data['slug'] = $data['slug'] ?? null;
        $data['path'] = $data['path'] ?? null;
        $data['category'] = ($data['category'] ?? '') !== '' ? $data['category'] : null;
        $data['locale'] = $data['locale'] ?: 'en';
        $data['footer_visible'] = (bool) ($data['footer_visible'] ?? false);
        $data['footer_order'] = (int) ($data['footer_order'] ?? 0);

        if ($data['status'] === 'published' && empty($data['published_at'])) {
            $data['published_at'] = now();
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function present(SeoContent $row): array
    {
        return [
            'id' => $row->id,
            'content_type' => $row->content_type,
            'category' => $row->category,
            'locale' => $row->locale ?: 'en',
            'effective_date' => $row->effective_date?->toDateString(),
            'footer_visible' => (bool) $row->footer_visible,
            'footer_order' => (int) $row->footer_order,
            'slug' => $row->slug,
            'title' => $row->title,
            'excerpt' => $row->excerpt,
            'body' => $row->body,
            'path' => $row->path ?: '/'.ltrim((string) $row->slug, '/'),
            'meta_title' => $row->meta_title,
            'meta_description' => $row->meta_description,
            'focus_keyword' => $row->focus_keyword,
            'canonical_url' => $row->canonical_url,
            'og_image' => $row->og_image,
            'schema_type' => $row->schema_type,
            'status' => $row->status,
            'published_at' => $row->published_at?->toIso8601String(),
            'updated_display_at' => $row->updated_display_at?->toIso8601String(),
            'word_count' => str_word_count(strip_tags((string) $row->body)),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function presentFaq(SeoFaq $row): array
    {
        return [
            'id' => $row->id,
            'question' => $row->question,
            'answer' => $row->answer,
            'category' => $row->category,
            'slug' => $row->slug,
            'service_id' => $row->service_id,
            'service_category_id' => $row->service_category_id,
            'seo_location_id' => $row->seo_location_id,
            'is_published' => (bool) $row->is_published,
            'display_order' => (int) $row->display_order,
        ];
    }
}
