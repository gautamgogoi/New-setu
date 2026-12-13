/**
 * Types for the Master Distributor panel.
 *
 * Every shape mirrors a real Laravel response. Money is always a decimal
 * string, so no floating point rounding can reach the screen.
 */

export type MdMasterProfile = {
  id: number;
  code?: string | null;
  name?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  pincode?: string | null;
  address?: string | null;
  business_type?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  kyc_status?: string | null;
  bank_status?: string | null;
  status?: string | null;
  registered_on?: string | null;
};

export type MdDashboardCard = {
  key: string;
  label: string;
  value: string | number;
  unit?: string | null;
};

export type MdChartPoint = { label: string; value: number | string };

export type MdRecentActivity = {
  type: string;
  title: string;
  at?: string | null;
};

export type MdDashboardPayload = {
  master_distributor: MdMasterProfile;
  cards: MdDashboardCard[];
  charts: {
    applications: MdChartPoint[];
    transactions: MdChartPoint[];
    commission: MdChartPoint[];
    distributors: MdChartPoint[];
    partners: MdChartPoint[];
    categories: MdChartPoint[];
  };
  recent_activity: MdRecentActivity[];
};

export type MdDistributor = {
  id: number;
  distributor_code?: string | null;
  name?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  registration_date?: string | null;
  retail_partners: number;
  applications: number;
  transactions: string;
  commission_earnings: string;
  status?: string | null;
};

export type MdDirectPartner = {
  id: number;
  partner_code?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
  mobile?: string | null;
  state?: string | null;
  district?: string | null;
  registration_date?: string | null;
  applications: number;
  transactions: string;
  earnings: string;
  status?: string | null;
};

export type MdHierarchyNode = {
  id: number;
  type: "distributor" | "retail_partner";
  code?: string | null;
  name?: string | null;
  status?: string | null;
  children: MdHierarchyNode[];
};

export type MdHierarchyPayload = {
  master_distributor: MdMasterProfile;
  tree: MdHierarchyNode[];
  direct_partners: MdHierarchyNode[];
  counts: {
    distributors: number;
    distributor_partners: number;
    direct_partners: number;
  };
};

export type MdApplication = {
  id: number;
  application_code?: string | null;
  customer_name?: string | null;
  service?: string | null;
  service_category?: string | null;
  partner?: string | null;
  partner_type?: string | null;
  distributor?: string | null;
  application_date?: string | null;
  customer_charge: string;
  service_charge: string;
  commission_status?: string | null;
  status?: string | null;
};

export type MdTransaction = {
  transaction_id: string;
  application_id?: string | null;
  service?: string | null;
  customer?: string | null;
  retail_partner?: string | null;
  distributor?: string | null;
  transaction_amount: string;
  customer_charge: string;
  eligible_payout: string;
  distributor_allocation: string;
  retailer_allocation: string;
  master_distributor_margin: string;
  payment_status?: string | null;
  commission_status?: string | null;
  date?: string | null;
};

export type MdWalletPayload = {
  main_wallet: {
    balance: string;
    total_recharged: string;
    total_deducted: string;
    status?: string | null;
  } | null;
  commission_wallet: {
    balance: string;
    total_credited: string;
    total_paid: string;
    status?: string | null;
  } | null;
  commission_summary: {
    pending: string;
    approved: string;
    credited: string;
    reversed: string;
    rejected: string;
  };
};

export type MdWalletTransaction = {
  id: number;
  transaction_no?: string | null;
  direction?: string | null;
  type?: string | null;
  amount: string;
  balance_after: string;
  description?: string | null;
  status?: string | null;
  date?: string | null;
};

export type MdCommissionTransaction = {
  id: number;
  commission_no?: string | null;
  application_code?: string | null;
  base_amount: string;
  rate: string;
  amount: string;
  basis?: string | null;
  status?: string | null;
  date?: string | null;
};

export type MdPayout = {
  id: number;
  payout_no?: string | null;
  amount: string;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  status?: string | null;
  payment_reference?: string | null;
  remarks?: string | null;
  requested_at?: string | null;
  paid_at?: string | null;
};

export type MdPayoutLimit = {
  service_id: number;
  service_name?: string | null;
  minimum_customer_charge: string;
  maximum_master_distributor_payout: string;
  service_cost: string;
  commission_calculation_type: string;
  commission_base: string;
  maximum_downstream_allocation: string;
  commission_trigger: string;
  tax_treatment: string;
  effective_from?: string | null;
};

