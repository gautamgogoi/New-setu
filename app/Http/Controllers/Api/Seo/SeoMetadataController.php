<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoMetadata;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The editor of the metadata of every public page.
 *
 * A metadata row is addressed by `page_type` plus either `entity_id` (a
 * service, a category, a location or a blog article) or `path` (a static
 * page). The same editor therefore serves every page type.
 */
class SeoMetadataController extends Controller
{
    use InteractsWithApi;

    /**
     * The stored metadata rows.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $query = SeoMetadata::query();

        if ($request->filled('page_type')) {
            $query->where('page_type', $request->input('page_type'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('path', 'like', '%'.$search.'%')
                ->orWhere('title', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderByDesc('updated_at')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoMetadata $row) => $this->present($row))->all(),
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
     * One metadata row.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        return $this->ok($this->present(SeoMetadata::findOrFail($id)));
    }

    /**
     * Create or update the metadata of a page.
     *
     * The row is upserted on `page_type` + `entity_id` + `path`, so the
     * admin can save the same page twice without creating a duplicate.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $this->validated($request);

        $existing = SeoMetadata::query()
            ->where('page_type', $data['page_type'])
            ->where('path', $data['path'])
            ->when($data['entity_id'] !== null, fn ($q) => $q->where('entity_id', $data['entity_id']))
            ->when($data['entity_id'] === null, fn ($q) => $q->whereNull('entity_id'))
            ->first();

        if ($existing) {
            $existing->fill($data);
            $existing->save();
            $row = $existing;
            $created = false;
        } else {
            $row = SeoMetadata::create($data);
            $created = true;
        }

        $this->audit(
            $request,
            $created ? 'seo.metadata.create' : 'seo.metadata.update',
            SeoMetadata::class,
            $row->id,
            'SEO metadata saved for '.$row->path
        );

        return $this->ok($this->present($row->fresh()), $created ? 201 : 200);
    }

    /**
     * Update a metadata row.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $row = SeoMetadata::findOrFail($id);
        $row->fill($this->validated($request));
        $row->save();

        $this->audit(
            $request,
            'seo.metadata.update',
            SeoMetadata::class,
            $row->id,
            'SEO metadata updated for '.$row->path
        );

        return $this->ok($this->present($row->fresh()));
    }

    /**
     * Delete a metadata row. The page then falls back to its own columns.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $row = SeoMetadata::findOrFail($id);
        $row->delete();

        $this->audit(
            $request,
            'seo.metadata.delete',
            SeoMetadata::class,
            $id,
            'SEO metadata removed for '.$row->path
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * Validate and normalise the payload.
     *
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'page_type' => ['required', 'in:page,service,category,location,blog'],
            'entity_id' => ['nullable', 'integer', 'min:1'],
            'path' => ['required', 'string', 'max:255'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:2000'],
            'focus_keyword' => ['nullable', 'string', 'max:160'],
            'secondary_keywords' => ['nullable', 'array'],
            'secondary_keywords.*' => ['string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:255'],
            'canonical_url' => ['nullable', 'string', 'max:255'],
            'og_title' => ['nullable', 'string', 'max:255'],
            'og_description' => ['nullable', 'string', 'max:2000'],
            'og_image' => ['nullable', 'string', 'max:255'],
            'twitter_card' => ['nullable', 'in:summary,summary_large_image'],
            'robots' => ['nullable', 'in:index,noindex'],
            'is_follow' => ['nullable', 'boolean'],
            'schema_type' => ['nullable', 'string', 'max:60'],
            'status' => ['nullable', 'in:draft,published'],
            'published_at' => ['nullable', 'date'],
        ]);

        $data['path'] = '/'.ltrim((string) $data['path'], '/');
        $data['secondary_keywords'] = $data['secondary_keywords'] ?? [];
        $data['robots'] = $data['robots'] ?? 'index';
        $data['is_follow'] = $data['is_follow'] ?? true;
        $data['twitter_card'] = $data['twitter_card'] ?? 'summary_large_image';
        $data['status'] = $data['status'] ?? 'published';
        $data['entity_id'] = $data['entity_id'] ?? null;

        if ($data['status'] === 'published' && empty($data['published_at'])) {
            $data['published_at'] = now();
        }

        // The keyword list is stored as a JSON array.
        $data['secondary_keywords'] = array_values(array_filter(array_map(
            fn ($keyword) => trim((string) $keyword),
            (array) $data['secondary_keywords']
        )));

        $data['description'] = trim((string) $data['description']);

        if (Str::length($data['title']) > 70) {
            $data['title'] = Str::limit($data['title'], 70, '');
        }

        if (Str::length($data['description']) > 160) {
            $data['description'] = Str::limit($data['description'], 160, '');
        }

        return $data;
    }

    /**
     * The public payload of one metadata row.
     *
     * @return array<string, mixed>
     */
    private function present(SeoMetadata $row): array
    {
        return [
            'id' => $row->id,
            'page_type' => $row->page_type,
            'entity_id' => $row->entity_id,
            'path' => $row->path,
            'title' => $row->title,
            'description' => $row->description,
            'focus_keyword' => $row->focus_keyword,
            'secondary_keywords' => $row->keywordList(),
            'slug' => $row->slug,
            'canonical_url' => $row->canonical_url,
            'og_title' => $row->og_title,
            'og_description' => $row->og_description,
            'og_image' => $row->og_image,
            'twitter_card' => $row->twitter_card,
            'robots' => $row->robots,
            'is_follow' => $row->is_follow,
            'schema_type' => $row->schema_type,
            'status' => $row->status,
            'published_at' => $row->published_at?->toIso8601String(),
            'updated_at' => $row->updated_at?->toIso8601String(),
        ];
    }
}
