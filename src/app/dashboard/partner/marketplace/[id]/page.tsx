"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BadgeIndianRupee, FileText, Percent, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
} from "@/components/dashboard/shared";
import { ChargeLine, CommissionSummary, ServiceCardGrid } from "@/components/dashboard/service-card";
import { TagRow } from "@/components/dashboard/tag-badge";
import {
  type MarketplaceServiceDetail,
} from "@/components/dashboard/marketplace-types";
import { api } from "@/lib/api";
import { useQueryParam } from "@/components/dashboard/shared";

export default function PartnerServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const productParam = useQueryParam("product_id");

  const [data, setData] = React.useState<MarketplaceServiceDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ data: MarketplaceServiceDetail }>(
        `/partner/marketplace/services/${id}`,
      );
      setData(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this service.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const service = data?.service;
  const products = data?.products ?? [];
  const referral = data?.referral ?? [];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="min-h-11">
        <Link href="/dashboard/partner/marketplace">
          <ArrowLeft className="size-4" aria-hidden />
          Back to marketplace
        </Link>
      </Button>

      <PageHeader
        title={service?.name ?? "Service"}
        description={service?.category ? service.category.name : undefined}
        actions={
          <RefreshButton onClick={() => void load()} pending={loading} />
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading && !service ? <LoadingBlock label="Loading service…" /> : null}

      {!loading && !error && !service ? (
        <EmptyState
          title="Service not found"
          description="This service is no longer published. Browse the marketplace for the current catalogue."
          action={
            <Button asChild>
              <Link href="/dashboard/partner/marketplace">Go to marketplace</Link>
            </Button>
          }
        />
      ) : null}

      {service ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {service.service_type ? (
              <Badge variant="outline">
                {service.service_type_label ?? service.service_type}
              </Badge>
            ) : null}
            {service.provider ? (
              <Badge variant="outline">Provider: {service.provider.name}</Badge>
            ) : null}
            {service.is_loan_service ? <Badge variant="outline">Loan service</Badge> : null}
            {service.default_duration_days ? (
              <Badge variant="outline">{service.default_duration_days} day(s)</Badge>
            ) : null}
          </div>

          {service.tags.length ? <TagRow tags={service.tags} /> : null}

          {service.description ? (
            <p className="max-w-3xl text-sm text-muted-foreground">{service.description}</p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <SectionCard
              className="lg:col-span-2"
              title="Charges"
              description="Charges are set by the admin team and shown exactly as configured."
            >
              <div className="space-y-2">
                <ChargeLine charge={service.charges.customer} icon={BadgeIndianRupee} />
                <ChargeLine charge={service.charges.partner} icon={BadgeIndianRupee} />
              </div>
              {service.charges.customer.tax ? (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                  <div>
                    <dt>Tax</dt>
                    <dd>{service.charges.customer.tax.amount}</dd>
                  </div>
                  <div>
                    <dt>Tax %</dt>
                    <dd>{service.charges.customer.tax.percentage}</dd>
                  </div>
                  <div>
                    <dt>Platform fee</dt>
                    <dd>{service.charges.customer.tax.platform_fee}</dd>
                  </div>
                  <div>
                    <dt>Provider fee</dt>
                    <dd>{service.charges.customer.tax.provider_fee}</dd>
                  </div>
                </dl>
              ) : null}
            </SectionCard>

            <SectionCard
              title="Partner commission"
              description="Potential commission only becomes payable after verification."
            >
              <CommissionSummary commission={service.commission} />
            </SectionCard>
          </div>

          <SectionCard
            title="How it works"
            description="Instructions, eligibility and terms published by the admin team."
          >
            <div className="space-y-4 text-sm">
              {service.instructions ? (
                <div>
                  <p className="mb-1 font-medium text-foreground">Instructions</p>
                  <p className="whitespace-pre-line text-muted-foreground">{service.instructions}</p>
                </div>
              ) : null}
              {service.eligibility ? (
                <div>
                  <p className="mb-1 font-medium text-foreground">Eligibility</p>
                  <p className="whitespace-pre-line text-muted-foreground">{service.eligibility}</p>
                </div>
              ) : null}
              {service.terms_conditions ? (
                <div>
                  <p className="mb-1 font-medium text-foreground">Terms &amp; conditions</p>
                  <p className="whitespace-pre-line text-muted-foreground">
                    {service.terms_conditions}
                  </p>
                </div>
              ) : null}
              {!service.instructions && !service.eligibility && !service.terms_conditions ? (
                <p className="text-muted-foreground">
                  The admin team has not published instructions for this service yet.
                </p>
              ) : null}
            </div>
          </SectionCard>

          {service.document_rules?.length ? (
            <SectionCard
              title="Documents required"
              description="Collect these documents from the customer before applying."
            >
              <ul className="space-y-2">
                {service.document_rules.map((rule) => (
                  <li
                    key={`${rule.doc_type}-${rule.label}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-sm">
                      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="truncate">{rule.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline">{rule.max_size_kb} KB max</Badge>
                      {rule.is_mandatory ? (
                        <Badge variant="outline">Mandatory</Badge>
                      ) : (
                        <Badge variant="outline">Optional</Badge>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}

          {products.length ? (
            <SectionCard
              title="Variants"
              description="Product level pricing and charges configured by the admin team."
            >
              <ServiceCardGrid cards={products} />
            </SectionCard>
          ) : null}

          {referral.length ? (
            <SectionCard
              title="Referral options"
              description="Share the provider link and track the conversion."
            >
              <ul className="space-y-3">
                {referral.map((setting) => (
                  <li key={setting.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <Users className="size-4 text-muted-foreground" aria-hidden />
                        {setting.provider_name}
                      </p>
                      <Button asChild size="sm" className="min-h-11">
                        <Link href="/dashboard/partner/referral">Get referral link</Link>
                      </Button>
                    </div>
                    {setting.instructions ? (
                      <p className="mt-2 text-sm text-muted-foreground">{setting.instructions}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {setting.link_type ? <Badge variant="outline">{setting.link_type}</Badge> : null}
                      {setting.referral_code ? (
                        <span>Referral code: {setting.referral_code}</span>
                      ) : null}
                      {setting.coupon_code ? <span>Coupon: {setting.coupon_code}</span> : null}
                      {setting.expiry_date ? <span>Expires: {setting.expiry_date}</span> : null}
                    </div>
                    {setting.provider_terms ? (
                      <p className="mt-2 text-xs text-muted-foreground">{setting.provider_terms}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}

          <div className="flex flex-wrap gap-3">
            {service.cta.action === "referral" ? (
              <Button asChild className="min-h-11">
                <Link href="/dashboard/partner/referral">
                  <Percent className="size-4" aria-hidden />
                  {service.cta.label}
                </Link>
              </Button>
            ) : (
              <Button asChild className="min-h-11">
                <Link href={`/dashboard/partner/new-application?service_id=${service.service_id}${productParam ? `&product_id=${productParam}` : ""}`}>
                  {service.cta.label}
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/dashboard/partner/marketplace">Browse other services</Link>
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
