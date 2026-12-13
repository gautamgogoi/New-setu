<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\ScheduleBlogRequest;
use App\Http\Requests\StoreBlogRequest;
use App\Http\Requests\UpdateBlogRequest;
use App\Models\BlogPost;
use App\Services\BlogSeoService;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BlogController extends Controller
{
    use ChecksPermissions;

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'blog.view');

        $query = BlogPost::query();

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('category')) {
            $query->where('blog_category_id', $request->input('category'));
        }

        if ($request->filled('blog_category_id')) {
            $query->where('blog_category_id', $request->input('blog_category_id'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('excerpt', 'like', "%{$search}%")
                    ->orWhere('content', 'like', "%{$search}%");
            });
        }

        $perPage = (int) ($request->input('per_page') ?: 20);
        $page = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'data' => $page->getCollection(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.view');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        return response()->json(['data' => $post]);
    }

    public function store(StoreBlogRequest $request): JsonResponse
    {
        $this->authorize($request, 'blog.create');

        $data = $request->validated();

        $post = DB::transaction(function () use ($data, $request) {
            $featured = null;

            if ($request->hasFile('featured_image')) {
                $featured = $request->file('featured_image')->store('blog', 'private');
            }

            $post = new BlogPost();
            $post->fill(Arr::except($data, ["featured_image", 'local_seo', 'global_seo']));
            $post->slug = ($data['slug'] ?? null) ?: Str::slug($data['title']).'-'.Str::lower(Str::random(4));
            $post->author_id = $request->user()->id;
            $post->status = $data['status'] ?? 'draft';
            $post->featured_image_path = $featured;
            if ($post->status === 'published') {
                $post->published_at = now();
            }
            app(BlogSeoService::class)->apply(
                $post,
                is_array($data['local_seo'] ?? null) ? $data['local_seo'] : [],
                is_array($data['global_seo'] ?? null) ? $data['global_seo'] : [],
            );
            $post->save();

            AuditLogger::record($request, 'blog.create', BlogPost::class, $post->id, null, [
                'title' => $post->title,
                'slug' => $post->slug,
                'status' => $post->status,
                'blog_category_id' => $post->blog_category_id,
            ]);

            return $post;
        });

        return response()->json(['message' => 'Blog post created.', 'data' => $post], 201);
    }

    public function update(UpdateBlogRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.edit');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        $data = $request->validated();
        $old = $post->only(['title', 'slug', 'status', 'blog_category_id', 'seo_title', 'excerpt']);

        $post = DB::transaction(function () use ($post, $data, $request) {
            if ($request->hasFile('featured_image')) {
                $post->featured_image_path = $request->file('featured_image')->store('blog', 'private');
            }

            $post->fill(Arr::except($data, ["featured_image", 'local_seo', 'global_seo']));
            app(BlogSeoService::class)->apply(
                $post,
                is_array($data['local_seo'] ?? null) ? $data['local_seo'] : [],
                is_array($data['global_seo'] ?? null) ? $data['global_seo'] : [],
            );
            $post->save();

            AuditLogger::record($request, 'blog.update', BlogPost::class, $post->id, $old, [
                'title' => $post->title,
                'slug' => $post->slug,
                'status' => $post->status,
                'blog_category_id' => $post->blog_category_id,
                'seo_title' => $post->seo_title,
                'excerpt' => $post->excerpt,
            ]);

            return $post;
        });

        return response()->json(['message' => 'Blog post updated.', 'data' => $post]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.delete');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        $old = $post->only(['title', 'slug', 'status']);

        DB::transaction(function () use ($post, $old, $request) {
            $post->delete();

            AuditLogger::record($request, 'blog.delete', BlogPost::class, $post->id, $old, null);
        });

        return response()->json(['message' => 'Blog post deleted.']);
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.publish');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        $old = $post->only(['status', 'published_at']);

        DB::transaction(function () use ($post, $old, $request) {
            $post->status = 'published';
            $post->published_at = now();
            app(BlogSeoService::class)->apply($post);
            $post->save();

            AuditLogger::record($request, 'blog.publish', BlogPost::class, $post->id, $old, [
                'status' => $post->status,
                'published_at' => $post->published_at instanceof \DateTimeInterface ? $post->published_at->format('Y-m-d H:i:s') : $post->published_at,
            ]);
        });

        return response()->json(['message' => 'Blog post published.', 'data' => $post->fresh()]);
    }

    public function unpublish(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.publish');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        $old = $post->only(['status', 'published_at']);

        DB::transaction(function () use ($post, $old, $request) {
            $post->status = 'unpublished';
            $post->save();

            AuditLogger::record($request, 'blog.unpublish', BlogPost::class, $post->id, $old, [
                'status' => $post->status,
            ]);
        });

        return response()->json(['message' => 'Blog post unpublished.', 'data' => $post->fresh()]);
    }

    public function schedule(ScheduleBlogRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.publish');

        $post = BlogPost::find($id);
        if (! $post) {
            return response()->json(['message' => 'Blog post not found.'], 404);
        }

        $old = $post->only(['status', 'scheduled_for']);

        DB::transaction(function () use ($post, $old, $request) {
            $post->status = 'scheduled';
            $post->scheduled_for = \Illuminate\Support\Carbon::parse($request->input('scheduled_for'));
            $post->save();

            AuditLogger::record($request, 'blog.schedule', BlogPost::class, $post->id, $old, [
                'status' => $post->status,
                'scheduled_for' => $post->scheduled_for instanceof \DateTimeInterface ? $post->scheduled_for->format('Y-m-d H:i:s') : $post->scheduled_for,
            ]);
        });

        return response()->json(['message' => 'Blog post scheduled.', 'data' => $post->fresh()]);
    }
}
