"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock } from "@/components/site/site-feedback";
import {
  BlogBannerCard,
  BlogCategoryAds,
  type PublicBlogBanner,
} from "@/components/site/blog-banners";
import {
  toList,
  usePublicResource,
  type PublicBlogPost,
  type PublicBlogPostResponse,
} from "@/components/site/public-api";
import { formatDate } from "@/lib/format";

function pickPost(payload: unknown): PublicBlogPost | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (record.post && typeof record.post === "object") {
    return record.post as PublicBlogPost;
  }
  if (typeof record.title === "string") return record as unknown as PublicBlogPost;
  return null;
}

export function BlogPost({ slug }: { slug: string }) {
  const { data, loading, error, reload } = usePublicResource<PublicBlogPostResponse>(
    `/public/blog/${encodeURIComponent(slug)}`,
  );

  const post = pickPost(data);

  const topBanners = toList<PublicBlogBanner>(
    (data as { banners?: { top?: PublicBlogBanner[] } } | null)?.banners?.top,
    "top",
  );
  const bottomBanners = toList<PublicBlogBanner>(
    (data as { banners?: { bottom?: PublicBlogBanner[] } } | null)?.banners?.bottom,
    "bottom",
  );
  const categoryAds = toList<PublicBlogBanner>(
    (data as { banners?: { category_ads?: PublicBlogBanner[] } } | null)?.banners
      ?.category_ads,
    "category_ads",
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <LoadingBlock rows={4} label="Loading post" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (!post) {
    return (
      <ErrorState message="We could not find this post. It may have been unpublished or moved." />
    );
  }

  const localSeo = post.seo?.local;
  const globalSeo = post.seo?.global;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {topBanners.length > 0 ? <BlogBannerCard banner={topBanners[0]} /> : null}

      <article>
        <Button asChild variant="ghost" className="min-h-11 -ml-3">
          <Link href="/blog">
            <ArrowLeftIcon aria-hidden="true" />
            Back to blog
          </Link>
        </Button>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {post.blog_category?.name ? (
            <Badge variant="secondary">{post.blog_category.name}</Badge>
          ) : null}
          <span className="text-xs text-muted-foreground">{formatDate(post.published_at)}</span>
          {post.author?.name ? (
            <span className="text-xs text-muted-foreground">By {post.author.name}</span>
          ) : null}
        </div>

        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {post.title}
        </h1>

        {post.excerpt ? (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {post.excerpt}
          </p>
        ) : null}

        {post.content ? (
          <div className="mt-8 space-y-4 text-base leading-relaxed text-foreground/90">
            {post.content.split(/\n{2,}/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-muted-foreground">
            The full content for this post is not available right now. Please check back shortly.
          </p>
        )}

        {localSeo?.city || localSeo?.state ? (
          <p className="mt-8 rounded-xl border border-border/80 bg-brand-surface px-4 py-3 text-sm text-muted-foreground">
            This guide is also available for customers in{" "}
            <span className="font-medium text-foreground">
              {[localSeo.city, localSeo.state].filter(Boolean).join(", ")}
            </span>
            . Visit your nearest SetuServe partner centre for in-person assistance.
          </p>
        ) : null}
      </article>

      {bottomBanners.length > 0 ? <BlogBannerCard banner={bottomBanners[0]} /> : null}

      {categoryAds.length > 0 ? (
        <BlogCategoryAds banners={categoryAds} className="pt-6" />
      ) : null}

      {globalSeo?.keywords?.length ? (
        <p className="pt-2 text-xs text-muted-foreground">
          <span className="sr-only">Topics: </span>
          {globalSeo.keywords.join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
