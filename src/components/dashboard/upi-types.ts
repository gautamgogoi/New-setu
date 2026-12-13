export type UpiOrderSummary = {
  id: number;
  order_no: string;
  reference_no: string;
  purpose: string;
  amount: string;
  currency: string;
  status: string;
  customer_name?: string | null;
  customer_mobile?: string | null;
  partner_id?: number | null;
  utr?: string | null;
  receipt_no?: string | null;
  created_at?: string | null;
};

export type UpiOrderDetail = UpiOrderSummary & {
  description?: string | null;
  upi_vpa?: string | null;
  expires_at?: string | null;
  paid_at?: string | null;
  verified_at?: string | null;
  qr_payload?: string | null;
  transactions?: {
    id: number;
    transaction_no: string;
    utr?: string | null;
    amount: string;
    status: string;
    verified_source?: string | null;
    receipt_no?: string | null;
    verified_at?: string | null;
  }[];
  logs?: {
    action: string;
    status: string;
    message?: string | null;
    actor_type?: string | null;
    created_at?: string | null;
  }[];
};

export type UpiDashboard = {
  total_orders: number;
  total_amount_collected: string;
  successful_payments: number;
  pending_payments: number;
  unmatched_transactions: number;
  expired_payments: number;
  duplicate_transactions: number;
  wallet_credits: string;
  wallet_credit_count: number;
  refunded_orders: number;
  reconciliation_status: {
    matched: number;
    unmatched: number;
    duplicate: number;
    ignored: number;
    last_import_at?: string | null;
  };
  recent_orders: UpiOrderSummary[];
};

export type UpiStatementImport = {
  id: number;
  import_no: string;
  file_name: string;
  file_size: number;
  status: string;
  total_rows: number;
  imported_rows: number;
  matched_rows: number;
  unmatched_rows: number;
  duplicate_rows: number;
  error_message?: string | null;
  processed_at?: string | null;
  created_at?: string | null;
};

export type UpiStatementTransaction = {
  id: number;
  utr?: string | null;
  transaction_date?: string | null;
  amount: string;
  direction: string;
  description?: string | null;
  reference_no?: string | null;
  payer_name?: string | null;
  bank_name?: string | null;
  status: string;
  match_method?: string | null;
  failure_reason?: string | null;
  matched_at?: string | null;
};

export type UpiReconciliationLog = {
  id: number;
  action: string;
  status: string;
  message?: string | null;
  payment_order_id?: number | null;
  actor_type?: string | null;
  created_at?: string | null;
};

export type UpiSettingField = {
  key: string;
  canonical_key: string;
  label: string;
  type: "string" | "text" | "decimal" | "integer" | "boolean";
  is_secret: boolean;
  is_public: boolean;
  value: string | number | boolean | null;
  configured: boolean;
};

export type UpiSettings = {
  fields: UpiSettingField[];
  merchant_qr_url: string | null;
  merchant_qr_name: string | null;
  is_configured: boolean;
  is_enabled: boolean;
};
