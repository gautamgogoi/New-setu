<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoKeyword;
use App\Models\SeoKeywordMapping;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The keyword library and the mapping of a keyword to a page.
 *
 * The keyword volume and difficulty are relative scores between 0 and 100.
 * They are never presented as absolute search counts and never as a ranking
 * forecast.
 */
class SeoKeywordController extends Controller
{
    use InteractsWithApi;

    /**
     * The keyword library.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $query = SeoKeyword::query()->withCount('mappings');

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('intent')) {
            $query->where('intent', $request->input('intent'));
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', $request->input('is_active') === '1' || $request->input('is_active') === true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where('keyword', 'like', '%'.$search.'%');
        }

        $paginator = $query->orderByDesc('volume_score')->orderBy('keyword')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoKeyword $row) => $this->present($row))->all(),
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
     * Create a keyword.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'keyword' => ['required', 'string', 'max:191', 'unique:seo_keywords,keyword'],
            'category' => ['required', 'in:'.implode(',', SeoKeyword::categories())],
            'intent' => ['required', 'in:'.implode(',', SeoKeyword::intents())],
            'volume_score' => ['required', 'integer', 'min:0', 'max:100'],
            'difficulty_score' => ['required', 'integer', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $data['is_active'] = $data['is_active'] ?? true;

        $keyword = SeoKeyword::create($data);

        $this->audit(
            $request,
            'seo.keyword.create',
            SeoKeyword::class,
            $keyword->id,
            'Keyword added: '.$keyword->keyword
        );

        return $this->ok($this->present($keyword), 201);
    }

    /**
     * Update a keyword.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $keyword = SeoKeyword::findOrFail($id);

        $data = $request->validate([
            'keyword' => ['required', 'string', 'max:191', 'unique:seo_keywords,keyword,'.$keyword->id],
            'category' => ['required', 'in:'.implode(',', SeoKeyword::categories())],
            'intent' => ['required', 'in:'.implode(',', SeoKeyword::intents())],
            'volume_score' => ['required', 'integer', 'min:0', 'max:100'],
            'difficulty_score' => ['required', 'integer', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $keyword->fill($data);
        $keyword->save();

        $this->audit(
            $request,
            'seo.keyword.update',
            SeoKeyword::class,
            $keyword->id,
            'Keyword updated: '.$keyword->keyword
        );

        return $this->ok($this->present($keyword->fresh()));
    }

    /**
     * Delete a keyword and its mappings.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $keyword = SeoKeyword::findOrFail($id);
        $keyword->mappings()->delete();
        $keyword->delete();

        $this->audit(
            $request,
            'seo.keyword.delete',
            SeoKeyword::class,
            $id,
            'Keyword removed: '.$keyword->keyword
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The keywords mapped to a page, or every mapping.
     */
    public function mappings(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.view', ['super_admin', 'admin_staff']);

        $query = SeoKeywordMapping::query()->with('keyword');

        if ($request->filled('page_type')) {
            $query->where('page_type', $request->input('page_type'));
        }

        if ($request->filled('entity_id')) {
            $query->where('entity_id', (int) $request->input('entity_id'));
        }

        $paginator = $query->orderByDesc('is_primary')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoKeywordMapping $row) => [
                'id' => $row->id,
                'seo_keyword_id' => $row->seo_keyword_id,
                'keyword' => $row->keyword?->keyword,
                'category' => $row->keyword?->category,
                'page_type' => $row->page_type,
                'entity_id' => $row->entity_id,
                'path' => $row->path,
                'is_primary' => $row->is_primary,
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * Map a keyword to a page.
     */
    public function storeMapping(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'seo_keyword_id' => ['required', 'integer', 'exists:seo_keywords,id'],
            'page_type' => ['required', 'in:page,service,category,location,blog'],
            'entity_id' => ['nullable', 'integer', 'min:1'],
            'path' => ['nullable', 'string', 'max:255'],
            'is_primary' => ['nullable', 'boolean'],
        ]);

        $data['is_primary'] = $data['is_primary'] ?? false;

        if ($data['is_primary']) {
            // Only one primary keyword per page.
            SeoKeywordMapping::query()
                ->where('page_type', $data['page_type'])
                ->where('entity_id', $data['entity_id'] ?? null)
                ->update(['is_primary' => false]);
        }

        $mapping = SeoKeywordMapping::updateOrCreate(
            [
                'seo_keyword_id' => $data['seo_keyword_id'],
                'page_type' => $data['page_type'],
                'entity_id' => $data['entity_id'] ?? null,
            ],
            [
                'path' => $data['path'] ?? null,
                'is_primary' => $data['is_primary'],
            ]
        );

        $this->audit(
            $request,
            'seo.keyword.mapping',
            SeoKeywordMapping::class,
            $mapping->id,
            'Keyword mapped to '.$mapping->path
        );

        return $this->ok([
            'id' => $mapping->id,
            'seo_keyword_id' => $mapping->seo_keyword_id,
            'page_type' => $mapping->page_type,
            'entity_id' => $mapping->entity_id,
            'path' => $mapping->path,
            'is_primary' => $mapping->is_primary,
        ], 201);
    }

    /**
     * Remove a mapping.
     */
    public function destroyMapping(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $mapping = SeoKeywordMapping::findOrFail($id);
        $mapping->delete();

        $this->audit(
            $request,
            'seo.keyword.mapping.delete',
            SeoKeywordMapping::class,
            $id,
            'Keyword mapping removed'
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(SeoKeyword $row): array
    {
        return [
            'id' => $row->id,
            'keyword' => $row->keyword,
            'category' => $row->category,
            'intent' => $row->intent,
            'volume_score' => (int) $row->volume_score,
            'difficulty_score' => (int) $row->difficulty_score,
            'notes' => $row->notes,
            'is_active' => (bool) $row->is_active,
            'mappings_count' => $row->mappings_count ?? $row->mappings()->count(),
            'created_at' => $row->created_at?->toIso8601String(),
        ];
    }
}
