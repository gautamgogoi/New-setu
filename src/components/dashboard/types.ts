export type Meta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type Paginated<T> = {
  data: T[];
  meta: Meta;
};

export type TrendValue = {
  value?: number | string;
  direction?: string;
  label?: string;
} | number | string | null;

export type DashCard = {
  key: string;
  label: string;
  value: number | string;
  unit?: string | null;
  trend?: TrendValue;
  icon?: string | null;
};

export type ChartPoint = {
  label?: string;
  name?: string;
  date?: string;
  period?: string;
  applications?: number;
  revenue?: number;
  partners?: number;
  count?: number;
  value?: number;
  amount?: number;
  status?: string;
  [key: string]: unknown;
};

export type ActivityItem = {
  id?: number | string;
  title?: string;
  description?: string;
  type?: string;
  actor?: string;
  created_at?: string;
  [key: string]: unknown;
};

export type PendingApprovals = {
  partners?: number | unknown[] | null;
  applications?: number | unknown[] | null;
  commission?: number | unknown[] | null;
  payouts?: number | unknown[] | null;
  tickets?: number | unknown[] | null;
  [key: string]: number | unknown[] | null | undefined;
};

export type DashboardPayload = {
  cards: DashCard[];
  charts: {
    applications: ChartPoint[];
    revenue: ChartPoint[];
    partners: ChartPoint[];
    status_distribution: ChartPoint[];
  };
  recent_activity: ActivityItem[];
  pending_approvals: PendingApprovals;
};

export type ChartsPayload = {
  applications?: ChartPoint[];
  revenue?: ChartPoint[];
  partners?: ChartPoint[];
  status_distribution?: ChartPoint[];
  [key: string]: ChartPoint[] | undefined;
};

export type RangeKey = "daily" | "weekly" | "monthly" | "yearly";

export type Partner = {
  id: number;
  partner_code?: string;
  business_name?: string;
  owner_name?: string;
  email?: string | null;
  mobile?: string | null;
  centre_type?: string | null;
  state?: string | null;
  district?: string | null;
  status?: string;
  assigned_rm_id?: number | null;
  assigned_rm?: { id: number; name: string } | null;
  kyc_documents?: KycDoc[];
  wallet?: WalletSummary | null;
  created_at?: string;
  [key: string]: unknown;
};

export type KycDoc = {
  id?: number | string;
  document_type?: string;
  file_name?: string;
  status?: string;
  url?: string | null;
  [key: string]: unknown;
};

export type WalletSummary = {
  balance?: number;
  available?: number;
  pending?: number;
  total_recharged?: number;
  total_deducted?: number;
  total_credited_commission?: number;
  total_paid?: number;
  [key: string]: unknown;
};

export type Employee = {
  id: number;
  name?: string;
  email?: string;
  mobile?: string | null;
  department?: string | null;
  designation?: string | null;
  state?: string | null;
  district?: string | null;
  reporting_manager_id?: number | null;
  joining_date?: string | null;
  salary?: number | null;
  status?: string;
  permissions?: string[];
  [key: string]: unknown;
};

export type RelationshipManager = {
  id: number;
  name?: string;
  email?: string;
  mobile?: string | null;
  service_category_ids?: number[];
  states?: string[];
  districts?: string[];
  workload_limit?: number | null;
  workload_count?: number | null;
  status?: string;
  [key: string]: unknown;
};

export type ServiceCategory = {
  id: number;
  name?: string;
  slug?: string;
  description?: string | null;
  status?: string;
  [key: string]: unknown;
};

export type Service = {
  id: number;
  name?: string;
  slug?: string;
  category_id?: number | null;
  category?: { id: number; name: string } | null;
  description?: string | null;
  status?: string;
  form_id?: number | null;
  products?: ServiceProduct[];
  pricing?: PricingRow[];
  document_rules?: DocumentRule[];
  [key: string]: unknown;
};

export type ServiceProduct = {
  id: number;
  name?: string;
  service_id?: number;
  price?: number | null;
  status?: string;
  description?: string | null;
  [key: string]: unknown;
};

export type PricingRow = {
  id?: number;
  centre_type?: string | null;
  amount?: number | null;
  [key: string]: unknown;
};

