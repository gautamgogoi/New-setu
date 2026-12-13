<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoInternalLink;
use App\Models\SeoRedirect;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The redirects and the curated internal links.
 *
 * A redirect never points at itself and never forms a chain longer than one
 * hop. Both rules are checked before a redirect is saved, because a loop in
 * the redirect table takes the whole site offline for the affected path.
 */
class SeoRedirectController extends Controller
{
    use InteractsWithApi;

    /**
     * The redirects.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.redirects', ['super_admin', 'admin_staff']);

        $query = SeoRedirect::query();

        if ($request->filled('is_active')) {
            $query->where('is_active', $request->input('is_active') === '1' || $request->input('is_active') === true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('from_path', 'like', '%'.$search.'%')
                ->orWhere('to_path', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderByDesc('updated_at')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoRedirect $row) => [
                'id' => $row->id,
                'from_path' => $row->from_path,
                'to_path' => $row->to_path,
                'status_code' => (int) $row->status_code,
                'is_active' => (bool) $row->is_active,
                'hit_count' => (int) $row->hit_count,
                'last_hit_at' => $row->last_hit_at?->toIso8601String(),
                'notes' => $row->notes,
            ])->all(),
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
     * Create a redirect.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.redirects', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'from_path' => ['required', 'string', 'max:255', 'unique:seo_redirects,from_path'],
            'to_path' => ['required', 'string', 'max:255'],
            'status_code' => ['required', 'in:301,302'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $data['from_path'] = '/'.ltrim((string) $data['from_path'], '/');
        $data['to_path'] = '/'.ltrim((string) $data['to_path'], '/');
        $data['is_active'] = $data['is_active'] ?? true;

        $problem = $this->chainProblem($data['from_path'], $data['to_path']);

        if ($problem !== null) {
            return $this->fail($problem, 422);
        }

        $redirect = SeoRedirect::create($data);

        $this->audit(
            $request,
            'seo.redirect.create',
            SeoRedirect::class,
            $redirect->id,
            'Redirect created: '.$redirect->from_path.' → '.$redirect->to_path
        );

        return $this->ok([
            'id' => $redirect->id,
            'from_path' => $redirect->from_path,
            'to_path' => $redirect->to_path,
            'status_code' => (int) $redirect->status_code,
            'is_active' => (bool) $redirect->is_active,
        ], 201);
    }

    /**
     * Update a redirect.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.redirects', ['super_admin', 'admin_staff']);

        $redirect = SeoRedirect::findOrFail($id);

        $data = $request->validate([
            'from_path' => ['required', 'string', 'max:255', 'unique:seo_redirects,from_path,'.$redirect->id],
            'to_path' => ['required', 'string', 'max:255'],
            'status_code' => ['required', 'in:301,302'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $data['from_path'] = '/'.ltrim((string) $data['from_path'], '/');
        $data['to_path'] = '/'.ltrim((string) $data['to_path'], '/');

        $problem = $this->chainProblem($data['from_path'], $data['to_path'], $redirect->id);

        if ($problem !== null) {
            return $this->fail($problem, 422);
        }

        $redirect->fill($data);
        $redirect->save();

        $this->audit(
            $request,
            'seo.redirect.update',
            SeoRedirect::class,
            $redirect->id,
            'Redirect updated: '.$redirect->from_path.' → '.$redirect->to_path
        );

        return $this->ok(['id' => $redirect->id]);
    }

    /**
     * Delete a redirect.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.redirects', ['super_admin', 'admin_staff']);

        $redirect = SeoRedirect::findOrFail($id);
        $redirect->delete();

        $this->audit(
            $request,
            'seo.redirect.delete',
            SeoRedirect::class,
            $id,
            'Redirect removed: '.$redirect->from_path
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The curated internal links.
     */
    public function links(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $query = SeoInternalLink::query();

        if ($request->filled('is_active')) {
            $query->where('is_active', $request->input('is_active') === '1' || $request->input('is_active') === true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('source_path', 'like', '%'.$search.'%')
                ->orWhere('target_path', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderBy('source_path')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoInternalLink $row) => [
                'id' => $row->id,
                'source_path' => $row->source_path,
                'target_path' => $row->target_path,
                'anchor_text' => $row->anchor_text,
                'placement' => $row->placement,
                'is_active' => (bool) $row->is_active,
            ])->all(),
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
     * Create an internal link.
     */
    public function storeLink(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'source_path' => ['required', 'string', 'max:255'],
            'target_path' => ['required', 'string', 'max:255'],
            'anchor_text' => ['nullable', 'string', 'max:190'],
            'placement' => ['required', 'in:contextual,navigation,footer,body'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $data['source_path'] = '/'.ltrim((string) $data['source_path'], '/');
        $data['target_path'] = '/'.ltrim((string) $data['target_path'], '/');
        $data['is_active'] = $data['is_active'] ?? true;

        if ($data['source_path'] === $data['target_path']) {
            return $this->fail('A page cannot link to itself.', 422);
        }

        $link = SeoInternalLink::updateOrCreate(
            ['source_path' => $data['source_path'], 'target_path' => $data['target_path']],
            [
                'anchor_text' => $data['anchor_text'] ?? null,
                'placement' => $data['placement'],
                'is_active' => $data['is_active'],
            ]
        );

        $this->audit(
            $request,
            'seo.internal_link.create',
            SeoInternalLink::class,
            $link->id,
            'Internal link saved: '.$link->source_path.' → '.$link->target_path
        );

        return $this->ok(['id' => $link->id], 201);
    }

    /**
     * Update an internal link.
     */
    public function updateLink(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $link = SeoInternalLink::findOrFail($id);

        $data = $request->validate([
            'source_path' => ['required', 'string', 'max:255'],
            'target_path' => ['required', 'string', 'max:255'],
            'anchor_text' => ['nullable', 'string', 'max:190'],
            'placement' => ['required', 'in:contextual,navigation,footer,body'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $link->fill($data);
        $link->save();

        $this->audit(
            $request,
            'seo.internal_link.update',
            SeoInternalLink::class,
            $link->id,
            'Internal link updated'
        );

        return $this->ok(['id' => $link->id]);
    }

    /**
     * Delete an internal link.
     */
    public function destroyLink(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.edit', ['super_admin', 'admin_staff']);

        $link = SeoInternalLink::findOrFail($id);
        $link->delete();

        $this->audit(
            $request,
            'seo.internal_link.delete',
            SeoInternalLink::class,
            $id,
            'Internal link removed'
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * Detect a redirect that points at itself or that forms a chain.
     */
    private function chainProblem(string $from, string $to, ?int $ignoreId = null): ?string
    {
        if ($from === $to) {
            return 'A redirect cannot point at itself.';
        }

        $redirects = SeoRedirect::query()
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->pluck('to_path', 'from_path');

        if ($redirects->has($to)) {
            return 'The target path already redirects somewhere else. Redirect chains are not allowed.';
        }

        $visited = [$from];
        $target = $to;
        $hops = 0;

        while ($redirects->has($target)) {
            if (in_array($target, $visited, true)) {
                return 'This redirect would create a loop.';
            }

            $visited[] = $target;
            $target = $redirects->get($target);
            $hops++;

            if ($hops > 5) {
                return 'This redirect would create a chain that is too long.';
            }
        }

        return null;
    }
}
