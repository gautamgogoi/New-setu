<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBlogCategoryRequest;
use App\Http\Requests\UpdateBlogCategoryRequest;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BlogCategoryController extends Controller
{
    use ChecksPermissions;

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'blog.view');

        $query = BlogCategory::query();

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")->orWhere('slug', 'like', "%{$search}%");
            });
        }

        if ($request->boolean('is_active')) {
            $query->where('is_active', true);
        }

        $categories = $query->orderBy('sort_order')->orderBy('id')->get();

        return response()->json(['data' => $categories]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.view');

        $category = BlogCategory::find($id);
        if (! $category) {
            return response()->json(['message' => 'Blog category not found.'], 404);
        }

        return response()->json(['data' => $category]);
    }

    public function store(StoreBlogCategoryRequest $request): JsonResponse
    {
        $this->authorize($request, 'blog.create');

        $data = $request->validated();

        $category = DB::transaction(function () use ($data, $request) {
            $category = new BlogCategory();
            $category->fill($data);
            $category->slug = ($data['slug'] ?? null) ?: Str::slug($data['name']);
            $category->sort_order = $data['sort_order'] ?? 0;
            $category->is_active = $data['is_active'] ?? true;
            $category->save();

            AuditLogger::record($request, 'blog_category.create', BlogCategory::class, $category->id, null, [
                'name' => $category->name,
                'slug' => $category->slug,
            ]);

            return $category;
        });

        return response()->json(['message' => 'Blog category created.', 'data' => $category], 201);
    }

    public function update(UpdateBlogCategoryRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.edit');

        $category = BlogCategory::find($id);
        if (! $category) {
            return response()->json(['message' => 'Blog category not found.'], 404);
        }

        $old = $category->only(['name', 'slug', 'sort_order', 'is_active']);

        $category = DB::transaction(function () use ($category, $request) {
            $category->fill($request->validated());
            $category->save();

            AuditLogger::record($request, 'blog_category.update', BlogCategory::class, $category->id, $old, [
                'name' => $category->name,
                'slug' => $category->slug,
                'sort_order' => $category->sort_order,
                'is_active' => $category->is_active,
            ]);

            return $category;
        });

        return response()->json(['message' => 'Blog category updated.', 'data' => $category]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'blog.delete');

        $category = BlogCategory::find($id);
        if (! $category) {
            return response()->json(['message' => 'Blog category not found.'], 404);
        }

        if (BlogPost::where('blog_category_id', $category->id)->exists()) {
            return response()->json(['message' => 'Blog category has posts attached and cannot be deleted.'], 422);
        }

        $old = $category->only(['name', 'slug']);

        DB::transaction(function () use ($category, $old, $request) {
            $category->delete();

            AuditLogger::record($request, 'blog_category.delete', BlogCategory::class, $category->id, $old, null);
        });

        return response()->json(['message' => 'Blog category deleted.']);
    }
}
