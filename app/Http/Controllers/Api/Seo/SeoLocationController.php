<?php

namespace App\Http\Controllers\Api\Seo;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\SeoContent;
use App\Models\SeoFaq;
use App\Models\SeoLocation;
use App\Models\SeoServiceArea;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The location manager, the service areas and the FAQ library.
 *
 * A location row is either a genuine office or a service area that is served
 * remotely or through the partner network. The `kind` and the
 * `is_physical_office` flag keep those apart so a service area page can never
 * be read as a company branch.
 */
class SeoLocationController extends Controller
{
    use InteractsWithApi;

    /**
     * The location pages.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $query = SeoLocation::query();

        if ($request->filled('kind')) {
            $query->where('kind', $request->input('kind'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')
                ->orWhere('slug', 'like', '%'.$search.'%'));
        }

        $paginator = $query->orderBy('sort_order')->orderBy('name')->paginate($this->perPage($request));

        return response()->json([
            'data' => collect($paginator->items())->map(fn (SeoLocation $row) => $this->present($row))->all(),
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
     * One location page.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $location = SeoLocation::findOrFail($id);

        return $this->ok([
            'location' => $this->present($location),
            'faqs' => $location->faqs()->where('is_published', true)->orderBy('display_order')->get()
                ->map(fn (SeoFaq $faq) => $this->presentFaq($faq))->all(),
        ]);
    }

    /**
     * Create a location page.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $data = $this->validated($request);

        $data['slug'] = $data['slug'] ?: Str::slug($data['name']);
        $data['slug'] = SeoLocation::query()->where('slug', $data['slug'])->exists()
            ? $data['slug'].'-'.substr(md5((string) microtime(true)), 0, 6)
            : $data['slug'];

        $location = SeoLocation::create($data);

        $this->audit(
            $request,
            'seo.location.create',
            SeoLocation::class,
            $location->id,
            'Location page created: '.$location->name
        );

        return $this->ok($this->present($location->fresh()), 201);
    }

    /**
     * Update a location page.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $location = SeoLocation::findOrFail($id);
        $data = $this->validated($request);

        if (! empty($data['slug'])) {
            $data['slug'] = SeoLocation::query()
                ->where('slug', $data['slug'])
                ->where('id', '!=', $location->id)
                ->exists()
                ? $data['slug'].'-'.substr(md5((string) microtime(true)), 0, 6)
                : $data['slug'];
        }

        $location->fill($data);
        $location->save();

        $this->audit(
            $request,
            'seo.location.update',
            SeoLocation::class,
            $location->id,
            'Location page updated: '.$location->name
        );

        return $this->ok($this->present($location->fresh()));
    }

    /**
     * Delete a location page.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $location = SeoLocation::findOrFail($id);
        $location->delete();

        $this->audit(
            $request,
            'seo.location.delete',
            SeoLocation::class,
            $id,
            'Location page removed: '.$location->name
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * The service areas of the business.
     */
    public function serviceAreas(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $query = SeoServiceArea::query()->with('profile');

        if ($request->filled('seo_business_profile_id')) {
            $query->where('seo_business_profile_id', (int) $request->input('seo_business_profile_id'));
        }

        $areas = $query->orderBy('name')->get();

        return $this->ok([
            'data' => $areas->map(fn (SeoServiceArea $area) => [
                'id' => $area->id,
                'seo_business_profile_id' => $area->seo_business_profile_id,
                'profile_name' => $area->profile?->brand_name ?? $area->profile?->official_name,
                'name' => $area->name,
                'kind' => $area->kind,
                'state' => $area->state,
                'district' => $area->district,
                'description' => $area->description,
                'is_active' => (bool) $area->is_active,
            ])->all(),
        ]);
    }

