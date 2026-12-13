"use client";

import * as React from "react";

import { api, qs } from "@/lib/api";

export type SeoPageType = "page" | "service" | "category" | "location" | "blog";

export type SeoMetadataRow = {
  id: number;
  page_type: SeoPageType;
  entity_id: number | null;
  path: string;
  title: string;
  description: string;
  focus_keyword: string | null;
  secondary_keywords: string[];
  slug: string | null;
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  twitter_card: string;
  robots: "index" | "noindex";
  is_follow: boolean;
  schema_type: string | null;
  status: "draft" | "published";
  published_at: string | null;
  updated_at: string | null;
};

export type SeoKeyword = {
  id: number;
  keyword: string;
  category: string;
  intent: string;
  volume_score: number;
  difficulty_score: number;
  notes: string | null;
  is_active: boolean;
  mappings_count: number;
};

export type SeoKeywordMapping = {
  id: number;
  seo_keyword_id: number;
  keyword: string | null;
  category: string | null;
  page_type: SeoPageType;
  entity_id: number | null;
  path: string | null;
  is_primary: boolean;
};

export type SeoLocation = {
  id: number;
  kind: string;
  name: string;
  slug: string;
  parent_id: number | null;
  state: string | null;
  district: string | null;
  path: string;
  description: string | null;
  services: string[];
  service_mode: string;
  availability_note: string | null;
  contact_note: string | null;
  meta_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  og_image: string | null;
  focus_keyword: string | null;
  is_physical_office: boolean;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
  status: "draft" | "published";
  published_at: string | null;
  sort_order: number;
  faq_count: number;
};

export type SeoServiceArea = {
  id: number;
  seo_business_profile_id: number;
  profile_name: string | null;
  name: string;
  kind: string;
  state: string | null;
  district: string | null;
  description: string | null;
  is_active: boolean;
};

export type SeoContent = {
  id: number;
  content_type: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  path: string;
  meta_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  canonical_url: string | null;
  og_image: string | null;
  schema_type: string | null;
  status: "draft" | "published";
  published_at: string | null;
  updated_display_at: string | null;
  word_count: number;
  category: string | null;
  locale: string;
  effective_date: string | null;
  footer_visible: boolean;
  footer_order: number;
};

export type SeoFaq = {
  id: number;
  question: string;
  answer: string;
  category: string;
  slug: string | null;
  service_id: number | null;
  service_category_id: number | null;
  seo_location_id: number | null;
  is_published: boolean;
  display_order: number;
};

export type SeoRedirect = {
  id: number;
  from_path: string;
  to_path: string;
  status_code: 301 | 302;
  is_active: boolean;
  hit_count: number;
  last_hit_at: string | null;
  notes: string | null;
};

export type SeoInternalLink = {
  id: number;
  source_path: string;
  target_path: string;
  anchor_text: string | null;
  placement: string;
  is_active: boolean;
};

export type SeoSetting = {
  id: number;
  group: string;
  key: string;
  value: string | null;
  type: string;
  description: string | null;
};

export type SeoBusinessProfile = {
  id: number;
  official_name: string;
  brand_name: string | null;
  parent_company: string | null;
  registered_address: string | null;
  office_address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  country: string;
  phone: string | null;
  whatsapp: string | null;
  support_email: string | null;
  website: string | null;
  google_business_profile_url: string | null;
  google_maps_url: string | null;
  logo_path: string | null;
  opening_hours: string[];
  business_description: string | null;
  latitude: string | null;
  longitude: string | null;
  is_primary: boolean;
  service_areas: {
    id: number;
    name: string;
    kind: string;
    state: string | null;
    district: string | null;
    is_active: boolean;
  }[];
};

export type SeoSchemaSetting = {
  id: number;
  schema_type: string;
  page_type: SeoPageType;
  entity_id: number | null;
  is_enabled: boolean;
  settings: Record<string, unknown>;
};

export type SeoSocialProfile = {
  id: number;
  network: string;
  url: string;
  label: string | null;
  is_active: boolean;
  sort_order: number;
};

export type SeoAuditFinding = {
  id: number;
  issue: string;
  severity: "error" | "warning" | "info";
  path: string | null;
  page_type: string;
  entity_id: number | null;
  message: string | null;
  detected_at: string | null;
};

export type SeoAuditSummary = {
  total: number;
  by_issue: Record<string, number>;
  by_severity: Record<string, number>;
  items: SeoAuditFinding[];
};

