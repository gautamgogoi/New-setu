/**
 * Typed payloads for the Service Marketplace.
 *
 * Every amount, label and tag on these types comes from the server. The
 * frontend never computes a price, a commission or a badge — it renders what
 * the API returns.
 */

export type MarketplaceTagColours = {
  tag: string | null;
  background: string | null;
  text: string | null;
  border: string | null;
};

export type MarketplaceTag = {
  id: number;
  name: string;
  code: string;
  description: string | null;
  icon: string | null;
  /** small_badge | ribbon | corner_label | banner | text_label | promo_card */
  style: string;
  priority: number;
  colours: MarketplaceTagColours;
};

export type ChargeBlock = {
  label: string | null;
  /**
   * free | fixed | percentage | variable | customer_paid | partner_paid |
   * provider_paid | quote_based | contact_for_price | hidden
   */
  display_type: string;
  amount: string | null;
  rate?: string | null;
  maximum_amount?: string | null;
  /** Server-rendered display text. Render it verbatim. */
  text: string | null;
  is_free: boolean;
  tax: {
    amount: string;
    percentage: string;
    platform_fee: string;
    provider_fee: string;
  } | null;
};

export type CommissionExample = {
  eligible_amount: string;
  rate: string;
  potential_amount: string;
  basis_text: string;
};

export type CommissionBlock = {
  label: string | null;
  /**
   * hidden | not_configured | percentage | percentage_hidden | fixed |
   * conditional
   */
  display_type: string;
  /** Server-rendered display text. Render it verbatim. */
  text: string | null;
  amount: string | null;
  rate: string | null;
  cap_amount?: string | null;
  basis: string | null;
  note: string | null;
  verification_note: string | null;
  requires_verification: boolean;
  is_guaranteed: boolean;
  example?: CommissionExample | null;
};

export type MarketplaceCard = {
  id: number;
  service_id: number;
  product_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  icon: string | null;
  service_type: string | null;
  /** The server-rendered label for the service type. */
  service_type_label?: string | null;
  is_referral: boolean;
  category: { id: number; name: string; slug: string } | null;
  provider: { id: number; name: string } | null;
  tags: MarketplaceTag[];
  charges: { customer: ChargeBlock; partner: ChargeBlock };
  commission: CommissionBlock;
  cta: { label: string; action: "apply" | "referral" };
  is_free: boolean;
  /** Present on the detail endpoint only. */
  instructions?: string | null;
  eligibility?: string | null;
  terms_conditions?: string | null;
  default_duration_days?: number | null;
  is_loan_service?: boolean;
  document_rules?: {
    doc_type: string;
    label: string;
    is_mandatory: boolean;
    max_size_kb: number;
  }[];
};

export type MarketplaceSection = {
  id: number;
  title: string;
  slug: string;
  section_key: string;
  description: string | null;
  display_style: string;
  display_order: number;
  services: MarketplaceCard[];
};

export type MarketplaceBanner = {
  id: number;
  title: string;
  subtitle: string | null;
  image_path: string | null;
  link_url: string | null;
  link_type: string;
  background_colour: string | null;
  text_colour: string | null;
};

export type MarketplaceHome = {
  sections: MarketplaceSection[];
  banners: MarketplaceBanner[];
};

export type MarketplaceCategory = {
  id: number;
  name: string;
  slug: string;
  code: string | null;
  icon: string | null;
  image_path: string | null;
  description: string | null;
  services_count: number;
};

export type MarketplaceServiceDetail = {
  service: MarketplaceCard;
  products: MarketplaceCard[];
  application_metadata?: {
    service_name: string;
    service_type: string | null;
    category_name: string | null;
    provider_name: string | null;
  };
  referral: ReferralSettingSummary[];
};

export type ReferralSettingSummary = {
  id: number;
  provider_name: string;
  provider_website: string | null;
  link_type: string;
  referral_code: string | null;
  coupon_code: string | null;
  instructions: string | null;
  provider_terms: string | null;
  expiry_date: string | null;
  supports_conversion_api: boolean;
};

export type ReferralService = {
  setting_id: number;
  service_id: number;
  service_name: string;
  category: string | null;
  provider_name: string;
  provider_website: string | null;
  link_type: string;
  referral_code: string | null;
  coupon_code: string | null;
  instructions: string | null;
  provider_terms: string | null;
  expiry_date: string | null;
  supports_conversion_api: boolean;
  partner_code: string | null;
  has_link: boolean;
  commission: {
    type: string;
    amount: string;
    rate: string;
    cap_amount: string | null;
    requires_approval: boolean;
  } | null;
};

export type ReferralLink = {
  id: number;
  service_id: number;
  service_name: string | null;
  provider_name: string | null;
  url: string;
  /** The click-tracked URL the partner shares with a customer. */
  tracking_url?: string | null;
  referral_code?: string | null;
  link_type: string;
  status: string;
  clicks_count: number;
  created_at: string | null;
};

export type ReferralLinkPayload = {
  link: ReferralLink;
  referral_code: string | null;
  coupon_code: string | null;
  provider_name: string;
  provider_website: string | null;
  instructions: string | null;
};

export type ReferralConversion = {
  id: number;
  service: string | null;
  external_reference: string | null;
  customer_name: string | null;
  customer_mobile: string | null;
  eligible_amount: string;
  commission_amount: string;
  status: string;
  source: string;
  verified_at: string | null;
  created_at: string | null;
};

export type ReferralTracking = {
  summary: {
    links: number;
    clicks: number;
    conversions: number;
    pending_conversions: number;
    earnings: string;
  };
  conversions: ReferralConversion[];
};

/**
 * The available search facets for the catalogue. Every option is derived
 * from published catalogue rows by the server.
 */
export type MarketplaceFacets = {
  service_types: { value: string; label: string }[];
  providers: {
    id: number;
    name: string;
    slug: string | null;
    services_count: number;
  }[];
  tags: { id: number; name: string; code: string; icon: string | null }[];
  price_range: { min: string; max: string };
  search_scopes: { value: string; label: string }[];
};

export const MARKETPLACE_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "highest_commission", label: "Highest commission" },
  { value: "lowest_charge", label: "Lowest customer charge" },
  { value: "highest_charge", label: "Highest customer charge" },
  { value: "popular", label: "Most popular" },
  { value: "alphabetical", label: "Alphabetical (A–Z)" },
] as const;
