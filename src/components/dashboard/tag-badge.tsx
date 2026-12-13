"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type { MarketplaceTag } from "@/components/dashboard/marketplace-types";

/**
 * Renders an admin configured promotional tag.
 *
 * The colours, style and priority all come from the database — the
 * component never decides what a badge should look like. It only maps the
 * admin's `display_style` onto a layout.
 */
export function TagBadge({
  tag,
  className,
}: {
  tag: MarketplaceTag;
  className?: string;
}) {
  const style = tag.style ?? "small_badge";

  const shared = {
    backgroundColor: tag.colours.background ?? undefined,
    color: tag.colours.text ?? undefined,
    borderColor: tag.colours.border ?? undefined,
    borderWidth: tag.colours.border ? "1px" : undefined,
  };

  if (style === "ribbon") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
          className,
        )}
        style={shared}
      >
        {tag.name}
      </span>
    );
  }

  if (style === "corner_label") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold",
          className,
        )}
        style={shared}
      >
        {tag.name}
      </span>
    );
  }

  if (style === "banner") {
    return (
      <span
        className={cn(
          "inline-flex w-full items-center justify-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold",
          className,
        )}
        style={shared}
      >
        {tag.name}
      </span>
    );
  }

  if (style === "text_label") {
    return (
      <span
        className={cn("inline-flex items-center gap-1 text-xs font-medium", className)}
        style={{
          color: tag.colours.text ?? undefined,
          borderBottom: tag.colours.border
            ? `2px solid ${tag.colours.border}`
            : undefined,
        }}
      >
        {tag.name}
      </span>
    );
  }

  if (style === "promo_card") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold shadow-sm",
          className,
        )}
        style={shared}
      >
        {tag.name}
      </span>
    );
  }

  // small_badge (the default)
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        className,
      )}
      style={shared}
    >
      {tag.name}
    </span>
  );
}

export function TagRow({
  tags,
  className,
}: {
  tags: MarketplaceTag[];
  className?: string;
}) {
  if (!tags.length) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {tags.map((tag) => (
        <TagBadge key={tag.id} tag={tag} />
      ))}
    </div>
  );
}
