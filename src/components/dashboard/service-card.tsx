"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BadgeIndianRupee, Percent } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TagRow } from "@/components/dashboard/tag-badge";
import {
  type ChargeBlock,
  type MarketplaceCard,
} from "@/components/dashboard/marketplace-types";

/**
 * A marketplace service card.
 *
 * Every price, charge and commission figure is rendered verbatim from the
 * server payload. The card never computes money and never invents a
 * commission — if the server did not send a figure, none is shown.
 */
export function ServiceCard({
  card,
  className,
}: {
  card: MarketplaceCard;
  className?: string;
}) {
  const customer = card.charges.customer;
  const partner = card.charges.partner;
  const commission = card.commission;

  const href = `/dashboard/partner/marketplace/${card.service_id}${card.product_id ? `?product_id=${card.product_id}` : ""}`;

  return (
    <Card className={cn("gap-3 overflow-hidden py-4", className)}>
      <CardHeader className="gap-2 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={href}
              className="text-base font-semibold leading-tight text-foreground hover:underline"
            >
              {card.name}
            </Link>
            {card.category ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {card.category.name}
              </p>
            ) : null}
          </div>
          {card.service_type ? (
            <Badge variant="outline" className="shrink-0 whitespace-nowrap">
              {card.service_type_label ?? card.service_type}
            </Badge>
          ) : null}
        </div>

        {card.tags.length ? <TagRow tags={card.tags} /> : null}
      </CardHeader>

      <CardContent className="space-y-3 px-4">
        {card.description ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">{card.description}</p>
        ) : null}

        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-md bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">
              {customer.label ?? "Customer Charge"}
            </dt>
            <dd className="font-semibold text-foreground">
              {customer.text ?? "—"}
            </dd>
          </div>
          <div className="rounded-md bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">
              {partner.label ?? "Partner Charge"}
            </dt>
            <dd className="font-semibold text-foreground">
              {partner.text ?? "—"}
            </dd>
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
            On {commission.example.eligible_amount} eligible amount, a potential
            commission of {commission.example.potential_amount} applies.{" "}
            {commission.verification_note ?? ""}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {card.provider ? (
            <span className="text-xs text-muted-foreground">
              Provider: {card.provider.name}
            </span>
          ) : (
            <span />
          )}
          <Button asChild size="sm" className="min-h-11">
            <Link href={href}>
              {card.cta.label}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ChargeLine({
  charge,
  icon: Icon,
}: {
  charge: ChargeBlock;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border px-3 py-2">
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {Icon ? <Icon className="size-4" aria-hidden /> : null}
        {charge.label ?? "Charge"}
      </span>
      <span className="text-sm font-semibold text-foreground">
        {charge.text ?? "Not shown"}
      </span>
    </div>
  );
}

export function ServiceCardGrid({
  cards,
  className,
}: {
  cards: MarketplaceCard[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3",
        className,
      )}
    >
      {cards.map((card) => (
        <ServiceCard key={`${card.service_id}-${card.product_id ?? "service"}`} card={card} />
      ))}
    </div>
  );
}

export function CommissionSummary({
  commission,
}: {
  commission: MarketplaceCard["commission"];
}) {
  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <BadgeIndianRupee className="size-3.5" aria-hidden />
        {commission.label ?? "Partner Commission"}
      </p>
      {commission.text ? (
        <p className="text-lg font-semibold text-foreground">{commission.text}</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {commission.display_type === "not_configured"
            ? "No commission is configured for this service."
            : "Not shown for this service."}
        </p>
      )}
      {commission.basis ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Basis: </span>
          {commission.basis}
        </p>
      ) : null}
      {commission.cap_amount ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Maximum: </span>
          {commission.cap_amount}
        </p>
      ) : null}
      {commission.note ? (
        <p className="text-sm text-muted-foreground">{commission.note}</p>
      ) : null}
      {commission.verification_note ? (
        <p className="text-sm font-medium text-amber-700">
          {commission.verification_note}
        </p>
      ) : null}
      {commission.example ? (
        <p className="text-xs text-muted-foreground">
          Worked example: {commission.example.basis_text} of{" "}
          {commission.example.eligible_amount} = {commission.example.potential_amount}{" "}
          potential commission. Actual credit depends on verification.
        </p>
      ) : null}
    </div>
  );
}
