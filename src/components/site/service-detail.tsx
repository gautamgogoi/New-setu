"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState, LoadingBlock } from "@/components/site/site-feedback";
import { GlyphTile } from "@/components/site/graphics";
import {
  usePublicResource,
  type PublicProduct,
  type PublicService,
} from "@/components/site/public-api";
import { formatINR } from "@/lib/format";

function pickService(payload: unknown): PublicService | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (record.service && typeof record.service === "object") {
    return record.service as PublicService;
  }
  if (typeof record.slug === "string" && typeof record.name === "string") {
    return record as unknown as PublicService;
  }
  if (Array.isArray(record.services)) {
    const list = record.services as PublicService[];
    return list[0] ?? null;
  }
  return null;
}

function pickProducts(payload: unknown, service: PublicService | null): PublicProduct[] {
  if (service?.products?.length) return service.products;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.products)) return record.products as PublicProduct[];
  }
  return [];
}

export function ServiceDetail({ slug }: { slug: string }) {
  const { data, loading, error, reload } = usePublicResource<unknown>(
    `/public/services/${encodeURIComponent(slug)}`,
  );

  const service = pickService(data);
  const products = pickProducts(data, service);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingBlock rows={3} label="Loading service" />
        <LoadingBlock rows={4} label="Loading details" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (!service) {
    return (
      <ErrorState message="We could not find this service. It may have been moved or is no longer published." />
    );
  }

  return (
    <div className="space-y-8">
      <Button asChild variant="ghost" className="min-h-11 -ml-3">
        <Link href="/services">
          <ArrowLeftIcon aria-hidden="true" />
          Back to all services
        </Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3">
            <GlyphTile name={service.name} className="size-14" iconClassName="size-7" />
            {service.is_loan_service ? <Badge variant="outline">Loan service</Badge> : null}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {service.name}
          </h1>
          {service.description ? (
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {service.description}
            </p>
          ) : null}

          {service.eligibility ? (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Eligibility</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {service.eligibility}
              </p>
            </section>
          ) : null}

          {service.instructions ? (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">How to apply</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {service.instructions}
              </p>
            </section>
          ) : null}

          {products.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">Available products</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {products.map((product) => (
                  <Card
                    key={product.id}
                    className="card-lift border-border/80 bg-white card-elevated"
                  >
                    <CardContent className="p-5">
                      <h3 className="text-base font-semibold">{product.name}</h3>
                      {product.description ? (
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {product.description}
                        </p>
                      ) : null}
                      <dl className="mt-3 space-y-1 text-sm">
                        {product.customer_price ? (
                          <div className="flex justify-between gap-3">
                            <dt className="text-muted-foreground">Customer price</dt>
                            <dd className="font-medium">{formatINR(product.customer_price)}</dd>
                          </div>
                        ) : null}
                        {product.partner_service_charge ? (
                          <div className="flex justify-between gap-3">
                            <dt className="text-muted-foreground">Partner service charge</dt>
                            <dd className="font-medium">
                              {formatINR(product.partner_service_charge)}
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="lg:col-span-5">
          <Card className="border-border/80 bg-white card-elevated lg:sticky lg:top-24">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold">Service charges</h2>
              <dl className="mt-4 space-y-3 text-sm">
                {service.customer_price ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Customer price</dt>
                    <dd className="text-base font-semibold">
                      {formatINR(service.customer_price)}
                    </dd>
                  </div>
                ) : null}
                {service.partner_service_charge ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Partner service charge</dt>
                    <dd className="text-base font-semibold">
                      {formatINR(service.partner_service_charge)}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {!service.customer_price && !service.partner_service_charge ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Charges are shared with the partner at the time of service. A partner will
                  confirm the price before processing.
                </p>
              ) : null}
              <Button
                asChild
                className="mt-6 min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
              >
                <Link href="/track">Track an application</Link>
              </Button>
              <Button asChild variant="outline" className="mt-3 min-h-11 w-full">
                <Link href="/become-a-partner">Serve this service</Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
