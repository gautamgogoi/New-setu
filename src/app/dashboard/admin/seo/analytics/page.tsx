"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";

import { seoApi, type SeoAnalyticsStatus } from "@/components/dashboard/seo-api";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrap,
} from "@/components/dashboard/shared";

const INTEGRATIONS = [
  { key: "gsc_property", label: "Google Search Console property" },
  { key: "ga4_measurement_id", label: "Google Analytics 4 measurement id" },
  { key: "gtm_container_id", label: "Google Tag Manager container id" },
  { key: "bing_verification", label: "Bing verification" },
  { key: "google_verification", label: "Google site verification" },
];

export default function SeoAnalyticsPage() {
  const [data, setData] = React.useState<SeoAnalyticsStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await seoApi.analytics();
      setData(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The analytics settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const integrations = data?.integrations ?? {};
  const configured = data?.configured_count ?? 0;
  const total = data?.total ?? INTEGRATIONS.length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        description="The tracking and verification integrations that are configured for this site. This panel reads the saved settings; it does not pull traffic or ranking figures."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Configured" value={configured} unit={`of ${total}`} icon={BarChart3} />
        <StatCard
          label="Not configured"
          value={Math.max(total - configured, 0)}
          trend="Add the value in Global settings to activate the integration."
        />
      </div>

      <SectionCard
        title="Integrations"
        description="Read from the analytics group of the SEO settings."
      >
        {loading && !data ? (
          <LoadingBlock label="Reading the saved integrations…" />
        ) : total === 0 ? (
          <EmptyState
            title="No integration slots"
            description="The backend did not return any integration to read."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Integration</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {INTEGRATIONS.map((item) => {
                  const entry = integrations[item.key];
                  const isConfigured = entry?.configured ?? false;
                  return (
                    <TableRow key={item.key}>
                      <TableCell className="font-medium">{item.label}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={isConfigured ? "active" : "inactive"}
                          label={isConfigured ? "Configured" : "Not configured"}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {entry?.value ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      {data?.note ? (
        <SectionCard title="Note" description="Returned by the server.">
          <p className="text-sm text-muted-foreground">{data.note}</p>
        </SectionCard>
      ) : null}
    </div>
  );
}