    /**
     * Create a service area.
     */
    public function storeServiceArea(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $data = $request->validate([
            'seo_business_profile_id' => ['required', 'integer', 'exists:seo_business_profiles,id'],
            'name' => ['required', 'string', 'max:160'],
            'kind' => ['required', 'in:city,district,state,service_area'],
            'state' => ['nullable', 'string', 'max:120'],
            'district' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $data['is_active'] = $data['is_active'] ?? true;

        $area = SeoServiceArea::create($data);

        $this->audit(
            $request,
            'seo.service_area.create',
            SeoServiceArea::class,
            $area->id,
            'Service area added: '.$area->name
        );

        return $this->ok(['id' => $area->id], 201);
    }

    /**
     * Update a service area.
     */
    public function updateServiceArea(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $area = SeoServiceArea::findOrFail($id);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'kind' => ['required', 'in:city,district,state,service_area'],
            'state' => ['nullable', 'string', 'max:120'],
            'district' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $area->fill($data);
        $area->save();

        $this->audit(
            $request,
            'seo.service_area.update',
            SeoServiceArea::class,
            $area->id,
            'Service area updated: '.$area->name
        );

        return $this->ok(['id' => $area->id]);
    }

    /**
     * Delete a service area.
     */
    public function destroyServiceArea(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'seo.locations', ['super_admin', 'admin_staff']);

        $area = SeoServiceArea::findOrFail($id);
        $area->delete();

        $this->audit(
            $request,
            'seo.service_area.delete',
            SeoServiceArea::class,
            $id,
            'Service area removed: '.$area->name
        );

        return $this->ok(['deleted' => true]);
    }

    /**
     * Validate the location payload.
     *
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'kind' => ['required', 'in:'.implode(',', SeoLocation::kinds())],
            'name' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:190'],
            'parent_id' => ['nullable', 'integer', 'exists:seo_locations,id'],
            'state' => ['nullable', 'string', 'max:120'],
            'district' => ['nullable', 'string', 'max:120'],
            'path' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'content' => ['nullable', 'string', 'max:200000'],
            'services' => ['nullable', 'array'],
            'services.*' => ['string', 'max:160'],
            'service_mode' => ['required', 'in:'.implode(',', SeoLocation::serviceModes())],
            'availability_note' => ['nullable', 'string', 'max:2000'],
            'contact_note' => ['nullable', 'string', 'max:2000'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:2000'],
            'canonical_url' => ['nullable', 'string', 'max:255'],
            'og_image' => ['nullable', 'string', 'max:255'],
            'focus_keyword' => ['nullable', 'string', 'max:160'],
            'is_physical_office' => ['nullable', 'boolean'],
            'latitude' => ['nullable', 'string', 'max:20'],
            'longitude' => ['nullable', 'string', 'max:20'],
            'phone' => ['nullable', 'string', 'max:40'],
            'status' => ['required', 'in:draft,published'],
            'published_at' => ['nullable', 'date'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $data['is_physical_office'] = $data['is_physical_office'] ?? false;
        $data['services'] = $data['services'] ?? [];
        $data['parent_id'] = $data['parent_id'] ?? null;
        $data['sort_order'] = $data['sort_order'] ?? 0;
        $data['slug'] = $data['slug'] ?? null;

        // A page that is not a genuine office may not claim coordinates.
        if (! $data['is_physical_office']) {
            $data['latitude'] = null;
            $data['longitude'] = null;
        }

        if ($data['status'] === 'published' && empty($data['published_at'])) {
            $data['published_at'] = now();
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function present(SeoLocation $row): array
    {
        return [
            'id' => $row->id,
            'kind' => $row->kind,
            'name' => $row->name,
            'slug' => $row->slug,
            'parent_id' => $row->parent_id,
            'state' => $row->state,
            'district' => $row->district,
            'path' => $row->publicPath(),
            'description' => $row->description,
            'services' => $row->services ?? [],
            'service_mode' => $row->service_mode,
            'availability_note' => $row->availability_note,
            'contact_note' => $row->contact_note,
            'meta_title' => $row->meta_title,
            'meta_description' => $row->meta_description,
            'canonical_url' => $row->canonical_url,
            'og_image' => $row->og_image,
            'focus_keyword' => $row->focus_keyword,
            'is_physical_office' => (bool) $row->is_physical_office,
            'latitude' => $row->latitude,
            'longitude' => $row->longitude,
            'phone' => $row->phone,
            'status' => $row->status,
            'published_at' => $row->published_at?->toIso8601String(),
            'sort_order' => (int) $row->sort_order,
            'faq_count' => $row->faqs()->where('is_published', true)->count(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function presentFaq(SeoFaq $faq): array
    {
        return [
            'id' => $faq->id,
            'question' => $faq->question,
            'answer' => $faq->answer,
            'category' => $faq->category,
            'display_order' => (int) $faq->display_order,
        ];
    }
}
