"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/site/site-feedback";
import { GlyphTile } from "@/components/site/graphics";
import {
  toList,
  usePublicResource,
  type PublicCategory,
} from "@/components/site/public-api";
import { formatINR } from "@/lib/format";

export function ServiceCategoryList({
  categories,
  emptyTitle = "No service categories published yet",
  emptyDescription = "Our catalogue is being updated. Please check back shortly.",
}: {
  categories: PublicCategory[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (categories.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="space-y-12">
      {categories.map((category) => (
        <div key={category.id} id={category.slug} className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <GlyphTile name={category.name} className="size-11" iconClassName="size-5" />
            <div>
              <h2 className="text-xl font-semibold sm:text-2xl">{category.name}</h2>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {category.services?.length ?? 0} services
              </p>
            </div>
          </div>
          {category.description ? (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {category.description}
            </p>
          ) : null}

          {category.services && category.services.length > 0 ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {category.services.map((service) => (
                <Card
                  key={service.id}
                  className="card-lift flex h-full flex-col gap-3 border-border/80 bg-white card-elevated"
                >
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold">{service.name}</h3>
                      {service.is_loan_service ? (
                        <Badge variant="outline">Loan</Badge>
                      ) : null}
                    </div>
                    {service.description ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {service.description}
                      </p>
                    ) : null}
                    {service.customer_price ? (
                      <p className="text-sm font-medium">
                        Customer price: {formatINR(service.customer_price)}
                      </p>
                    ) : null}
                    <div className="mt-auto pt-3">
                      <Button asChild variant="outline" className="min-h-11 w-full">
                        <Link href={`/services/${service.slug}`}>
                          View details
                          <ArrowRightIcon aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Services in this category will be published shortly.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function ServicesBrowser({ limit }: { limit?: number }) {
  const { data, loading, error, reload } =
    usePublicResource<unknown>("/public/services");
  const categories = toList<PublicCategory>(data, "categories");
  const visible = limit ? categories.slice(0, limit) : categories;

  if (loading) return <LoadingBlock rows={8} label="Loading services" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return <ServiceCategoryList categories={visible} />;
}
