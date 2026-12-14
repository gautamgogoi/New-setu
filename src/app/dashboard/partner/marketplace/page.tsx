"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, BriefcaseBusiness, CarFront, GraduationCap,
  HeartPulse, Home, Landmark, Layers3, Search, ShieldCheck, ShoppingBag,
  Smartphone, Wallet, Plane, FileText,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader, RefreshButton, useResource } from "@/components/dashboard/shared";
import { ServiceCardGrid } from "@/components/dashboard/service-card";
import { type MarketplaceCard, type MarketplaceCategory } from "@/components/dashboard/marketplace-types";

const iconFor = (name: string) => {
  const value = name.toLowerCase();
  if (/loan|bank|finance|credit|money/.test(value)) return Landmark;
  if (/vehicle|car|auto|transport/.test(value)) return CarFront;
  if (/mobile|digital|technology|telecom/.test(value)) return Smartphone;
  if (/health|medical|hospital/.test(value)) return HeartPulse;
  if (/education|study|school/.test(value)) return GraduationCap;
  if (/insurance|protection/.test(value)) return ShieldCheck;
  if (/home|property|real estate/.test(value)) return Home;
  if (/travel|tour/.test(value)) return Plane;
  if (/shopping|ecommerce|product/.test(value)) return ShoppingBag;
  if (/wallet|payment|bill/.test(value)) return Wallet;
  if (/document|certificate|government/.test(value)) return FileText;
  if (/business|enterprise/.test(value)) return BriefcaseBusiness;
  return Layers3;
};

const palettes = [
  "from-sky-500/15 via-cyan-500/10 to-blue-500/5 border-sky-200/70",
  "from-violet-500/15 via-fuchsia-500/10 to-purple-500/5 border-violet-200/70",
  "from-emerald-500/15 via-teal-500/10 to-green-500/5 border-emerald-200/70",
  "from-amber-500/15 via-orange-500/10 to-yellow-500/5 border-amber-200/70",
  "from-rose-500/15 via-pink-500/10 to-red-500/5 border-rose-200/70",
  "from-indigo-500/15 via-blue-500/10 to-sky-500/5 border-indigo-200/70",
];

export default function PartnerMarketplacePage() {
  const [selectedCategory, setSelectedCategory] = React.useState<MarketplaceCategory | null>(null);
  const [search, setSearch] = React.useState("");
  const categories = useResource<{ data: MarketplaceCategory[] }>("/partner/marketplace/categories");
  const params = new URLSearchParams({
    ...(selectedCategory ? { category_id: String(selectedCategory.id) } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    sort: "popular",
    per_page: "100",
  });
  const catalogue = useResource<{ data: MarketplaceCard[] }>(
    selectedCategory ? `/partner/marketplace/catalogue?${params.toString()}` : null,
  );
  const categoryList = categories.data?.data ?? [];
  const cards = catalogue.data?.data ?? [];

  const openCategory = (category: MarketplaceCategory) => {
    setSearch("");
    setSelectedCategory(category);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Marketplace"
        description="Explore trusted services and products available to your partner centre."
        actions={<RefreshButton onClick={() => { void categories.reload(); if (selectedCategory) void catalogue.reload(); }} pending={categories.loading || catalogue.loading} />}
      />

      {!selectedCategory ? (
        <section className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 p-5 text-white shadow-sm sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full border-[36px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-24 right-24 size-56 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="relative max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">Partner service hub</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">What are you looking for today?</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100/80">Choose a category to explore its services, products, charges and partner benefits.</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-blue-50">
                <Layers3 className="size-4" /> {categoryList.length} service categories
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Explore</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight">Browse categories</h2>
              <p className="mt-1 text-sm text-muted-foreground">Select a category to see what’s available.</p>
            </div>
          </div>

          {categories.loading && !categoryList.length ? <LoadingBlock label="Loading categories…" /> : null}
          {categories.error ? <ErrorBanner message={categories.error} onRetry={() => void categories.reload()} /> : null}
          {!categories.loading && !categories.error && !categoryList.length ? (
            <EmptyState title="No categories available" description="Published service categories will appear here." />
          ) : null}

          {categoryList.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {categoryList.map((category: MarketplaceCategory, index: number) => {
                const Icon = iconFor(category.name);
                return (
                  <button key={category.id} type="button" onClick={() => openCategory(category)} className="group text-left">
                    <Card className={`h-full overflow-hidden rounded-[1.4rem] border bg-gradient-to-br ${palettes[index % palettes.length]} shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl`}>
                      <CardContent className="relative flex min-h-[190px] flex-col justify-between overflow-hidden p-5 sm:p-6">
                        <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full border-[22px] border-white/25 transition-transform duration-500 group-hover:scale-110" />
                        <div className="pointer-events-none absolute -bottom-16 -right-4 size-36 rounded-full bg-white/30 blur-2xl" />
                        <div className="relative flex items-start justify-between gap-3">
                          <div className="flex size-14 items-center justify-center rounded-2xl border border-white/80 bg-white/85 text-slate-800 shadow-md transition-transform duration-300 group-hover:rotate-[-5deg] group-hover:scale-105">
                            <Icon className="size-7" strokeWidth={1.8} />
                          </div>
                          <span className="rounded-full border border-white/70 bg-white/65 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-sm">
                            {category.services_count} {category.services_count === 1 ? "service" : "services"}
                          </span>
                        </div>
                        <div className="relative mt-7">
                          <h3 className="text-lg font-extrabold leading-tight tracking-tight text-slate-950">{category.name}</h3>
                          <p className="mt-1.5 line-clamp-2 min-h-9 text-xs leading-relaxed text-slate-700">
                            {category.description || `Explore available ${category.name.toLowerCase()} services and products.`}
                          </p>
                          <div className="mt-4 flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-700">Explore category</span>
                            <span className="flex size-9 items-center justify-center rounded-full bg-slate-950 text-white shadow-md transition-all duration-300 group-hover:translate-x-1 group-hover:bg-slate-800">
                              <ArrowRight className="size-4" />
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" onClick={() => { setSelectedCategory(null); setSearch(""); }} aria-label="Back to categories">
                <ArrowLeft className="size-4" />
              </Button>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Marketplace category</p>
                <h2 className="text-xl font-bold tracking-tight">{selectedCategory.name}</h2>
                <p className="text-sm text-muted-foreground">{selectedCategory.services_count} available {selectedCategory.services_count === 1 ? "service" : "services"}</p>
              </div>
            </div>
            <Button variant="ghost" onClick={() => setSelectedCategory(null)}>All categories</Button>
          </div>

          {selectedCategory.description ? <p className="max-w-3xl text-sm text-muted-foreground">{selectedCategory.description}</p> : null}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search in ${selectedCategory.name}…`} className="h-12 pl-9" />
          </div>
          {catalogue.error ? <ErrorBanner message={catalogue.error} onRetry={() => void catalogue.reload()} /> : null}
          {catalogue.loading && !cards.length ? <LoadingBlock label="Loading category services…" /> : null}
          {!catalogue.loading && !catalogue.error && !cards.length ? (
            <EmptyState title="No services in this category yet" description="Please check another category or come back later." action={<Button variant="outline" onClick={() => setSelectedCategory(null)}>Browse categories</Button>} />
          ) : null}
          {cards.length ? <ServiceCardGrid cards={cards} /> : null}
        </section>
      )}
    </div>
  );
}
