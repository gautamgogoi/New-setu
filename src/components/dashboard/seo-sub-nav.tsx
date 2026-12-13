"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { SEO_NAV } from "@/components/dashboard/nav";

/**
 * The secondary navigation of the SEO Management panel.
 *
 * It is a scrollable row of the real sub sections, so the admin always
 * reaches every screen without the main sidebar growing by sixteen entries.
 */
export function SeoSubNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="SEO Management sections" className="-mx-1 overflow-x-auto pb-1">
      <ul className="flex min-w-max items-center gap-1 px-1">
        {SEO_NAV.map((item) => {
          const isActive =
            item.href === pathname ||
            (item.href !== "/dashboard/admin/seo" && pathname.startsWith(`${item.href}/`));

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-md px-3 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-brand-navy text-white"
                    : "text-muted-foreground hover:bg-brand-surface hover:text-brand-navy",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
