"use client";

import * as React from "react";
import Link from "next/link";
import { Filter, Megaphone, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  Pager,
  RefreshButton,
  SearchInput,
  SectionCard,
  useResource,
} from "@/components/dashboard/shared";
import { ServiceCardGrid } from "@/components/dashboard/service-card";
import {
  MARKETPLACE_SORTS,
  type MarketplaceBanner,
  type MarketplaceCard,
  type MarketplaceCategory,
  type MarketplaceFacets,
  type MarketplaceHome,
} from "@/components/dashboard/marketplace-types";

const ALL = "all";

type CatalogueMeta = {
  current_page: number;
  last_page: number;
  total: number;
};

export default function PartnerMarketplacePage() {
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [searchScope, setSearchScope] = React.useState("all");
  const [categoryId, setCategoryId] = React.useState<string>(ALL);
  const [serviceType, setServiceType] = React.useState<string>(ALL);
  const [providerId, setProviderId] = React.useState<string>(ALL);
  const [tagId, setTagId] = React.useState<string>(ALL);
  const [maxCharge, setMaxCharge] = React.useState("");
  const [sort, setSort] = React.useState("newest");
  const [freeOnly, setFreeOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [showFilters, setShowFilters] = React.useState(false);

  // Debounce the search so every keystroke does not hit the API.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const home = useResource<{ data: MarketplaceHome }>("/partner/marketplace/sections");
  const categories = useResource<{ data: MarketplaceCategory[] }>(
    "/partner/marketplace/categories",
  );
  const facets = useResource<{ data: MarketplaceFacets }>("/partner/marketplace/facets");

  const catalogue = useResource<{ data: MarketplaceCard[]; meta: CatalogueMeta }>(
    `/partner/marketplace/catalogue?${new URLSearchParams({
      ...(categoryId !== ALL ? { category_id: categoryId } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(searchScope !== ALL ? { search_scope: searchScope } : {}),
      ...(serviceType !== ALL ? { service_type: serviceType } : {}),
      ...(providerId !== ALL ? { provider_id: providerId } : {}),
      ...(tagId !== ALL ? { tag_id: tagId } : {}),
      ...(maxCharge ? { max_customer_charge: maxCharge } : {}),
      ...(freeOnly ? { free_only: "1" } : {}),
      sort,
      page: String(page),
      per_page: "24",
    }).toString()}`,
  );

  const sections = home.data?.data.sections ?? [];
  const banners = home.data?.data.banners ?? [];
  const cards = catalogue.data?.data ?? [];
  const meta = catalogue.data?.meta;
  const facetData = facets.data?.data;

  const serviceTypes = React.useMemo(
    () => facetData?.service_types ?? [],
    [facetData],
  );

  const hasFilters =
    categoryId !== ALL ||
    serviceType !== ALL ||
    providerId !== ALL ||
    tagId !== ALL ||
    freeOnly ||
    maxCharge !== "" ||
    debouncedSearch !== "";

  const clearFilters = () => {
    setCategoryId(ALL);
    setServiceType(ALL);
    setProviderId(ALL);
    setTagId(ALL);
    setFreeOnly(false);
    setMaxCharge("");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Marketplace"
        description="Every service, charge and commission shown here is configured by the SetuServe admin team."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="min-h-11 lg:hidden"
              onClick={() => setShowFilters((value) => !value)}
              aria-expanded={showFilters}
            >
              <Filter className="size-4" aria-hidden />
              Filters
            </Button>
            <RefreshButton
              onClick={() => {
                void home.reload();
                void catalogue.reload();
              }}
              pending={catalogue.loading}
            />
          </>
        }
      />

      {home.error ? (
        <ErrorBanner message={home.error} onRetry={() => void home.reload()} />
      ) : null}

      {banners.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {banners.map((banner) => (
            <MarketplaceBannerCard key={banner.id} banner={banner} />
          ))}
        </div>
      ) : null}

      <Card>
        <CardContent className="px-4 py-4">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
            }}
            role="search"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="marketplace-quick-search"
                className="text-xs font-medium text-muted-foreground"
              >
                Search the marketplace
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="marketplace-quick-search"
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by service name or description…"
                  className="h-11 pl-9 text-base"
                />
              </div>
            </div>
            <div className="w-full space-y-1.5 sm:w-52">
              <label
                htmlFor="marketplace-quick-scope"
                className="text-xs font-medium text-muted-foreground"
              >
                Search in
              </label>
              <Select
                value={searchScope}
                onValueChange={(value) => {
                  setSearchScope(value);
                  setPage(1);
                }}
              >
                <SelectTrigger id="marketplace-quick-scope" className="h-11 w-full text-base">
                  <SelectValue placeholder="Name & description" />
                </SelectTrigger>
                <SelectContent>
                  {(facetData?.search_scopes ?? []).map((scope) => (
                    <SelectItem key={scope.value} value={scope.value}>
                      {scope.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="min-h-11 sm:w-auto">
              <Search className="size-4" aria-hidden />
              Search
            </Button>
          </form>
          {facets.error ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Search options are unavailable right now. You can still browse and filter by
              category.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {categories.data?.data.length ? (
        <section aria-label="Service categories">
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            Browse by category
          </h2>
          <div className="flex flex-wrap gap-2">
            <CategoryPill
              label="All categories"
              active={categoryId === ALL}
              onClick={() => {
                setCategoryId(ALL);
                setPage(1);
              }}
            />
            {categories.data.data.map((category) => (
              <CategoryPill
                key={category.id}
                label={`${category.name} (${category.services_count})`}
                active={categoryId === String(category.id)}
                onClick={() => {
                  setCategoryId(String(category.id));
                  setPage(1);
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      {home.loading && !sections.length ? (
        <LoadingBlock label="Loading marketplace…" />
      ) : null}

      {sections.map((section) => (
        <SectionCard
          key={section.id}
          title={section.title}
          description={section.description ?? undefined}
        >
          {section.services.length ? (
            <ServiceCardGrid cards={section.services} />
          ) : (
            <p className="text-sm text-muted-foreground">
              The admin team has not added any services to this section yet.
            </p>
          )}
        </SectionCard>
      ))}

      <SectionCard
        title="All services"
        description="Search, filter and sort the complete published catalogue."
      >
        <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
          <aside className={cn(showFilters ? "block" : "hidden lg:block")}>
            <Card className="gap-4 py-4">
              <CardContent className="space-y-4 px-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Filters</p>
                  {hasFilters ? (
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      <X className="size-4" aria-hidden />
                      Clear
                    </Button>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-search"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Search
                  </label>
                  <SearchInput
                    id="marketplace-search"
                    value={search}
                    onChange={(value) => {
                      setSearch(value);
                      setPage(1);
                    }}
                    placeholder="Search services…"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-scope"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Search in
                  </label>
                  <Select
                    value={searchScope}
                    onValueChange={(value) => {
                      setSearchScope(value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="marketplace-scope" className="h-11 w-full text-base">
                      <SelectValue placeholder="Name & description" />
                    </SelectTrigger>
                    <SelectContent>
                      {(facetData?.search_scopes ?? []).map((scope) => (
                        <SelectItem key={scope.value} value={scope.value}>
                          {scope.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-category"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Category
                  </label>
                  <Select
                    value={categoryId}
                    onValueChange={(value) => {
                      setCategoryId(value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="marketplace-category" className="h-11 w-full text-base">
                      <SelectValue placeholder="All categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All categories</SelectItem>
                      {(categories.data?.data ?? []).map((category) => (
                        <SelectItem key={category.id} value={String(category.id)}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-type"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Service type
                  </label>
                  <Select
                    value={serviceType}
                    onValueChange={(value) => {
                      setServiceType(value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="marketplace-type" className="h-11 w-full text-base">
                      <SelectValue placeholder="All service types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All service types</SelectItem>
                      {serviceTypes.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {facetData?.providers.length ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="marketplace-provider"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Provider
                    </label>
                    <Select
                      value={providerId}
                      onValueChange={(value) => {
                        setProviderId(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger
                        id="marketplace-provider"
                        className="h-11 w-full text-base"
                      >
                        <SelectValue placeholder="All providers" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>All providers</SelectItem>
                        {facetData.providers.map((provider) => (
                          <SelectItem key={provider.id} value={String(provider.id)}>
                            {provider.name} ({provider.services_count})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                {facetData?.tags.length ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="marketplace-tag"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Tag
                    </label>
                    <Select
                      value={tagId}
                      onValueChange={(value) => {
                        setTagId(value);
                        setPage(1);
                      }}
                    >
                      <SelectTrigger id="marketplace-tag" className="h-11 w-full text-base">
                        <SelectValue placeholder="All tags" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>All tags</SelectItem>
                        {facetData.tags.map((tag) => (
                          <SelectItem key={tag.id} value={String(tag.id)}>
                            {tag.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-max-charge"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Maximum customer charge (INR)
                  </label>
                  <Input
                    id="marketplace-max-charge"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step="1"
                    value={maxCharge}
                    onChange={(event) => {
                      setMaxCharge(event.target.value);
                      setPage(1);
                    }}
                    placeholder={
                      facetData
                        ? `Up to ${facetData.price_range.max}`
                        : "Any amount"
                    }
                    className="h-11 text-base"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="marketplace-sort"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Sort by
                  </label>
                  <Select value={sort} onValueChange={(value) => setSort(value)}>
                    <SelectTrigger id="marketplace-sort" className="h-11 w-full text-base">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      {MARKETPLACE_SORTS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={freeOnly}
                    onChange={(event) => {
                      setFreeOnly(event.target.checked);
                      setPage(1);
                    }}
                    className="size-4 rounded border-input accent-primary"
                  />
                  Free services only
                </label>
              </CardContent>
            </Card>
          </aside>

          <div className="min-w-0 space-y-4">
            {catalogue.loading && !cards.length ? (
              <LoadingBlock label="Loading services…" />
            ) : null}

            {catalogue.error ? (
              <ErrorBanner
                message={catalogue.error}
                onRetry={() => void catalogue.reload()}
              />
            ) : null}

            {!catalogue.loading && !catalogue.error && !cards.length ? (
              <EmptyState
                title="No services match your filters"
                description="Try clearing the filters, or ask the admin team to publish more services."
                action={
                  hasFilters ? (
                    <Button variant="outline" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : null}

            {cards.length ? (
              <>
                <ServiceCardGrid cards={cards} />
                {meta ? (
                  <Pager
                    currentPage={meta.current_page}
                    lastPage={meta.last_page}
                    total={meta.total}
                    onPageChange={setPage}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

function CategoryPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-foreground hover:bg-muted",
      )}
    >
      {label}
    </button>
  );
}

function MarketplaceBannerCard({ banner }: { banner: MarketplaceBanner }) {
  const inner = (
    <div
      className="flex h-full flex-col justify-center rounded-lg p-4"
      style={{
        backgroundColor: banner.background_colour ?? undefined,
        color: banner.text_colour ?? undefined,
      }}
    >
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Megaphone className="size-4" aria-hidden />
        {banner.title}
      </p>
      {banner.subtitle ? (
        <p className="mt-1 text-xs opacity-90">{banner.subtitle}</p>
      ) : null}
    </div>
  );

  if (banner.link_url && banner.link_type === "internal") {
    return (
      <Link href={banner.link_url} className="block rounded-lg border">
        {inner}
      </Link>
    );
  }

  if (banner.link_url && banner.link_type === "external") {
    return (
      <a
        href={banner.link_url}
        target="_blank"
        rel="noopener noreferrer"
        className="block rounded-lg border"
      >
        {inner}
      </a>
    );
  }

  return <div className="rounded-lg border">{inner}</div>;
}
