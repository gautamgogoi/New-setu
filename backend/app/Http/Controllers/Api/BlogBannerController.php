<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBlogBannerRequest;
use App\Http\Requests\UpdateBlogBannerRequest;
use App\Models\BlogBanner;
use App\Services\BlogBannerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BlogBannerController extends Controller
{
    use ChecksPermissions;

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'blog.view');

        $banners = BlogBanner::query()
            ->with('serviceCategory:id,name,slug')
            ->when($request->filled('placement'), fn ($q) => $q->where('placement', $request->input('placement')))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (BlogBanner $banner) => $this->payload($banner));

        return response()->json(['data' => $banners]);
    }

    public function store(StoreBlogBannerRequest $request): JsonResponse
    {
        $this->authorize($request, 'blog.create');

        $data = $request->validated();

        $banner = DB::transaction(function () use ($data) {
            $banner = new BlogBanner();
            $banner->fill($data);
            $banner->key = ($data['key'] ?? null) ?: Str::slug($data['title']).'-'.Str::lower(Str::random(4));
            $banner->is_active = $data['is_active'] ?? true;
            $banner->sort_order = $data['sort_order'] ?? 0;
            $banner->save();

            return $banner;
        });

        return response()->json(['message' => 'Banner created.', 'data' => $this->payload($banner)], 201);
    }

    public function update(UpdateBlogBannerRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.edit');

        $banner = BlogBanner::find($id);
        if (! $banner) {
            return response()->json(['message' => 'Banner not found.'], 404);
        }

        $data = $request->validated();

        $banner->fill($data);
        if (! empty($data['title']) && empty($data['key'])) {
            $banner->key = Str::slug($data['title']).'-'.Str::lower(Str::random(4));
        }
        $banner->save();

        return response()->json(['message' => 'Banner updated.', 'data' => $this->payload($banner->fresh())]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.delete');

        $banner = BlogBanner::find($id);
        if (! $banner) {
            return response()->json(['message' => 'Banner not found.'], 404);
        }

        $banner->delete();

        return response()->json(['message' => 'Banner deleted.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(BlogBanner $banner): array
    {
        return [
            'id' => $banner->id,
            'key' => $banner->key,
            'title' => $banner->title,
            'subtitle' => $banner->subtitle,
            'description' => $banner->description,
            'badge' => $banner->badge,
            'cta_label' => $banner->cta_label,
            'cta_url' => $banner->cta_url,
            'placement' => $banner->placement,
            'theme' => $banner->theme,
            'service_category_id' => $banner->service_category_id,
            'service_category' => $banner->serviceCategory ? [
                'id' => $banner->serviceCategory->id,
                'name' => $banner->serviceCategory->name,
                'slug' => $banner->serviceCategory->slug,
            ] : null,
            'sort_order' => $banner->sort_order,
            'is_active' => $banner->is_active,
            'starts_at' => $banner->starts_at?->toIso8601String(),
            'ends_at' => $banner->ends_at?->toIso8601String(),
            'impressions' => $banner->impressions,
            'clicks' => $banner->clicks,
        ];
    }
}
