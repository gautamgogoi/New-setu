"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  BadgeIndianRupeeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HandshakeIcon,
  MegaphoneIcon,
  SparklesIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { GlyphTile } from "@/components/site/graphics";
import type { PublicBlogBanner } from "@/components/site/public-api";

export type { PublicBlogBanner };

const THEME_CLASS: Record<string, string> = {
  brand:
    "bg-brand-mesh text-brand-navy-foreground before:bg-brand-orange/25",
  navy:
    "bg-brand-navy text-brand-navy-foreground before:bg-brand-blue/30",
  orange:
    "bg-brand-orange text-brand-orange-foreground before:bg-white/20",
  blue: "bg-brand-blue text-brand-blue-foreground before:bg-white/20",
  light: "bg-brand-surface text-foreground before:bg-brand-orange/15",
};

function themeClass(theme?: string | null): string {
  return THEME_CLASS[theme ?? "brand"] ?? THEME_CLASS.brand;
}

function iconFor(banner: PublicBlogBanner) {
  const text = `${banner.title} ${banner.subtitle ?? ""} ${banner.badge ?? ""}`.toLowerCase();

  if (text.includes("loan") || text.includes("partner")) {
    return <HandshakeIcon className="size-6" aria-hidden="true" />;
  }
  if (text.includes("ad") || text.includes("post")) {
    return <MegaphoneIcon className="size-6" aria-hidden="true" />;
  }
  if (text.includes("cibil") || text.includes("₹") || text.includes("report")) {
    return <BadgeIndianRupeeIcon className="size-6" aria-hidden="true" />;
  }
  return <SparklesIcon className="size-6" aria-hidden="true" />;
}

/**
 * A single promotional banner. Used for inline placements and the carousel.
 */
export function BlogBannerCard({
  banner,
  className = "",
}: {
  banner: PublicBlogBanner;
  className?: string;
}) {
  const icon = iconFor(banner);

  return (
    <article
      className={`relative isolate overflow-hidden rounded-2xl px-6 py-6 shadow-[var(--shadow-lg)] sm:px-8 sm:py-8 ${themeClass(
        banner.theme,
      )} ${className}`}
    >
      <div className="absolute inset-0 bg-grid-lines-light opacity-40" aria-hidden="true" />
      <div
        className="absolute -right-10 -top-16 size-56 rounded-full bg-white/10 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/15 backdrop-blur">
            {icon}
          </span>
          <div className="min-w-0">
            {banner.badge ? (
              <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
                {banner.badge}
              </span>
            ) : null}
            <h3 className="mt-2 text-lg font-semibold leading-snug sm:text-xl">
              {banner.title}
            </h3>
            {banner.subtitle ? (
              <p className="mt-1 text-sm font-medium opacity-90">{banner.subtitle}</p>
            ) : null}
            {banner.description ? (
              <p className="mt-2 max-w-xl text-sm leading-relaxed opacity-80">
                {banner.description}
              </p>
            ) : null}
          </div>
        </div>

        {banner.cta_label ? (
          <Button
            asChild
            className="min-h-11 shrink-0 bg-white text-brand-navy hover:bg-white/90"
          >
            <Link href={banner.cta_url}>
              {banner.cta_label}
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Auto rotating banner strip for the top of the blog index.
 */
export function BlogBannerCarousel({
  banners,
  className = "",
}: {
  banners: PublicBlogBanner[];
  className?: string;
}) {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const count = banners.length;

  React.useEffect(() => {
    if (count <= 1 || paused) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) return;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const current = banners[index] ?? banners[0];

  const go = (next: number) => {
    setIndex((next + count) % count);
  };

  return (
    <section
      className={className}
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div aria-live="polite">
        <BlogBannerCard banner={current} />
      </div>

      {count > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {banners.map((banner, bannerIndex) => (
              <button
                key={banner.key}
                type="button"
                onClick={() => go(bannerIndex)}
                aria-label={`Show promotion: ${banner.title}`}
                aria-current={bannerIndex === index}
                className={`h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                  bannerIndex === index
                    ? "w-7 bg-brand-orange"
                    : "w-2 bg-brand-navy/25 hover:bg-brand-navy/40"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous promotion"
              className="grid size-11 place-items-center rounded-full border border-border bg-white text-brand-navy transition hover:bg-brand-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronLeftIcon className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next promotion"
              className="grid size-11 place-items-center rounded-full border border-border bg-white text-brand-navy transition hover:bg-brand-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronRightIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Auto generated "post category type service ads" grid.
 */
export function BlogCategoryAds({
  banners,
  className = "",
}: {
  banners: PublicBlogBanner[];
  className?: string;
}) {
  if (banners.length === 0) return null;

  return (
    <section className={className} aria-labelledby="category-ads-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="category-ads-heading"
            className="text-xl font-semibold tracking-tight sm:text-2xl"
          >
            Post category type service ads
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Advertise your services by category and reach customers who are
            actively searching for that service near them.
          </p>
        </div>
        <Button asChild variant="outline" className="min-h-11">
          <Link href="/services">
            Browse all services
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {banners.map((banner) => (
          <Link
            key={banner.key}
            href={banner.cta_url}
            className="group flex flex-col gap-3 rounded-2xl border border-border/80 bg-white p-5 card-elevated transition hover:border-brand-orange/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <div className="flex items-center gap-3">
              <GlyphTile
                name={banner.service_category?.name ?? banner.title}
                className="size-10"
                iconClassName="size-5"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{banner.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {banner.subtitle ?? banner.service_category?.name}
                </p>
              </div>
            </div>
            {banner.description ? (
              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {banner.description}
              </p>
            ) : null}
            <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand-blue">
              {banner.cta_label ?? "Post your ad"}
              <ArrowRightIcon
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
