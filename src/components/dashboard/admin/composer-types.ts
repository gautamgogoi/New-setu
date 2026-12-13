export type ComposerCategory = {
  id: number;
  name: string;
  slug: string;
  code: string | null;
  parent_id: number | null;
  description: string | null;
  icon: string | null;
  image_path: string | null;
  sort_order: number;
  is_active: boolean;
  is_published: boolean;
  is_visible: boolean;
  is_archived: boolean;
  seo_title: string | null;
  seo_description: string | null;
  services_count: number;
  children_count: number;
};

export type ComposerTag = {
  id: number;
  name: string;
  code: string;
  description: string | null;
  icon: string | null;
  tag_colour: string | null;
  background_colour: string | null;
  text_colour: string | null;
  display_style: string;
  display_priority: number;
  is_active: boolean;
  show_on_cards: boolean;
};

export type ComposerProvider = {
  id: number;
  name: string;
  website: string | null;
  is_active: boolean;
};

export type ComposerForm = {
  id: number;
  title: string;
  status: string;
  service_id: number | null;
  product_id: number | null;
  version: number;
};

export type ComposerServiceType = {
  id: number;
  code: string;
  label: string;
  description: string | null;
  icon: string | null;
  supports_application_form: boolean;
  supports_document_requirements: boolean;
  supports_referral: boolean;
  supports_lead_form: boolean;
  supports_pricing: boolean;
  supports_commission: boolean;
};

export type ComposerOptions = {
  categories: ComposerCategory[];
  tags: ComposerTag[];
  providers: ComposerProvider[];
  forms: ComposerForm[];
  service_types: ComposerServiceType[];
  pricing_models: string[];
  commission_types: string[];
  commission_triggers: string[];
  eligible_bases: string[];
  visibility_contexts: string[];
};

export type ComposerPricing = {
  id?: number;
  product_id?: number | null;
  pricing_type: string;
  partner_pricing_type: string;
  customer_amount: string;
  partner_amount: string;
  promotional_price: string | null;
  platform_fee: string;
  tax_percentage: string;
  tax_amount: string;
  provider_fee: string;
  other_charge_amount: string;
  charge_description: string | null;
  minimum_amount: string | null;
  maximum_amount: string | null;
  quote_required: boolean;
  contact_for_price: boolean;
  charged_to: string;
  display_label: string | null;
  effective_from: string | null;
  effective_to: string | null;
  is_active: boolean;
};

export type ComposerCommission = {
  id?: number;
  product_id?: number | null;
  name: string;
  commission_type: string;
  basis: string;
  amount: string;
  rate: string;
  cap_amount: string | null;
  calculation_basis: string | null;
  eligible_amount_basis: string;
  minimum_eligible_amount: string;
  maximum_eligible_amount: string | null;
  commission_trigger: string | null;
  commission_description: string | null;
  requires_approval: boolean;
  effective_from: string | null;
  effective_to: string | null;
  is_active: boolean;
};

export type ComposerReferral = {
  id?: number;
  service_provider_id: number | null;
  provider_name: string;
  provider_website: string | null;
  common_url: string | null;
  partner_url_template: string | null;
  referral_code: string | null;
  coupon_code: string | null;
  affiliate_id: string | null;
  campaign_id: string | null;
  tracking_id: string | null;
  link_type: string;
  instructions: string | null;
  provider_terms: string | null;
  expiry_date: string | null;
  supports_conversion_api: boolean;
  is_active: boolean;
};

export type ComposerDocumentRule = {
  doc_type: string;
  label: string;
  is_mandatory: boolean;
  allowed_mime_types: string | null;
  max_size_kb: number;
};

export type ComposerService = {
  id: number;
  name: string;
  slug: string;
  service_code: string | null;
  service_category_id: number;
  service_type: string;
  service_provider_id: number | null;
  short_description: string | null;
  description: string | null;
  eligibility: string | null;
  instructions: string | null;
  partner_instructions: string | null;
  customer_instructions: string | null;
  processing_info: string | null;
  important_notes: string | null;
  terms_conditions: string | null;
  refund_policy: string | null;
  disclaimer: string | null;
  service_icon: string | null;
  service_image: string | null;
  cta_label: string | null;
  default_duration_days: number | null;
  sort_order: number;
  is_loan_service: boolean;
  is_visible: boolean;
  is_active: boolean;
  is_published: boolean;
  published_at: string | null;
  publish_on: string | null;
  expire_on: string | null;
  customer_charge_label: string;
  partner_charge_label: string;
  partner_commission_label: string;
  commission_display_note: string | null;
  commission_requires_verification: boolean;
  show_customer_charge: boolean;
  show_partner_charge: boolean;
  show_partner_commission: boolean;
  show_commission_percentage: boolean;
  show_commission_basis: boolean;
  show_provider_name: boolean;
  show_referral_code: boolean;
  show_promotional_price: boolean;
  show_service_type: boolean;
  show_tags: boolean;
  pricing: ComposerPricing | null;
  commission: ComposerCommission | null;
  referral: ComposerReferral | null;
  visibility: {
    contexts: string[];
    is_visible: Record<string, boolean>;
    display_order: Record<string, number>;
    publish_on: string | null;
    expire_on: string | null;
  };
  tag_ids: number[];
  document_rules: ComposerDocumentRule[];
  application_form_id: number | null;
  products: { id: number; name: string; is_published: boolean }[];
};

/**
 * The card preview returned by the server. Every figure in it is produced
 * by the same code that renders the Partner marketplace card, so the admin
 * preview and the partner card can never drift apart.
 */
export type ComposerPreview = {
  name: string;
  description: string | null;
  category: string | null;
  service_type: string | null;
  service_type_label: string | null;
  image: string | null;
  icon: string | null;
  tags: {
    id: number;
    name: string;
    code: string;
    tag_colour: string | null;
    background_colour: string | null;
    text_colour: string | null;
    display_style: string;
  }[];
  charges: {
    customer: {
      label: string;
      display_type: string;
      amount: string | null;
      text: string | null;
      is_free: boolean;
      tax: {
        amount: string;
        percentage: string;
        platform_fee: string;
        provider_fee: string;
      } | null;
    };
    partner: {
      label: string;
      display_type: string;
      amount: string | null;
      text: string | null;
      is_free: boolean;
      tax: {
        amount: string;
        percentage: string;
        platform_fee: string;
        provider_fee: string;
      } | null;
    };
  };
  commission: {
    label: string;
    display_type: string;
    text: string | null;
    amount: string | null;
    rate: string | null;
    cap_amount: string | null;
    basis: string | null;
    note: string | null;
    verification_note: string | null;
    requires_verification: boolean;
    is_guaranteed: boolean;
    example: {
      eligible_amount: string;
      rate: string;
      potential_amount: string;
      basis_text: string;
    } | null;
  };
  cta: { label: string; href: string; is_free: boolean };
  eligible_amount: { basis: string; amount: string };
};
