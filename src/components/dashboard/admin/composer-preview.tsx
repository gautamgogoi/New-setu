"use client";

import * as React from "react";
import { ArrowRight, Percent } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TagRow } from "@/components/dashboard/tag-badge";
import type { ComposerPreview } from "@/components/dashboard/admin/composer-types";

/**
 * The Admin preview of a marketplace card.
 *
 * Every figure shown here is the text the server produced with the same
 * renderer that draws the Partner marketplace card. The browser never
 * calculates a price, a charge or a commission.
 */
export function ComposerPreviewCard({
  preview,
  mode,
}: {
  preview: ComposerPreview;
  mode: "desktop" | "mobile";
}) {
  const customer = preview.charges.customer;
  const partner = preview.charges.partner;
  const commission = preview.commission;

  return (
    <Card
      className={cn(
        "gap-3 overflow-hidden py-4",
        mode === "mobile" ? "mx-auto w-full max-w-[320px]" : "w-full",
      )}
    >
      <CardHeader className="gap-2 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-base font-semibold leading-tight text-foreground">
              {preview.name || "Service name"}
            </p>
            {preview.category ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {preview.category}
              </p>
            ) : null}
          </div>
          {preview.service_type_label ? (
            <Badge variant="outline" className="shrink-0 whitespace-nowrap">
              {preview.service_type_label}
            </Badge>
          ) : null}
        </div>

        {preview.tags.length ? (
          <TagRow
            tags={preview.tags.map((tag) => ({
              id: tag.id,
              name: tag.name,
              code: tag.code,
              description: null,
              icon: null,
              style: tag.display_style,
              priority: 0,
              colours: {
                tag: tag.tag_colour,
                background: tag.background_colour,
                text: tag.text_colour,
                border: null,
              },
            }))}
          />
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3 px-4">
        {preview.description ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">{preview.description}</p>
        ) : null}

        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-md bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">
              {customer.label ?? "Customer Charge"}
            </dt>
            <dd className="font-semibold text-foreground">{customer.text ?? "—"}</dd>
          </div>
          <div className="rounded-md bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">
              {partner.label ?? "Partner Charge"}
            </dt>
            <dd className="font-semibold text-foreground">{partner.text ?? "—"}</dd>
          </div>
        </dl>

        <div className="rounded-md border border-dashed px-2.5 py-2">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Percent className="size-3.5" aria-hidden />
            {commission.label ?? "Partner Commission"}
          </p>
          {commission.text ? (
            <p className="text-sm font-semibold text-foreground">{commission.text}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {commission.display_type === "not_configured"
                ? "Not configured for this service"
                : "—"}
            </p>
          )}
          {commission.basis ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{commission.basis}</p>
          ) : null}
          {commission.verification_note ? (
            <p className="mt-0.5 text-xs text-amber-700">{commission.verification_note}</p>
          ) : null}
          {commission.note ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{commission.note}</p>
          ) : null}
        </div>

        {commission.example ? (
          <p className="text-xs text-muted-foreground">
            On {commission.example.eligible_amount} eligible amount, a potential commission of{" "}
            {commission.example.potential_amount} applies. Actual credit depends on verification.
          </p>
        ) : null}

        <div className="flex items-center justify-end">
          <Button size="sm" className="min-h-11" disabled>
            {preview.cta.label}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
