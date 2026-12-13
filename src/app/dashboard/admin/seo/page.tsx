"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CircleDashed,
  FileText,
  MapPin,
  Search,
} from "lucide-react";

import { seoApi, type SeoDashboard } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/shared";

type Section = {
  key: string;
  label: string;
  href: string;
  count?: number;
  configured: boolean;
  note?: string;
};

export default function SeoOverviewPage() {
  const [data, setData] = React.useState<SeoDashboard | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await seoApi.dashboard();
      setData(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The SEO overview could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const counts = data?.counts ?? {};
  const configured = data?.configured ?? {};

  const sections: Section[] = [
    {
      key: "metadata",
      label: "Page metadata",
      href: "/dashboard/admin/seo/metadata",
      count: counts.metadata,
      configured: Boolean(counts.metadata),
      note: "Title, description and canonical of every public page.",
    },
    {
      key: "keywords",
      label: "Keyword library",
      href: "/dashboard/admin/seo/keywords",
      count: counts.keywords,
      configured: Boolean(configured.keywords),
      note: "The keywords this site targets, and the page each one belongs to.",
    },
    {
      key: "locations",
      label: "Locations",
      href: "/dashboard/admin/seo/locations",
      count: counts.published_locations,
      configured: Boolean(configured.locations),
      note: "The city, district and service area pages that are published.",
    },
    {
      key: "content",
      label: "Content library",
      href: "/dashboard/admin/seo/content",
      count: counts.published_content,
      configured: Boolean(configured.content),
      note: "The editorial pages written for search and for customers.",
    },
    {
      key: "faqs",
      label: "FAQ library",
      href: "/dashboard/admin/seo/faqs",
      count: counts.published_faqs,
      configured: Boolean(configured.faqs),
      note: "The questions that appear on the service and location pages.",
    },
    {
      key: "redirects",
      label: "Redirects",
      href: "/dashboard/admin/seo/redirects",
      count: counts.redirects,
      configured: Boolean(configured.redirects),
      note: "The 301 table used when a URL changes.",
    },
    {
      key: "internal_links",
      label: "Internal links",
      href: "/dashboard/admin/seo/internal-links",
      count: counts.internal_links,
      configured: Boolean(configured.internal_links),
      note: "The curated links between the pages of this site.",
    },
    {
      key: "business",
      label: "Business information",
      href: "/dashboard/admin/seo/business",
      configured: Boolean(configured.business_profile),
      note: "The name, address and phone that feed the structured data.",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SEO Management"
        description="Everything the site publishes to search engines and to language models, in one place. Every figure below is counted from the live database."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading the SEO overview…" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Published locations"
              value={counts.published_locations ?? 0}
              icon={MapPin}
              trend={`${counts.locations ?? 0} total`}
            />
            <StatCard
              label="Metadata rows"
              value={counts.metadata ?? 0}
              icon={FileText}
              trend={`${counts.services ?? 0} live services`}
            />
            <StatCard
              label="Open audit issues"
              value={data?.audit.open_issues ?? 0}
              icon={Activity}
              trend={
                data?.audit.by_severity?.error
                  ? `${data.audit.by_severity.error} errors`
                  : "No errors recorded"
              }
            />
            <StatCard
              label="Sitemap URLs"
              value={Object.values(data?.sitemap ?? {}).reduce((sum, value) => sum + value, 0)}
              icon={BarChart3}
              trend="Across all child sitemaps"
            />
          </div>

          <SectionCard
            title="Setup status"
            description="A section is marked ready only when it holds real, published content."
          >
            <ul className="grid gap-3 sm:grid-cols-2">
              {sections.map((section) => (
                <li
                  key={section.key}
                  className="flex items-start gap-3 rounded-lg border border-border p-4"
                >
                  {section.configured ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{section.label}</span>
                      {section.count !== undefined ? (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {section.count}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{section.note}</p>
                    <Button asChild variant="link" className="h-auto p-0 text-xs">
                      <Link href={section.href}>Open</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Audit findings</CardTitle>
                <CardDescription>
                  The issues the automatic check can prove from the database.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {Object.keys(data?.audit.by_issue ?? {}).length === 0 ? (
                  <EmptyState
                    title="No open findings"
                    description="Run the SEO audit to check the current content again."
                  />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {Object.entries(data?.audit.by_issue ?? {}).map(([issue, count]) => (
                      <li
                        key={issue}
                        className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                      >
                        <span className="text-sm">{issue.replace(/_/g, " ")}</span>
                        <StatusBadge status="PENDING" label={`${count}`} />
                      </li>
                    ))}
                  </ul>
                )}
                <Button asChild variant="outline" className="mt-4 min-h-11">
                  <Link href="/dashboard/admin/seo/audit">
                    <Search className="size-4" aria-hidden="true" />
                    Open the SEO audit
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Local SEO readiness</CardTitle>
                <CardDescription>
                  The exact fields that still have to be filled in.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  The local checklist checks the business profile, the published service areas,
                  the physical office and the name, address and phone consistency.
                </p>
                <Button asChild variant="outline" className="mt-4 min-h-11">
                  <Link href="/dashboard/admin/seo/local">
                    <MapPin className="size-4" aria-hidden="true" />
                    Open the local checklist
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
