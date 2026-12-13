"use client";

import * as React from "react";
import Link from "next/link";
import { Filter, Layers3, Megaphone, Search, SlidersHorizontal, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  EmptyState, ErrorBanner, LoadingBlock, PageHeader, Pager, RefreshButton,
  SectionCard, useResource,
} from "@/components/dashboard/shared";
import { ServiceCardGrid } from "@/components/dashboard/service-card";
import {
  MARKETPLACE_SORTS, type MarketplaceBanner, type MarketplaceCard,
  type MarketplaceCategory, type MarketplaceFacets, type MarketplaceHome,
} from "@/components/dashboard/marketplace-types";

const ALL = "all";
type CatalogueMeta = { current_page: number; last_page: number; total: number };

export default function PartnerMarketplacePage() {
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [searchScope, setSearchScope] = React.useState("all");
  const [categoryId, setCategoryId] = React.useState(ALL);
  const [serviceType, setServiceType] = React.useState(ALL);
  const [providerId, setProviderId] = React.useState(ALL);
  const [tagId, setTagId] = React.useState(ALL);
  const [maxCharge, setMaxCharge] = React.useState("");
  const [sort, setSort] = React.useState("newest");
  const [freeOnly, setFreeOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [showFilters, setShowFilters] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const home = useResource<{ data: MarketplaceHome }>("/partner/marketplace/sections");
  const categories = useResource<{ data: MarketplaceCategory[] }>("/partner/marketplace/categories");
  const facets = useResource<{ data: MarketplaceFacets }>("/partner/marketplace/facets");

  const params = new URLSearchParams({
    ...(categoryId !== ALL ? { category_id: categoryId } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(searchScope !== ALL ? { search_scope: searchScope } : {}),
    ...(serviceType !== ALL ? { service_type: serviceType } : {}),
    ...(providerId !== ALL ? { provider_id: providerId } : {}),
    ...(tagId !== ALL ? { tag_id: tagId } : {}),
    ...(maxCharge.trim() ? { max_customer_charge: maxCharge.trim() } : {}),
    ...(freeOnly ? { free_only: "1" } : {}),
    sort, page: String(page), per_page: "24",
  });
  const catalogue = useResource<{ data: MarketplaceCard[]; meta: CatalogueMeta }>(
    `/partner/marketplace/catalogue?${params.toString()}`,
  );

  const sections = home.data?.data.sections ?? [];
  const banners = home.data?.data.banners ?? [];
  const categoryList = categories.data?.data ?? [];
  const facetData = facets.data?.data;
  const cards = catalogue.data?.data ?? [];
  const meta = catalogue.data?.meta;
  const hasFilters = Boolean(
    debouncedSearch || categoryId !== ALL || serviceType !== ALL ||
    providerId !== ALL || tagId !== ALL || freeOnly || maxCharge.trim(),
  );
  const activeCount = [
    Boolean(debouncedSearch), categoryId !== ALL, serviceType !== ALL,
    providerId !== ALL, tagId !== ALL, freeOnly, Boolean(maxCharge.trim()),
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearch(""); setDebouncedSearch(""); setSearchScope("all");
    setCategoryId(ALL); setServiceType(ALL); setProviderId(ALL);
    setTagId(ALL); setFreeOnly(false); setMaxCharge(""); setSort("newest");
    setPage(1);
  };

  const chooseCategory = (id: string) => {
    setCategoryId(id);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Marketplace"
        description="Discover services, compare customer charges and view partner commission details."
        actions={
          <RefreshButton
            onClick={() => { void home.reload(); void categories.reload(); void facets.reload(); void catalogue.reload(); }}
            pending={catalogue.loading}
          />
        }
      />

      {home.error ? <ErrorBanner message={home.error} onRetry={() => void home.reload()} /> : null}
      {banners.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {banners.map((banner) => <MarketplaceBannerCard key={banner.id} banner={banner} />)}
        </div>
      ) : null}

      <Card className="overflow-hidden border-border/70 shadow-sm">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Search className="size-4 text-primary" aria-hidden />
            Find the right service
          </div>
          <form
            role="search"
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => { event.preventDefault(); setDebouncedSearch(search.trim()); setPage(1); }}
          >
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Search service, provider or keyword…"
                aria-label="Search services"
                className="h-12 pl-9 text-base"
              />
              {search ? (
                <button type="button" onClick={() => { setSearch(""); setDebouncedSearch(""); setPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Clear search">
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
            <Button type="submit" className="h-12 sm:px-7">Search services</Button>
            <Button type="button" variant="outline" className="h-12" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters{activeCount ? <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">{activeCount}</span> : null}
            </Button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Search in</span>
            <Select value={searchScope} onValueChange={(value) => { setSearchScope(value); setPage(1); }}>
              <SelectTrigger className="h-9 w-full sm:w-56"><SelectValue placeholder="All fields" /></SelectTrigger>
              <SelectContent>
                {(facetData?.search_scopes ?? []).map((scope) => <SelectItem key={scope.value} value={scope.value}>{scope.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {facets.error ? <span className="text-xs text-muted-foreground">Some search options are temporarily unavailable.</span> : null}
          </div>
        </CardContent>
      </Card>

      <section aria-label="Browse services by category" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Explore catalogue</p>
            <h2 className="mt-1 text-lg font-semibold sm:text-xl">Browse by category</h2>
            <p className="text-sm text-muted-foreground">Choose a category to narrow down the services.</p>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">{categoryList.length} categories</span>
        </div>
        {categories.loading && !categoryList.length ? <LoadingBlock rows={2} label="Loading categories" /> : null}
        {categories.error ? <ErrorBanner message={categories.error} onRetry={() => void categories.reload()} /> : null}
        {categoryList.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            <CategoryTile label="All services" count={categoryList.reduce((n, c) => n + (c.services_count || 0), 0)} active={categoryId === ALL} onClick={() => chooseCategory(ALL)} />
            {categoryList.map((category) => (
              <CategoryTile key={category.id} label={category.name} count={category.services_count} active={categoryId === String(category.id)} onClick={() => chooseCategory(String(category.id))} />
            ))}
          </div>
        ) : null}
      </section>

      {showFilters ? (
        <Card className="border-primary/20 bg-muted/20">
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold"><Filter className="size-4" /> Refine results</div>
              <Button variant="ghost" size="sm" onClick={clearFilters} disabled={!hasFilters && sort === "newest"}>Reset all</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <FilterSelect label="Category" value={categoryId} onChange={chooseCategory}>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categoryList.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
              </FilterSelect>
              <FilterSelect label="Service type" value={serviceType} onChange={(v) => { setServiceType(v); setPage(1); }}>
                <SelectItem value={ALL}>All service types</SelectItem>
                {(facetData?.service_types ?? []).map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}
              </FilterSelect>
              <FilterSelect label="Provider" value={providerId} onChange={(v) => { setProviderId(v); setPage(1); }}>
                <SelectItem value={ALL}>All providers</SelectItem>
                {(facetData?.providers ?? []).map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name} ({v.services_count})</SelectItem>)}
              </FilterSelect>
              <FilterSelect label="Tag" value={tagId} onChange={(v) => { setTagId(v); setPage(1); }}>
                <SelectItem value={ALL}>All tags</SelectItem>
                {(facetData?.tags ?? []).map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>)}
              </FilterSelect>
              <div className="space-y-1.5">
                <label htmlFor="marketplace-max-charge" className="text-xs font-medium text-muted-foreground">Maximum customer charge (₹)</label>
                <Input id="marketplace-max-charge" type="number" inputMode="decimal" min="0" step="1" value={maxCharge} onChange={(e) => { setMaxCharge(e.target.value); setPage(1); }} placeholder={facetData ? `Up to ₹${facetData.price_range.max}` : "Any amount"} className="h-11 bg-background" />
              </div>
              <FilterSelect label="Sort results" value={sort} onChange={(v) => { setSort(v); setPage(1); }}>
                {MARKETPLACE_SORTS.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}
              </FilterSelect>
            </div>
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={freeOnly} onChange={(e) => { setFreeOnly(e.target.checked); setPage(1); }} className="size-4 rounded border-input accent-primary" />
              Show free services only
            </label>
          </CardContent>
        </Card>
      ) : null}

      {hasFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Active filters:</span>
          {debouncedSearch ? <ActiveChip label={`Search: ${debouncedSearch}`} onRemove={() => { setSearch(""); setDebouncedSearch(""); setPage(1); }} /> : null}
          {categoryId !== ALL ? <ActiveChip label={categoryList.find((c) => String(c.id) === categoryId)?.name ?? "Category"} onRemove={() => chooseCategory(ALL)} /> : null}
          {serviceType !== ALL ? <ActiveChip label={serviceType} onRemove={() => setServiceType(ALL)} /> : null}
          {providerId !== ALL ? <ActiveChip label={facetData?.providers.find((v) => String(v.id) === providerId)?.name ?? "Provider"} onRemove={() => setProviderId(ALL)} /> : null}
          {tagId !== ALL ? <ActiveChip label={facetData?.tags.find((v) => String(v.id) === tagId)?.name ?? "Tag"} onRemove={() => setTagId(ALL)} /> : null}
          {freeOnly ? <ActiveChip label="Free only" onRemove={() => setFreeOnly(false)} /> : null}
          {maxCharge ? <ActiveChip label={`Up to ₹${maxCharge}`} onRemove={() => setMaxCharge("")} /> : null}
          <button type="button" onClick={clearFilters} className="px-2 py-1 text-xs font-medium text-primary hover:underline">Clear all</button>
        </div>
      ) : null}

      {!hasFilters && home.loading && !sections.length ? <LoadingBlock label="Loading marketplace sections…" /> : null}
      {!hasFilters ? sections.map((section) => (
        <SectionCard key={section.id} title={section.title} description={section.description ?? undefined}>
          {section.services.length ? <ServiceCardGrid cards={section.services} /> : <p className="text-sm text-muted-foreground">No services have been added to this section yet.</p>}
        </SectionCard>
      )) : null}

      <SectionCard title={hasFilters ? "Matching services" : "All services"} description="Published services available to your partner account.">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{meta ? `${meta.total} service${meta.total === 1 ? "" : "s"} found` : "Browse the published catalogue"}</p>
          {catalogue.loading ? <span className="text-xs text-muted-foreground">Updating results…</span> : null}
        </div>
        {catalogue.error ? <ErrorBanner message={catalogue.error} onRetry={() => void catalogue.reload()} /> : null}
        {catalogue.loading && !cards.length ? <LoadingBlock label="Loading services…" /> : null}
        {!catalogue.loading && !catalogue.error && !cards.length ? (
          <EmptyState title="No matching services found" description="Try another keyword or remove one or more filters to see more services." action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Clear all filters</Button> : undefined} />
        ) : null}
        {cards.length ? (
          <div className="space-y-4">
            <ServiceCardGrid cards={cards} />
            {meta ? <Pager currentPage={meta.current_page} lastPage={meta.last_page} total={meta.total} onPageChange={setPage} /> : null}
          </div>
        ) : null}
      </SectionCard>
    </div>
  );
}

function CategoryTile({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn(
      "group flex min-h-[94px] items-center gap-3 rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm sm:min-h-[104px] sm:p-4",
      active ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border/70 bg-card hover:bg-muted/40",
    )}>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", active ? "bg-primary text-primary-foreground" : "bg-muted text-primary group-hover:bg-primary/10")}>
        <Layers3 className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block line-clamp-2 text-sm font-semibold leading-snug">{label}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{count} {count === 1 ? "service" : "services"}</span>
      </span>
    </button>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11 w-full bg-background"><SelectValue /></SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

function ActiveChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-3 text-xs font-medium text-foreground hover:bg-primary/10">
      {label}<X className="size-3.5" aria-hidden />
    </button>
  );
}

function MarketplaceBannerCard({ banner }: { banner: MarketplaceBanner }) {
  const inner = (
    <div className="flex h-full flex-col justify-center rounded-lg p-4" style={{ backgroundColor: banner.background_colour ?? undefined, color: banner.text_colour ?? undefined }}>
      <p className="flex items-center gap-1.5 text-sm font-semibold"><Megaphone className="size-4" aria-hidden />{banner.title}</p>
      {banner.subtitle ? <p className="mt-1 text-xs opacity-90">{banner.subtitle}</p> : null}
    </div>
  );
  if (banner.link_url && banner.link_type === "internal") return <Link href={banner.link_url} className="block rounded-lg border">{inner}</Link>;
  if (banner.link_url && banner.link_type === "external") return <a href={banner.link_url} target="_blank" rel="noopener noreferrer" className="block rounded-lg border">{inner}</a>;
  return <div className="rounded-lg border">{inner}</div>;
}
