"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/site/site-feedback";
import { GlyphTile } from "@/components/site/graphics";
import {
  BlogBannerCarousel,
  BlogCategoryAds,
  type PublicBlogBanner,
} from "@/components/site/blog-banners";
import {
  toList,
  usePublicResource,
  type PublicBlogPost,
  type PublicBlogResponse,
} from "@/components/site/public-api";
import { formatDate } from "@/lib/format";

export function BlogCard({ post }: { post: PublicBlogPost }) {
  return (
    <Card className="card-lift group h-full overflow-hidden border-border/80 bg-white card-elevated">
      <div
        className="relative h-32 overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(135deg, var(--brand-navy), var(--brand-blue) 70%, var(--brand-orange))",
        }}
      >
        <div className="absolute inset-0 bg-grid-lines-light opacity-40" aria-hidden="true" />
        <div className="absolute inset-0 flex items-center justify-center">
          <GlyphTile
            name={post.blog_category?.name ?? post.title}
            className="size-12 bg-white/20 backdrop-blur"
            iconClassName="size-6"
          />
        </div>
        {post.blog_category?.name ? (
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-navy">
            {post.blog_category.name}
          </span>
        ) : null}
      </div>
      <CardContent className="flex h-full flex-col gap-3 p-5">
        <h3 className="text-base font-semibold leading-snug">
          <Link
            href={`/blog/${post.slug}`}
            className="hover:text-brand-blue focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {post.title}
          </Link>
        </h3>
        {post.excerpt ? (
          <p className="text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{formatDate(post.published_at)}</span>
          <Link
            href={`/blog/${post.slug}`}
            className="inline-flex min-h-11 items-center gap-1 font-medium text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Read
            <ArrowRightIcon
              className="size-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * The blog index: promotional carousel on top, the post grid, an inline
 * promotion and the auto generated category ad grid.
 */
export function BlogIndex({ limit }: { limit?: number }) {
  const { data, loading, error, reload } =
    usePublicResource<PublicBlogResponse>("/public/blog");
  const all = toList<PublicBlogPost>(data, "posts");
  const posts = limit ? all.slice(0, limit) : all;

  const heroBanners = toList<PublicBlogBanner>(data, "banners");
  const inlineBanners = toList<PublicBlogBanner>(data, "inline_banners");
  const categoryAds = toList<PublicBlogBanner>(data, "category_ads");

  if (loading) return <LoadingBlock rows={6} label="Loading posts" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-10">
      {heroBanners.length > 0 ? (
        <BlogBannerCarousel banners={heroBanners} />
      ) : null}

      {posts.length === 0 ? (
        <EmptyState
          title="No posts published yet"
          description="We are preparing our first guides for partners and customers. Please check back soon."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {inlineBanners.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {inlineBanners.map((banner) => (
            <BlogBannerCardInline key={banner.key} banner={banner} />
          ))}
        </div>
      ) : null}

      {categoryAds.length > 0 ? (
        <BlogCategoryAds banners={categoryAds} />
      ) : null}
    </div>
  );
}

/**
 * Compact inline banner used between blocks on the blog index.
 */
function BlogBannerCardInline({ banner }: { banner: PublicBlogBanner }) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-brand-orange/25 bg-brand-orange/5 p-5">
      {banner.badge ? (
        <span className="inline-flex w-fit items-center rounded-full bg-brand-orange px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-orange-foreground">
          {banner.badge}
        </span>
      ) : null}
      <h3 className="text-base font-semibold leading-snug">{banner.title}</h3>
      {banner.subtitle ? (
        <p className="text-sm font-medium text-brand-navy">{banner.subtitle}</p>
      ) : null}
      {banner.description ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {banner.description}
        </p>
      ) : null}
      {banner.cta_label ? (
        <Link
          href={banner.cta_url}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {banner.cta_label}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </article>
  );
}
