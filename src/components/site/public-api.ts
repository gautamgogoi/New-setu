"use client";

import * as React from "react";
import { ApiRequestError, api } from "@/lib/api";

export type PublicSetting = { group: string; key: string; value: string };

export type PublicProduct = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  customer_price?: number | null;
  partner_service_charge?: number | null;
};

export type PublicService = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  eligibility?: string | null;
  instructions?: string | null;
  customer_price?: number | null;
  partner_service_charge?: number | null;
  is_loan_service?: boolean;
  icon?: string | null;
  products?: PublicProduct[];
};

export type PublicCategory = {
  id: number;
  name: string;
  slug: string;
  icon?: string | null;
  description?: string | null;
  services?: PublicService[];
};

export type PublicCategoriesResponse = { categories?: PublicCategory[] };

export type PublicBlogBanner = {
  id: number | string;
  key: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  badge?: string | null;
  cta_label?: string | null;
  cta_url: string;
  placement: string;
  theme?: string | null;
  is_generated?: boolean;
  service_category?: { id?: number; name?: string; slug?: string } | null;
};

export type PublicBlogSeo = {
  local?: {
    meta_title?: string | null;
    meta_description?: string | null;
    keywords?: string[];
    city?: string | null;
    state?: string | null;
    service_slug?: string | null;
  } | null;
  global?: {
    meta_title?: string | null;
    meta_description?: string | null;
    keywords?: string[];
    canonical_url?: string | null;
    og_title?: string | null;
    og_description?: string | null;
    og_type?: string | null;
    twitter_card?: string | null;
    robots?: string | null;
  } | null;
};

export type PublicBlogPost = {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: string | null;
  featured_image_path?: string | null;
  published_at?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  focus_keyword?: string | null;
  canonical_url?: string | null;
  open_graph?: Record<string, unknown> | null;
  seo?: PublicBlogSeo | null;
  blog_category?: { id?: number; name?: string; slug?: string } | null;
  author?: { id?: number; name?: string } | null;
};

export type PublicBlogResponse = {
  posts?: PublicBlogPost[];
  banners?: PublicBlogBanner[];
  inline_banners?: PublicBlogBanner[];
  category_ads?: PublicBlogBanner[];
};

export type PublicBlogPostResponse = {
  post?: PublicBlogPost;
  banners?: {
    top?: PublicBlogBanner[];
    bottom?: PublicBlogBanner[];
    category_ads?: PublicBlogBanner[];
  };
};

export type PublicTestimonial = {
  id: number;
  quote: string;
  name: string;
  designation?: string | null;
  city?: string | null;
};

export type PublicFaq = { id: number; question: string; answer: string; group?: string | null };

/** A legal policy that is published and offered in the footer. */
export type PublicLegalLink = {
  id: number;
  title: string;
  slug: string;
  category: string;
  path: string;
  effective_date?: string | null;
  last_updated_at?: string | null;
  footer_order: number;
};

export type PublicLegalLinksResponse = {
  locale: string;
  links: PublicLegalLink[];
};

/** A social profile that is active on the website. */
export type PublicSocialProfile = {
  network: string;
  url: string;
  label?: string | null;
};

export type PublicBusinessResponse = {
  business?: {
    official_name?: string | null;
    brand_name?: string | null;
    registered_address?: string | null;
    office_address?: string | null;
    city?: string | null;
    district?: string | null;
    state?: string | null;
    pincode?: string | null;
    country?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    support_email?: string | null;
    website?: string | null;
    description?: string | null;
  } | null;
  social_profiles: PublicSocialProfile[];
};

export type PublicStatsSummary = {
  partners?: number | null;
  agents?: number | null;
  distributors?: number | null;
  applications?: number | null;
  states?: number | null;
  centres?: number | null;
};

export type TrackStatusEvent = {
  status?: string | null;
  label?: string | null;
  title?: string | null;
  remarks?: string | null;
  note?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type TrackResult = {
  application_code?: string | null;
  status?: string | null;
  service?: string | null;
  service_name?: string | null;
  partner?: string | null;
  partner_name?: string | null;
  customer_name?: string | null;
  applied_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  current_status?: string | null;
  timeline?: TrackStatusEvent[];
  status_history?: TrackStatusEvent[];
  history?: TrackStatusEvent[];
  events?: TrackStatusEvent[];
};

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiRequestError) return error.message || fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function usePublicResource<T>(path: string | null): {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [nonce, setNonce] = React.useState(0);

  React.useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (!path) {
        setData(null);
        setLoading(false);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      api<T>(path, { auth: false })
        .then((result) => {
          if (active) setData(result);
        })
        .catch((err: unknown) => {
          if (active) setError(errorMessage(err, "We could not load this content right now."));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [path, nonce]);

  const reload = React.useCallback(() => setNonce((n) => n + 1), []);

  return { data, loading, error, reload };
}

export function settingsToMap(settings: PublicSetting[] | null | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  const list = Array.isArray(settings) ? settings : [];
  list.forEach((setting) => {
    if (setting && typeof setting.key === "string") {
      map[setting.key] = setting.value ?? "";
    }
  });
  return map;
}

/** Normalises a list endpoint that may return either a bare array or a wrapped object. */
export function toList<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const value = (payload as Record<string, unknown>)[key];
    if (Array.isArray(value)) return value as T[];
    if (value && typeof value === "object") {
      const nested = Object.values(value as Record<string, unknown>).find((item) =>
        Array.isArray(item),
      );
      if (Array.isArray(nested)) return nested as T[];
    }
  }
  return [];
}

export function settingValue(
  map: Record<string, string>,
  key: string,
  fallback = "",
): string {
  const value = map[key];
  return typeof value === "string" && value.trim().length > 0 ? value : fallback;
}

export function firstErrorMessage(fieldErrors: Record<string, string[]> | undefined, field: string): string | undefined {
  const messages = fieldErrors?.[field];
  if (!messages || messages.length === 0) return undefined;
  return messages[0];
}
