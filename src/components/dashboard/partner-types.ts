/**
 * Types for the Retail Partner portal.
 *
 * Every shape here mirrors a real Laravel response. Money is always a
 * decimal string so no floating point rounding can reach the screen.
 */

export type PartnerProfilePayload = {
  partner: {
    id: number;
    partner_code?: string | null;
    centre_code?: string | null;
    business_name?: string | null;
    owner_name?: string | null;
    mobile?: string | null;
    alternate_mobile?: string | null;
    email?: string | null;
    centre_type?: string | null;
    state?: string | null;
    district?: string | null;
    pincode?: string | null;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    pan_number?: string | null;
    aadhaar_last4?: string | null;
    status?: string | null;
    kyc_status?: string | null;
    bank_status?: string | null;
    approved_at?: string | null;
    created_at?: string | null;
  };
  centre: {
    id: number;
    name?: string | null;
    type?: string | null;
    state?: string | null;
    district?: string | null;
    address?: string | null;
    pincode?: string | null;
    seats?: number | null;
    is_primary?: boolean;
  } | null;
  bank: {
    bank_name?: string | null;
    bank_account_number?: string | null;
    bank_account_name?: string | null;
    bank_ifsc?: string | null;
    status?: string | null;
  };
};

export type PartnerCentrePayload = {
  centre: Record<string, unknown> | null;
  centres: Record<string, unknown>[];
};

export type PartnerDocument = {
  id: number;
  doc_type?: string | null;
  original_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  status?: string | null;
  remarks?: string | null;
  verified_at?: string | null;
  download_url?: string | null;
  created_at?: string | null;
};

export type PartnerAgreement = {
  id: number;
  version?: string | null;
  title?: string | null;
  summary?: string | null;
  content?: string | null;
  effective_from?: string | null;
  is_active?: boolean;
  accepted?: boolean;
  accepted_at?: string | null;
};

export type PartnerAgreementsPayload = {
  agreements: PartnerAgreement[];
  accepted_version?: string | null;
};

export type PartnerFieldAgent = {
  id: number;
  agent_code?: string | null;
  name?: string | null;
  mobile?: string | null;
  email?: string | null;
  assigned_area?: string | null;
  state?: string | null;
  district?: string | null;
  status?: string | null;
  kyc_status?: string | null;
  joining_date?: string | null;
};

export type PartnerRelationshipManager = {
  id: number;
  rm_code?: string | null;
  name?: string | null;
  mobile?: string | null;
  email?: string | null;
  designation?: string | null;
  department?: string | null;
  states?: string[] | string | null;
  districts?: string[] | string | null;
  workload_limit?: number | null;
  status?: string | null;
};

export type PartnerAccount = {
  id: number;
  uid?: string | null;
  name?: string | null;
  email?: string | null;
  mobile?: string | null;
  status?: string | null;
  role?: string | null;
  last_login_at?: string | null;
  partner?: {
    id: number;
    partner_code?: string | null;
    business_name?: string | null;
    status?: string | null;
  } | null;
};

export type PartnerDraft = {
  id: number;
  title?: string | null;
  status?: string | null;
  service_id?: number | null;
  product_id?: number | null;
  form_id?: number | null;
  service_name?: string | null;
  product_name?: string | null;
  last_saved_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  payload?: Record<string, unknown> | null;
};

/** A partner's own UPI collection order (the QR they hand to a customer). */
export type PartnerUpiOrder = {
  id?: number;
  order_no?: string;
  reference_no?: string;
  status?: string;
  purpose?: string;
  amount?: string;
  currency?: string;
  customer_name?: string | null;
  customer_mobile?: string | null;
  description?: string | null;
  merchant_name?: string;
  upi_vpa?: string;
  upi_uri?: string | null;
  qr_svg?: string | null;
  expires_at?: string | null;
  instructions?: string | null;
  allow_utr_submission?: boolean;
  access_token?: string;
  checkout_path?: string;
};

/** A single line of a wallet statement. */
export type WalletStatementRow = {
  id?: number | string;
  transaction_no?: string | null;
  date?: string | null;
  direction?: string | null;
  type?: string | null;
  description?: string | null;
  amount?: string | number | null;
  balance_after?: string | number | null;
  status?: string | null;
  created_at?: string | null;
};

export type WalletStatementPayload = {
  wallet?: { type?: string; balance?: string | number };
  period?: { from?: string | null; to?: string | null };
  opening_balance?: string;
  closing_balance?: string;
  rows?: WalletStatementRow[];
};

/** A wallet ledger row as returned by `/wallet/transactions`. */
export type WalletLedgerRow = {
  id: number;
  transaction_no?: string | null;
  direction?: string | null;
  type?: string | null;
  description?: string | null;
  amount?: string | number;
  balance_after?: string | number | null;
  created_at?: string | null;
};

/** A commission ledger entry. */
export type CommissionLedgerRow = {
  id: number;
  commission_no?: string | null;
  application_id?: number | null;
  application_code?: string | null;
  beneficiary_type?: string | null;
  beneficiary_id?: number | null;
  base_amount?: string | number | null;
  rate?: string | number | null;
  amount?: string | number | null;
  basis?: string | null;
  status?: string | null;
  created_at?: string | null;
  credited_at?: string | null;
};

/** A commission payout request. */
export type CommissionPayoutRow = {
  id: number;
  payout_no?: string | null;
  beneficiary_type?: string | null;
  beneficiary_id?: number | null;
  amount?: string | number;
  status?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  payment_reference?: string | null;
  remarks?: string | null;
  created_at?: string | null;
  paid_at?: string | null;
};

