"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";

import { seoApi, type SeoSitemapOverview, type SeoSitemapUrls } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrap,
} from "@/components/dashboard/shared";

const TYPES = [
  { value: "pages", label: "Static pages" },
  { value: "services", label: "Services" },
  { value: "categories", label: "Categories" },
  { value: "locations", label: "Locations" },
  { value: "blog", label: "Blog" },
];

export default function SeoSitemapsPage() {
  const [overview, setOverview] = React.useState<SeoSitemapOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [type, setType] = React.useState("pages");
  const [urls, setUrls] = React.useState<SeoSitemapUrls | null>(null);
  const [urlsLoading, setUrlsLoading] = React.useState(false);
  const [urlsError, setUrlsError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await seoApi.sitemapOverview();
      setOverview(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sitemap overview could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const loadUrls = React.useCallback(async (nextType: string) => {
    setType(nextType);
    setUrlsLoading(true);
    setUrlsError(null);
    try {
      const response = await seoApi.sitemapUrls(nextType);
      setUrls(response.data);
    } catch (err) {
      setUrlsError(err instanceof Error ? err.message : "The sitemap could not be loaded.");
    } finally {
      setUrlsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void loadUrls("pages");
    });
  }, [loadUrls]);

  const counts = overview?.counts ?? {};
  const index = overview?.index;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sitemaps"
        description="The sitemap index and the child sitemaps are generated at request time from the real published content, so a URL only appears after it is published."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void load()} pending={loading} />
            {overview?.canonical_origin ? (
              <Button asChild variant="outline" size="sm">
                <a
                  href={overview.canonical_origin}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  {overview.canonical_origin}
                </a>
              </Button>
            ) : null}
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {TYPES.map((item) => (
          <StatCard key={item.value} label={item.label} value={counts[item.value] ?? 0} />
        ))}
      </div>

      <SectionCard
        title="Sitemap index"
        description="The entry file that lists every child sitemap."
      >
        {loading && !index ? (
          <LoadingBlock label="Loading the index…" />
        ) : !index?.items?.length ? (
          <EmptyState title="No child sitemaps" description="Nothing is published yet, so the index is empty." />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sitemap</TableHead>
                  <TableHead>Last modified</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {index.items.map((item) => (
                  <TableRow key={item.loc}>
                    <TableCell className="font-mono text-xs">{item.loc}</TableCell>
                    <TableCell>{item.lastmod}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard
        title="Child sitemap"
        description="The exact URLs that are published, so you can see them before a search engine does."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {TYPES.map((item) => (
              <Button
                key={item.value}
                variant={type === item.value ? "default" : "outline"}
                size="sm"
                onClick={() => void loadUrls(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        }
      >
        {urlsError ? <ErrorBanner message={urlsError} onRetry={() => void loadUrls(type)} /> : null}

        {urlsLoading && !urls ? (
          <LoadingBlock label="Loading the URLs…" />
        ) : !urls?.urls?.length ? (
          <EmptyState
            title="No URLs in this sitemap"
            description="Nothing of this kind is published yet."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>URL</TableHead>
                  <TableHead>Last modified</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Priority</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {urls.urls.map((url) => (
                  <TableRow key={url.loc}>
                    <TableCell className="font-mono text-xs">{url.loc}</TableCell>
                    <TableCell>{url.lastmod ?? "—"}</TableCell>
                    <TableCell>{url.changefreq}</TableCell>
                    <TableCell>{url.priority}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </div>
  );
}
