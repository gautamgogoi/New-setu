"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, CircleDashed } from "lucide-react";

import { seoApi, type SeoLocalChecklist } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
} from "@/components/dashboard/shared";

export default function SeoLocalPage() {
  const [data, setData] = React.useState<SeoLocalChecklist | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await seoApi.localChecklist();
      setData(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The local checklist could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const items = data?.items ?? [];
  const ready = data?.configured ?? 0;
  const total = data?.total ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Local SEO"
        description="The checklist for the local search readiness of SetuServe. Each line states exactly which field is missing. Nothing here is scored and nothing is claimed to be complete when the data is absent."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Ready" value={ready} unit={`of ${total}`} />
        <StatCard
          label="Still to do"
          value={Math.max(total - ready, 0)}
          trend="Each item below names the field to add."
        />
      </div>

      <SectionCard title="Checklist" description="What is configured and what is missing.">
        {loading && !data ? (
          <LoadingBlock label="Reading the published content…" />
        ) : items.length === 0 ? (
          <EmptyState
            title="Nothing to check yet"
            description="Add a business profile first, then the checklist can read it."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <li key={item.key} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start gap-2">
                  {item.is_ready ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                  )}
                  <span className="text-sm font-medium">{item.label}</span>
                </div>
                {item.missing ? (
                  <p className="pl-6 text-sm text-muted-foreground">{item.missing}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Where to complete this"
        description="Each checklist item is completed in one of the panels of the SEO Management menu."
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/seo/business">
              Business profile
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/seo/locations">
              Locations and service areas
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/seo/faqs">
              FAQ library
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/seo/social">
              Social profiles
            </Link>
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