/** Commission lifecycle totals. */
export type CommissionTotals = {
  generated: string;
  pending: string;
  approved: string;
  credited: string;
  paid_out: string;
  reversed: string;
};

/** A partner's own customer record. */
export type PartnerCustomer = {
  id: number;
  customer_code?: string | null;
  name?: string | null;
  mobile?: string | null;
  alternate_mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  status?: string | null;
  pan_number?: string | null;
  aadhaar_last4?: string | null;
  partner_id?: number | null;
  created_at?: string | null;
  [key: string]: unknown;
};

/** A support ticket raised by the partner. */
export type PartnerTicket = {
  id: number;
  ticket_no?: string | null;
  subject?: string | null;
  description?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  requester_type?: string | null;
  /** The list API returns the raw user id. */
  assigned_to?: number | { id: number; name?: string } | null;
  created_by?: number | { id: number; name?: string } | null;
  last_message?: string | null;
  closed_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

/** A message inside a support ticket. */
export type PartnerTicketMessage = {
  id: number;
  body?: string | null;
  message?: string | null;
  attachment_path?: string | null;
  created_by?: number | { id: number; name?: string } | null;
  sender?: { name?: string } | null;
  created_at?: string | null;
  [key: string]: unknown;
};

/** A notification addressed to the signed-in user. */
export type PartnerNotification = {
  id: number;
  subject?: string | null;
  body?: string | null;
  message?: string | null;
  channel?: string | null;
  template_key?: string | null;
  status?: string | null;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

/* ------------------------------------------------------------------ *
 * Applications
 * ------------------------------------------------------------------ */

/**
 * One action the partner may take on an application.
 *
 * The backend decides this list from the admin managed action matrix, the
 * service type capabilities and the state of the record. The frontend only
 * renders what it is given.
 */
export type PartnerApplicationAction = {
  key: string;
  label: string;
  placement: "primary" | "secondary" | "menu";
  requires_confirmation: boolean;
};

/** The financial block of an application. */
export type PartnerApplicationFinancial = {
  service_charge: string | null;
  customer_price: string | null;
  show_customer_price: boolean;
  commission: {
    label: string;
    text: string | null;
    amount: string | null;
    rate: string | null;
    basis: string | null;
    note: string | null;
    verification_note: string | null;
    is_guaranteed: false;
    earned_amount: string | null;
  } | null;
};

/** A row of the My Applications list. */
export type PartnerApplication = {
  id: number;
  application_code: string;
  status: string;
  status_label: string;
  action_required: boolean;
  service: {
    id: number;
    name: string;
    service_type: string;
    category: string | null;
  } | null;
  product: { id: number; name: string } | null;
  customer: { id: number; name: string; mobile: string } | null;
  financial: PartnerApplicationFinancial;
  assigned_rm: { id: number; name: string } | null;
  documents: number;
  created_at: string | null;
  updated_at: string | null;
  actions: PartnerApplicationAction[];
};

/** The full detail view of one application. */
export type PartnerApplicationDetail = PartnerApplication & {
  action_required_note: string | null;
  service: (PartnerApplication["service"] & {
    description?: string | null;
  }) | null;
  customer: (PartnerApplication["customer"] & {
    email?: string | null;
    customer_code?: string | null;
    state?: string | null;
    district?: string | null;
    address?: string | null;
    pan_number?: string | null;
  }) | null;
  created_by: string | null;
  communication_notes: string | null;
  submitted_at: string | null;
  completed_at: string | null;
  responses: {
    id: number;
    field_name: string;
    label: string;
    value: string | null;
  }[];
  documents: {
    id: number;
    doc_type: string;
    label: string | null;
    status: string;
    original_name: string | null;
    mime_type: string | null;
    size_bytes: number | null;
    created_at: string | null;
    download_url: string;
  }[];
  timeline: {
    id: number;
    from_status: string | null;
    status: string;
    status_label: string;
    reason: string | null;
    changed_by: number | null;
    created_at: string | null;
  }[];
  remarks: {
    id: number;
    body: string;
    created_by: number | null;
    created_at: string | null;
  }[];
};

/** The tracking history of an application. */
export type PartnerApplicationTracking = {
  application_code: string;
  status: string;
  status_label: string;
  service: string | null;
  product: string | null;
  customer_name: string | null;
  submitted_at: string | null;
  last_updated_at: string | null;
  document_status: { doc_type: string; label: string | null; status: string }[];
  pending_requirements: string[];
  timeline: {
    status: string;
    status_label: string;
    reason: string | null;
    at: string | null;
  }[];
};

/** The summary card counts. */
export type PartnerApplicationCounts = {
  total: number;
  new: number;
  under_review: number;
  action_required: number;
  approved: number;
  completed: number;
  rejected: number;
};

/** The draft reminder shown under the list. */
export type PartnerApplicationDraftSummary = {
  count: number;
  most_recent: {
    id: number;
    title: string | null;
    service_id: number | null;
    product_id: number | null;
    last_saved_at: string | null;
  } | null;
  list_url: string;
};

/** The filter options offered by the list page. */
export type PartnerApplicationFilters = {
  statuses: { code: string; label: string }[];
  categories: { id: number; name: string }[];
  services: {
    id: number;
    name: string;
    category_id: number | null;
    service_type: string;
  }[];
  sort_options: { value: string; label: string }[];
  application_count: number;
};

/** The list response. */
export type PartnerApplicationList = {
  data: PartnerApplication[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
  counts: PartnerApplicationCounts;
  drafts: PartnerApplicationDraftSummary;
};
