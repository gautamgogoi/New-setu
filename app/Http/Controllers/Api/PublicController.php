<?php

namespace App\Http\Controllers\Api;

use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\Customer;
use App\Models\Partner;
use App\Models\Service;
use App\Models\WebsiteSetting;
use App\Services\BlogBannerService;
use App\Services\BlogSeoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicController
{
    public function __construct(
        private readonly BlogBannerService $banners,
        private readonly BlogSeoService $seo,
    ) {
    }
    public function settings(Request $request): JsonResponse
    {
        $group = $request->query('group');

        $rows = WebsiteSetting::query()
            ->when($group, fn ($q) => $q->where('group', $group))
            ->orderBy('group')
            ->orderBy('key')
            ->get();

        return response()->json([
            'settings' => $rows->map(fn (WebsiteSetting $s) => [
                'group' => $s->group,
                'key' => $s->key,
                'value' => $s->value,
                'type' => $s->type,
            ])->all(),
        ]);
    }

    public function services(Request $request): JsonResponse
    {
        $categories = \App\Models\ServiceCategory::query()
            ->where('is_active', true)
            ->with(['services' => fn ($q) => $q->where('is_active', true)->where('is_visible', true)->orderBy('sort_order')])
            ->orderBy('sort_order')
            ->get();

        $onlyVisible = $categories->map(function ($category) {
            return [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'icon' => $category->icon,
                'description' => $category->description,
                'services' => $category->services->map(fn (Service $s) => $this->servicePayload($s))->values(),
            ];
        })->filter(fn ($c) => $c['services']->count() > 0)->values();

        return response()->json(['categories' => $onlyVisible]);
    }

    public function service(Request $request, string $slug): JsonResponse
    {
        $service = Service::with(['category', 'products' => fn ($q) => $q->where('is_active', true)])
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (! $service) {
            return response()->json(['message' => 'Service not found.'], 404);
        }

        return response()->json([
            'service' => $this->servicePayload($service, true),
        ]);
    }

    public function blog(Request $request): JsonResponse
    {
        $posts = BlogPost::query()
            ->where('status', 'published')
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now())
            ->with('category')
            ->orderByDesc('published_at')
            ->paginate($request->integer('per_page', 12));

        return response()->json([
            'posts' => $posts->getCollection()->map(fn (BlogPost $p) => $this->postPayload($p))->all(),
            'banners' => $this->banners->forPlacement('index_hero'),
            'inline_banners' => $this->banners->forPlacement('index_inline'),
            'category_ads' => $this->banners->forPlacement('category_ads'),
            'meta' => [
                'current_page' => $posts->currentPage(),
                'last_page' => $posts->lastPage(),
                'per_page' => $posts->perPage(),
                'total' => $posts->total(),
            ],
        ]);
    }

    public function blogBanners(Request $request): JsonResponse
    {
        $placement = (string) $request->query('placement', 'index_hero');

        if (! in_array($placement, \App\Models\BlogBanner::PLACEMENTS, true)) {
            $placement = 'index_hero';
        }

        return response()->json([
            'placement' => $placement,
            'banners' => $this->banners->forPlacement($placement),
        ]);
    }

    public function blogPost(Request $request, string $slug): JsonResponse
    {
        $post = BlogPost::with(['category', 'author'])
            ->where('slug', $slug)
            ->where('status', 'published')
            ->first();

        if (! $post) {
            return response()->json(['message' => 'Article not found.'], 404);
        }

        $post->increment('views');

        return response()->json([
            'post' => [
                ...$this->postPayload($post),
                'content' => $post->content,
                'canonical_url' => $post->canonical_url,
                'open_graph' => $post->open_graph,
                'author' => $post->author ? ['name' => $post->author->name] : null,
            ],
            'banners' => [
                'top' => $this->banners->forPlacement('post_top'),
                'bottom' => $this->banners->forPlacement('post_bottom'),
                'category_ads' => $this->banners->forPlacement('category_ads'),
            ],
        ]);
    }

    public function testimonials(): JsonResponse
    {
        return response()->json([
            'testimonials' => $this->jsonList('testimonials'),
        ]);
    }

    public function faqs(): JsonResponse
    {
        return response()->json([
            'faqs' => $this->jsonList('faqs'),
        ]);
    }

    public function stats(): JsonResponse
    {
        $partners = Partner::where('status', 'approved')->count();
        $agents = \App\Models\FieldAgent::count();
        $distributors = \App\Models\Distributor::count();
        $masters = \App\Models\MasterDistributor::count();
        $applications = \App\Models\Application::count();
        $customers = Customer::count();
        $states = Partner::whereNotNull('state')->distinct()->count('state');

        return response()->json([
            'stats' => [
                ['label' => 'Approved partners', 'value' => $partners],
                ['label' => 'Field agents', 'value' => $agents],
                ['label' => 'Distributors', 'value' => $distributors],
                ['label' => 'Master distributors', 'value' => $masters],
                ['label' => 'Applications processed', 'value' => $applications],
                ['label' => 'Customers served', 'value' => $customers],
                ['label' => 'States covered', 'value' => $states],
            ],
        ]);
    }

    public function summary(): JsonResponse
    {
        return response()->json([
            'partners' => Partner::where('status', 'approved')->count(),
            'agents' => \App\Models\FieldAgent::count(),
            'distributors' => \App\Models\Distributor::count(),
            'applications' => \App\Models\Application::count(),
            'customers' => Customer::count(),
            'states' => Partner::whereNotNull('state')->distinct()->count('state'),
            'centres' => \App\Models\Centre::count(),
        ]);
    }

    public function blogCategories(): JsonResponse
    {
        return response()->json([
            'categories' => BlogCategory::where('is_active', true)->orderBy('sort_order')->get()
                ->map(fn (BlogCategory $c) => ['id' => $c->id, 'name' => $c->name, 'slug' => $c->slug])->all(),
        ]);
    }

    private function servicePayload(Service $service, bool $withProducts = false): array
    {
        $payload = [
            'id' => $service->id,
            'name' => $service->name,
            'slug' => $service->slug,
            'description' => $service->description,
            'eligibility' => $service->eligibility,
            'instructions' => $service->instructions,
            'customer_price' => $service->customer_price,
            'partner_service_charge' => $service->partner_service_charge,
            'is_loan_service' => (bool) $service->is_loan_service,
            'category' => $service->relationLoaded('category') && $service->category ? [
                'id' => $service->category->id,
                'name' => $service->category->name,
                'slug' => $service->category->slug,
                'icon' => $service->category->icon,
            ] : null,
        ];

        if ($withProducts) {
            $payload['products'] = $service->products->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'description' => $p->description,
                'customer_price' => $p->customer_price,
                'partner_service_charge' => $p->partner_service_charge,
            ])->values();
        }

        return $payload;
    }

    private function postPayload(BlogPost $post): array
    {
        $seo = $this->seo->resolve($post);

        return [
            'id' => $post->id,
            'title' => $post->title,
            'slug' => $post->slug,
            'excerpt' => $post->excerpt,
            'featured_image_path' => $post->featured_image_path,
            'published_at' => $post->published_at?->toIso8601String(),
            'blog_category' => $post->category ? [
                'id' => $post->category->id,
                'name' => $post->category->name,
                'slug' => $post->category->slug,
            ] : null,
            'seo_title' => $post->seo_title,
            'seo_description' => $post->seo_description,
            'focus_keyword' => $post->focus_keyword,
            'canonical_url' => $post->canonical_url,
            'open_graph' => $post->open_graph,
            'seo' => $seo,
        ];
    }

    /**
     * Reads a JSON array stored in a website_settings row.
     */
    private function jsonList(string $key): array
    {
        $row = WebsiteSetting::where('key', $key)->first();

        if (! $row || ! $row->value) {
            return [];
        }

        $decoded = json_decode($row->value, true);

        return is_array($decoded) ? $decoded : [];
    }
}
