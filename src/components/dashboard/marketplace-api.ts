import { api, qs, type Paginated } from "@/lib/api";
import type {
  MarketplaceCard,
  MarketplaceCategory,
  MarketplaceFacets,
  MarketplaceHome,
  MarketplaceServiceDetail,
  ReferralLink,
  ReferralLinkPayload,
  ReferralService,
  ReferralTracking,
} from "@/components/dashboard/marketplace-types";

/**
 * API client for the Service Marketplace.
 *
 * The partner facing endpoints live under `/partner/marketplace` and the
 * admin ones under `/admin/marketplace`. Nothing here caches: the catalogue
 * is re-read on every mount so an admin change is reflected immediately.
 */

export type CatalogueFilters = {
  category_id?: number | null;
  search?: string;
  search_scope?: string;
  service_type?: string;
  provider_id?: number | null;
  tag_id?: number | null;
  free_only?: boolean;
  max_customer_charge?: number | null;
  sort?: string;
  page?: number;
  per_page?: number;
};

export function marketplaceHome() {
  return api<{ data: MarketplaceHome }>("/partner/marketplace/sections");
}

export function marketplaceCatalogue(filters: CatalogueFilters) {
  return api<Paginated<MarketplaceCard>>(
    `/partner/marketplace/catalogue${qs({
      category_id: filters.category_id ?? undefined,
      search: filters.search || undefined,
      search_scope: filters.search_scope || undefined,
      service_type: filters.service_type || undefined,
      provider_id: filters.provider_id ?? undefined,
      tag_id: filters.tag_id ?? undefined,
      free_only: filters.free_only ? 1 : undefined,
      max_customer_charge: filters.max_customer_charge ?? undefined,
      sort: filters.sort || undefined,
      page: filters.page ?? undefined,
      per_page: filters.per_page ?? 24,
    })}`,
  );
}

export function marketplaceCategories() {
  return api<{ data: MarketplaceCategory[] }>("/partner/marketplace/categories");
}

/**
 * The available search options. Everything the partner can filter by comes
 * from the server, so the search screen never offers an option the admin
 * team has not configured.
 */
export function marketplaceFacets() {
  return api<{ data: MarketplaceFacets }>("/partner/marketplace/facets");
}

export function marketplaceService(id: number) {
  return api<{ data: MarketplaceServiceDetail }>(`/partner/marketplace/services/${id}`);
}

export function referralServices() {
  return api<{ data: ReferralService[] }>("/partner/marketplace/referral-services");
}

export function referralLinks() {
  return api<Paginated<ReferralLink>>("/partner/marketplace/referral-links");
}

export function generateReferralLink(serviceReferralSettingId: number) {
  return api<{ data: ReferralLinkPayload }>("/partner/marketplace/referral-links", {
    method: "POST",
    body: { service_referral_setting_id: serviceReferralSettingId },
  });
}

export function referralTracking() {
  return api<{ data: ReferralTracking }>("/partner/marketplace/referral-tracking");
}
