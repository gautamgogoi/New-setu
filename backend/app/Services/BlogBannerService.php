<?php

namespace App\Services;

use App\Models\BlogBanner;
use App\Models\ServiceCategory;

/**
 * Builds the promotional banner / ad blocks that appear on the blog.
 *
 * Two kinds of banners are produced:
 *
 *  1. Managed banners stored in `blog_banners`. Admins control their copy,
 *     placement, ordering, category targeting and on/off switch.
 *  2. Automatically generated "category ads" — one banner per active service
 *     category so every service type can be promoted on the blog without
 *     manual work.
 */
class BlogBannerService
{
    /**
     * Banners for a given placement.
     *
     * @return array<int, array<string, mixed>>
     */
    public function forPlacement(string $placement, ?int $serviceCategoryId = null): array
    {
        $now = now();

        $managed = BlogBanner::query()
            ->with('serviceCategory:id,name,slug')
            ->where('is_active', true)
            ->where('placement', $placement)
            ->when($serviceCategoryId, fn ($q) => $q->where('service_category_id', $serviceCategoryId))
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now);
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $banners = $managed->map(fn (BlogBanner $banner) => $this->present($banner))->all();

        if ($placement === 'category_ads') {
            $banners = array_merge($banners, $this->categoryAds());
        }

        return $banners;
    }

    /**
     * Every banner the public blog may render, keyed by placement.
     *
     * @return array<string, array<int, array<string, mixed>>>
     */
    public function allForBlog(): array
    {
        $out = [];

        foreach (BlogBanner::PLACEMENTS as $placement) {
            $out[$placement] = $this->forPlacement($placement);
        }

        return $out;
    }

    /**
     * Auto generated banners, one per active service category.
     *
     * @return array<int, array<string, mixed>>
     */
    public function categoryAds(): array
    {
        return ServiceCategory::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(fn (ServiceCategory $category) => [
                'id' => 'auto-category-'.$category->id,
                'key' => 'auto-category-'.$category->slug,
                'title' => $category->name,
                'subtitle' => 'Post '.$category->name.' service ads',
                'description' => $category->description
                    ?: 'Explore '.$category->name.' services offered through the SetuServe partner network.',
                'badge' => 'Service category',
                'cta_label' => 'Browse '.$category->name,
                'cta_url' => '/services#'.$category->slug,
                'placement' => 'category_ads',
                'theme' => 'blue',
                'is_generated' => true,
                'service_category' => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                ],
            ])
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function present(BlogBanner $banner): array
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
            'is_generated' => false,
            'service_category' => $banner->serviceCategory ? [
                'id' => $banner->serviceCategory->id,
                'name' => $banner->serviceCategory->name,
                'slug' => $banner->serviceCategory->slug,
            ] : null,
        ];
    }
}