export type MdServicePricing = {
  service_id: number;
  service_name?: string | null;
  service_slug?: string | null;
  service_type?: string | null;
  category?: string | null;
  minimum_customer_charge: string;
  maximum_master_distributor_payout: string;
  service_cost: string;
  commission_calculation_type: string;
  commission_base: string;
  maximum_downstream_allocation: string;
  commission_trigger: string;
  tax_treatment: string;
  limits_configured: boolean;
  customer_charge: string;
  configured: boolean;
  effective_from?: string | null;
  status?: string | null;
};

export type MdMargin = {
  id: number;
  kind: "distributor" | "retailer";
  service_id: number;
  service_name?: string | null;
  minimum_customer_charge: string;
  maximum_master_distributor_payout: string;
  customer_charge: string;
  first_allocation: string;
  second_allocation: string;
  total_allocated: string;
  remaining_margin: string;
  effective_from?: string | null;
  status?: string | null;
  distributor_id?: number;
  distributor_margin?: string;
  retailer_allocation?: string;
  partner_id?: number;
  retailer_margin?: string;
};

export type MdPricingPreview = {
  service_id: number;
  service_name?: string | null;
  minimum_customer_charge: string;
  maximum_master_distributor_payout: string;
  customer_charge: string;
  first_allocation: string;
  second_allocation: string;
  total_allocated: string;
  remaining_margin: string;
  is_valid: boolean;
  errors: Record<string, string>;
};

export type MdPricingHistory = {
  id: number;
  configuration_type: string;
  distributor_id?: number | null;
  partner_id?: number | null;
  service_id?: number | null;
  customer_charge: string;
  allocation: string;
  remaining_margin: string;
  payload?: Record<string, unknown> | null;
  changed_by?: number | null;
  changed_at?: string | null;
};

export type MdOnboardingApplication = {
  id: number;
  reference_no: string;
  applicant_type: string;
  name?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  pincode?: string | null;
  business_type?: string | null;
  pan_number?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  kyc_status?: string | null;
  status?: string | null;
  approval_status?: string | null;
  rejection_reason?: string | null;
  documents_count: number;
  submitted_at?: string | null;
  approved_at?: string | null;
};

export type MdOnboardingDocument = {
  id: number;
  doc_type: string;
  original_name?: string | null;
  status?: string | null;
  remarks?: string | null;
  verified_at?: string | null;
  uploaded_at?: string | null;
};

export type MdKycStatusPayload = {
  summary: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    kyc_pending: number;
    kyc_verified: number;
  };
  applications: MdOnboardingApplication[];
};

export type MdAnnouncement = {
  id: number;
  title: string;
  body: string;
  channel?: string | null;
  audience?: string | null;
  recipients_count: number;
  published_at?: string | null;
  created_at?: string | null;
};

export type MdAnnouncementInboxItem = {
  id: number;
  announcement_id: number;
  title?: string | null;
  body?: string | null;
  channel?: string | null;
  published_at?: string | null;
  read_at?: string | null;
};

export type MdLoginHistoryRow = {
  id: number;
  identifier?: string | null;
  ip_address?: string | null;
  device?: string | null;
  user_agent?: string | null;
  status?: string | null;
  remarks?: string | null;
  logged_in_at?: string | null;
};

export type MdCommissionSummary = {
  summary: {
    total: string;
    pending: string;
    approved: string;
    credited: string;
    reversed: string;
    rejected: string;
    count: number;
  };
  wallet_balance: string;
  monthly: { label: string; value: string; count: number }[];
  by_service: { label: string; value: string; count: number }[];
  recent: {
    id: number;
    commission_no?: string | null;
    application_code?: string | null;
    service?: string | null;
    base_amount: string;
    rate: string;
    amount: string;
    basis?: string | null;
    status?: string | null;
    date?: string | null;
  }[];
};

export type MdReportsPayload = {
  summary: {
    applications: number;
    completed: number;
    pending: number;
    revenue: string;
    customer_charge: string;
    commission: string;
    credited_commission: string;
    distributors: number;
    retail_partners: number;
  };
  monthly: { label: string; applications: number; revenue: string }[];
  distributors: {
    id: number;
    name?: string | null;
    applications: number;
    completed: number;
    revenue: string;
    status?: string | null;
  }[];
  partners: {
    id: number;
    name?: string | null;
    type?: string | null;
    applications: number;
    completed: number;
    revenue: string;
    status?: string | null;
  }[];
  categories: { label: string; applications: number; revenue: string }[];
};

export type MdSupportMessage = {
  id: number;
  body: string;
  created_by?: number | null;
  created_at?: string | null;
};

export type MdSupportTicket = {
  id: number;
  ticket_no?: string | null;
  subject: string;
  description?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  requester_type?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  messages?: MdSupportMessage[];
};

export type MdNotification = {
  id: number;
  template_key?: string | null;
  channel?: string | null;
  subject?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};