export type DocumentRule = {
  id?: number;
  document_type?: string;
  label?: string;
  required?: boolean;
  [key: string]: unknown;
};

export type FormFieldType =
  | "short_text"
  | "long_text"
  | "number"
  | "mobile"
  | "email"
  | "date"
  | "dropdown"
  | "multi_select"
  | "radio"
  | "checkbox"
  | "file_upload"
  | "pan"
  | "address"
  | "pincode"
  | "bank_details"
  | "declaration"
  | "signature";

export type FormField = {
  id?: number | string;
  type: FormFieldType;
  label: string;
  key?: string;
  placeholder?: string;
  required?: boolean;
  is_document?: boolean;
  options?: string[];
  section_id?: number | string;
  [key: string]: unknown;
};

export type FormSection = {
  id?: number | string;
  title: string;
  description?: string;
  fields: FormField[];
  [key: string]: unknown;
};

export type FormDefinition = {
  id: number;
  title?: string;
  name?: string;
  service_id?: number | null;
  service?: { id: number; name: string } | null;
  status?: string;
  version?: number | null;
  current_version?: number | null;
  current_version_status?: string | null;
  sections?: FormSection[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
};

/**
 * GET /forms/{id} resolves to { data: { form, versions, sections } }.
 */
export type FormDetail = {
  data: {
    form: FormDefinition;
    versions: { id: number; version: number; status: string }[];
    current_version?: { id: number; version: number; status: string } | null;
    draft_version?: { id: number; version: number; status: string } | null;
    sections: FormSection[];
  };
};

/**
 * POST /forms/ai-generate resolves to { data: { draft_id, provider, sections, proposal } }.
 */
export type AiGenerateResult = {
  data: {
    draft_id: number;
    form: FormDefinition;
    status: string;
    published: boolean;
    provider: string;
    fallback?: boolean;
    sections: FormSection[];
    proposal: {
      title?: string;
      description?: string | null;
      instructions?: string | null;
      sections: FormSection[];
    };
  };
};

export type ApplicationStatus =
  | "NEW"
  | "UNDER_REVIEW"
  | "DOCUMENT_REQUIRED"
  | "DOCUMENT_VERIFICATION"
  | "IN_PROCESS"
  | "APPROVED"
  | "DISBURSED"
  | "COMPLETED"
  | "REJECTED"
  | "ON_HOLD";

export type ApplicationResponse = {
  id?: number | string;
  field_name?: string;
  label?: string;
  value?: string | null;
  [key: string]: unknown;
};

export type ApplicationCommunication = {
  id: number | string;
  channel?: string;
  recipient_type?: "partner" | "customer" | string;
  recipient_name?: string | null;
  destination?: string | null;
  subject?: string | null;
  status?: "sent" | "logged" | "failed" | string;
  provider?: string | null;
  provider_message_id?: string | null;
  error?: string | null;
  sent_by?: string | null;
  sent_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type ApplicationDocument = {
  id: number | string;
  document_type?: string;
  doc_type?: string;
  label?: string | null;
  file_name?: string;
  status?: string;
  remarks?: string | null;
  url?: string | null;
  download_url?: string | null;
  [key: string]: unknown;
};

export type ApplicationRemark = {
  id?: number | string;
  remarks?: string;
  remark?: string;
  note?: string;
  created_at?: string;
  created_by?: { name?: string } | null;
  [key: string]: unknown;
};

export type StatusHistoryEntry = {
  id?: number | string;
  status?: string;
  remarks?: string | null;
  reason?: string | null;
  created_at?: string;
  changed_by?: string | null;
  [key: string]: unknown;
};

export type Disbursement = {
  id: number | string;
  actual_disbursed_amount?: number | null;
  disbursement_date?: string | null;
  bank_lender?: string | null;
  transaction_reference?: string | null;
  remarks?: string | null;
  verification_status?: string | null;
  [key: string]: unknown;
};

export type Application = {
  id: number;
  application_code?: string;
  status?: string;
  partner_id?: number | null;
  partner?: { id: number; business_name?: string; partner_code?: string } | null;
  customer?: { id?: number; name?: string; email?: string | null; mobile?: string | null } | null;
  customer_name?: string | null;
  service?: { id: number; name?: string } | null;
  service_id?: number | null;
  product?: { id: number; name?: string } | null;
  loan_amount?: number | null;
  service_charge?: number | null;
  commission_amount?: number | null;
  assigned_rm_id?: number | null;
  assigned_rm?: { id: number; name?: string } | null;
  created_by?: { id: number; name?: string } | null;
  communication_target?: "partner" | "customer" | null;
  communication_confirmed_at?: string | null;
  communication_notes?: string | null;
  remarks?: ApplicationRemark[];
  documents?: ApplicationDocument[];
  status_history?: StatusHistoryEntry[];
  disbursements?: Disbursement[];
  responses?: ApplicationResponse[];
  communications?: ApplicationCommunication[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
};

export type Customer = {
  id: number;
  name?: string;
  email?: string | null;
  mobile?: string | null;
  applications_count?: number;
  created_at?: string;
  [key: string]: unknown;
};

export type WalletTransaction = {
  id: number | string;
  type?: string;
  description?: string;
  amount?: number;
  balance_after?: number | null;
  status?: string;
  created_at?: string;
  [key: string]: unknown;
};

export type WalletPayload = {
  balance: string | number;
  total_recharged: string | number;
  total_deducted: string | number;
  total_credited_commission: string | number;
  total_paid: string | number;
  available: string | number;
  pending: string | number;
  transactions: Paginated<WalletTransaction>;
};

export type RechargeOrder = {
  payment_order_id?: string;
  amount?: number;
  currency?: string;
  gateway?: string;
  gateway_order_id?: string;
  key_id?: string;
  razorpay?: { key_id?: string; [key: string]: unknown } | null;
  [key: string]: unknown;
};

export type CommissionEntry = {
  id: number | string;
  partner_id?: number | null;
  partner?: { id: number; business_name?: string } | null;
  amount?: number;
  status?: string;
  type?: string;
  reference?: string | null;
  created_at?: string;
  [key: string]: unknown;
};

export type CommissionSummary = {
  generated: string | number;
  pending: string | number;
  approved: string | number;
  credited: string | number;
  paid_out: string | number;
  reversed: string | number;
};

export type Payout = {
  id: number | string;
  amount?: number;
  status?: string;
  partner?: { id: number; business_name?: string } | null;
  request_date?: string;
  processed_at?: string | null;
  remarks?: string | null;
  [key: string]: unknown;
};

export type BlogPost = {
  id: number;
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: string | null;
  category?: string | null;
  category_id?: number | null;
  seo_title?: string | null;
  meta_description?: string | null;
  focus_keyword?: string | null;
  featured_image?: string | null;
  status?: string;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
};

export type Ticket = {
  id: number;
  subject?: string;
  status?: string;
  priority?: string;
  category?: string | null;
  created_by?: { id: number; name?: string } | null;
  assigned_to?: { id: number; name?: string } | null;
  last_message?: string | null;
  created_at?: string;
  [key: string]: unknown;
};

export type TicketMessage = {
  id: number | string;
  message?: string;
  created_at?: string;
  sender?: { name?: string } | null;
  [key: string]: unknown;
};

export type NotificationItem = {
  id: number | string;
  title?: string;
  message?: string | null;
  subject?: string | null;
  body?: string | null;
  type?: string;
  read_at?: string | null;
  created_at?: string;
  [key: string]: unknown;
};

export type AuditLog = {
  id: number | string;
  user?: { name?: string } | null;
  action?: string;
  subject_type?: string | null;
  subject_id?: number | null;
  ip_address?: string | null;
  created_at?: string;
  [key: string]: unknown;
};

export type ReportColumn = { key: string; label: string };
export type ReportRow = Record<string, unknown>;

/** A partner's saved, not-yet-submitted application. */
export type ApplicationDraft = {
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
  payload?: {
    step?: number;
    values?: Record<string, unknown>;
    customer_name?: string;
    customer_mobile?: string;
    communication_target?: string;
    communication_notes?: string;
  } | null;
};
export type ReportPayload = {
  columns: ReportColumn[];
  rows: ReportRow[];
  totals?: Record<string, unknown>;
};

export type ReportType =
  | "partners"
  | "applications"
  | "service-charges"
  | "wallet"
  | "commission"
  | "payouts"
  | "disbursements"
  | "rm-workload"
  | "agents"
  | "tickets";