export type SeoDashboard = {
  counts: Record<string, number>;
  configured: Record<string, boolean | { complete: boolean; missing: string[] }>;
  audit: {
    open_issues: number;
    by_issue: Record<string, number>;
    by_severity: Record<string, number>;
  };
  sitemap: Record<string, number>;
};

export type SeoPageListItem = {
  page_type: string;
  entity_id: number | null;
  path: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
};

export type SeoLocalChecklist = {
  items: {
    key: string;
    label: string;
    is_ready: boolean;
    missing: string | null;
  }[];
  configured: number;
  total: number;
};

export type SeoAnalyticsStatus = {
  integrations: Record<string, { configured: boolean; value: string | null }>;
  configured_count: number;
  total: number;
  note: string;
};

export type SeoSitemapOverview = {
  index: {
    generated_at: string;
    items: { loc: string; lastmod: string; label: string }[];
  };
  counts: Record<string, number>;
  canonical_origin: string;
};

export type SeoSitemapUrls = {
  type: string;
  urls: { loc: string; lastmod: string | null; changefreq: string; priority: number }[];
};

/**
 * The SEO API surface used by the admin panel.
 */
export const seoApi = {
  dashboard: () => api<{ data: SeoDashboard }>("/seo/dashboard"),
  pages: (params: { page_type?: string; search?: string }) =>
    api<{ data: { pages: SeoPageListItem[]; total: number } }>(`/seo/dashboard/pages${qs(params)}`),
  metadataList: (params: { page_type?: string; status?: string; search?: string; page?: number }) =>
    api<{ data: SeoMetadataRow[]; meta: Meta }>(`/seo/metadata${qs(params)}`),
  metadataSave: (body: Record<string, unknown>) =>
    api<{ data: SeoMetadataRow }>("/seo/metadata", { method: "POST", body }),
  metadataUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoMetadataRow }>(`/seo/metadata/${id}`, { method: "PATCH", body }),
  metadataDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/metadata/${id}`, { method: "DELETE" }),
  keywordList: (params: { category?: string; intent?: string; search?: string; page?: number }) =>
    api<{ data: SeoKeyword[]; meta: Meta }>(`/seo/keywords${qs(params)}`),
  keywordCreate: (body: Record<string, unknown>) =>
    api<{ data: SeoKeyword }>("/seo/keywords", { method: "POST", body }),
  keywordUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoKeyword }>(`/seo/keywords/${id}`, { method: "PATCH", body }),
  keywordDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/keywords/${id}`, { method: "DELETE" }),
  mappingList: (params: { page_type?: string; entity_id?: number; page?: number }) =>
    api<{ data: SeoKeywordMapping[]; meta: Meta }>(`/seo/keyword-mappings${qs(params)}`),
  mappingCreate: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/keyword-mappings", { method: "POST", body }),
  mappingDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/keyword-mappings/${id}`, { method: "DELETE" }),
  locationList: (params: { kind?: string; status?: string; state?: string; search?: string; page?: number }) =>
    api<{ data: SeoLocation[]; meta: Meta }>(`/seo/locations${qs(params)}`),
  locationCreate: (body: Record<string, unknown>) =>
    api<{ data: SeoLocation }>("/seo/locations", { method: "POST", body }),
  locationUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoLocation }>(`/seo/locations/${id}`, { method: "PATCH", body }),
  locationDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/locations/${id}`, { method: "DELETE" }),
  serviceAreaList: () => api<{ data: SeoServiceArea[] }>("/seo/service-areas"),
  serviceAreaCreate: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/service-areas", { method: "POST", body }),
  serviceAreaUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: { id: number } }>(`/seo/service-areas/${id}`, { method: "PATCH", body }),
  serviceAreaDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/service-areas/${id}`, { method: "DELETE" }),
  contentList: (params: { content_type?: string; status?: string; search?: string; page?: number }) =>
    api<{ data: SeoContent[]; meta: Meta }>(`/seo/contents${qs(params)}`),
  contentCreate: (body: Record<string, unknown>) => api<{ data: SeoContent }>("/seo/contents", { method: "POST", body }),
  contentUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoContent }>(`/seo/contents/${id}`, { method: "PATCH", body }),
  contentDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/contents/${id}`, { method: "DELETE" }),
  faqList: (params: { category?: string; is_published?: string; search?: string; page?: number }) =>
    api<{ data: SeoFaq[]; meta: Meta }>(`/seo/faqs${qs(params)}`),
  faqCreate: (body: Record<string, unknown>) => api<{ data: SeoFaq }>("/seo/faqs", { method: "POST", body }),
  faqUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoFaq }>(`/seo/faqs/${id}`, { method: "PATCH", body }),
  faqDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/faqs/${id}`, { method: "DELETE" }),
  redirectList: (params: { is_active?: string; search?: string; page?: number }) =>
    api<{ data: SeoRedirect[]; meta: Meta }>(`/seo/redirects${qs(params)}`),
  redirectCreate: (body: Record<string, unknown>) => api<{ data: SeoRedirect }>("/seo/redirects", { method: "POST", body }),
  redirectUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: { id: number } }>(`/seo/redirects/${id}`, { method: "PATCH", body }),
  redirectDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/redirects/${id}`, { method: "DELETE" }),
  linkList: (params: { is_active?: string; search?: string; page?: number }) =>
    api<{ data: SeoInternalLink[]; meta: Meta }>(`/seo/internal-links${qs(params)}`),
  linkCreate: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/internal-links", { method: "POST", body }),
  linkUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: { id: number } }>(`/seo/internal-links/${id}`, { method: "PATCH", body }),
  linkDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/internal-links/${id}`, { method: "DELETE" }),
  settingList: (params: { group?: string } = {}) =>
    api<{ data: SeoSetting[]; groups: string[] }>(`/seo/settings${qs(params)}`),
  settingCreate: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/settings", { method: "POST", body }),
  settingUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: { id: number } }>(`/seo/settings/${id}`, { method: "PATCH", body }),
  settingDelete: (id: number) => api<{ data: { deleted: boolean } }>(`/seo/settings/${id}`, { method: "DELETE" }),
  businessProfileList: () => api<{ data: SeoBusinessProfile[] }>("/seo/business-profiles"),
  businessProfileCreate: (body: Record<string, unknown>) =>
    api<{ data: SeoBusinessProfile }>("/seo/business-profiles", { method: "POST", body }),
  businessProfileUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: SeoBusinessProfile }>(`/seo/business-profiles/${id}`, { method: "PATCH", body }),
  businessProfileDelete: (id: number) =>
    api<{ data: { deleted: boolean } }>(`/seo/business-profiles/${id}`, { method: "DELETE" }),
  schemaSettingList: () => api<{ data: SeoSchemaSetting[] }>("/seo/schema-settings"),
  schemaSettingSave: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/schema-settings", { method: "POST", body }),
  schemaSettingDelete: (id: number) =>
    api<{ data: { deleted: boolean } }>(`/seo/schema-settings/${id}`, { method: "DELETE" }),
  socialProfileList: () => api<{ data: SeoSocialProfile[] }>("/seo/social-profiles"),
  socialProfileCreate: (body: Record<string, unknown>) =>
    api<{ data: { id: number } }>("/seo/social-profiles", { method: "POST", body }),
  socialProfileUpdate: (id: number, body: Record<string, unknown>) =>
    api<{ data: { id: number } }>(`/seo/social-profiles/${id}`, { method: "PATCH", body }),
  socialProfileDelete: (id: number) =>
    api<{ data: { deleted: boolean } }>(`/seo/social-profiles/${id}`, { method: "DELETE" }),
  auditRun: () => api<{ data: { total: number; issues: Record<string, unknown[]>; ran_at: string } }>("/seo/audit/run", { method: "POST" }),
  auditFindings: (params: { issue?: string; severity?: string } = {}) =>
    api<{ data: SeoAuditSummary }>(`/seo/audit/findings${qs(params)}`),
  auditResolve: (id: number) =>
    api<{ data: { id: number; is_resolved: boolean } }>(`/seo/audit/findings/${id}/resolve`, { method: "POST" }),
  sitemapOverview: () => api<{ data: SeoSitemapOverview }>("/seo/sitemaps"),
  sitemapUrls: (type: string) => api<{ data: SeoSitemapUrls }>(`/seo/sitemaps/${type}`),
  localChecklist: () => api<{ data: SeoLocalChecklist }>("/seo/local-checklist"),
  analytics: () => api<{ data: SeoAnalyticsStatus }>("/seo/analytics"),
};

type Meta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

/**
 * A tiny form helper so every SEO editor shares the same dirty state
 * handling.
 */
export function useSeoForm<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = React.useState<T>(initial);
  const [dirty, setDirty] = React.useState(false);

  const set = React.useCallback((key: keyof T, value: T[keyof T]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }, []);

  const reset = React.useCallback((next: T) => {
    setValues(next);
    setDirty(false);
  }, []);

  return { values, set, dirty, reset };
}
