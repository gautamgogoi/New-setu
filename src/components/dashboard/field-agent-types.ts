export type FaAgent = {
  id: number;
  agent_code: string;
  name?: string | null;
  mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  assigned_area?: string | null;
  joining_date?: string | null;
  status?: string | null;
  kyc_status?: string | null;
  reporting_manager?: { id: number; employee_code: string; designation: string } | null;
};

export type FaDashboard = {
  agent: FaAgent;
  metrics: {
    total_centres: number;
    approved_centres: number;
    pending_centres: number;
    rejected_centres: number;
    approval_conversion_rate: number;
    visits_today: number;
    onboarded_this_month: number;
    leads_total: number;
    leads_approved: number;
    followups_due: number;
  };
  incentives: {
    total: string;
    pending: string;
    approved: string;
    paid: string;
    rejected: string;
  };
  recent_registrations: FaRegistration[];
  recent_visits: FaVisit[];
  today_checkin: FaCheckin | null;
};

export type FaRegistration = {
  id: number;
  registration_id: string;
  centre_name: string;
  owner_name: string;
  owner_mobile: string;
  alternate_mobile?: string | null;
  email?: string | null;
  state: string;
  district: string;
  subdivision?: string | null;
  village_town?: string | null;
  address?: string | null;
  pincode?: string | null;
  centre_category_id?: number | null;
  centre_category?: string | null;
  business_type?: string | null;
  status: string;
  payment_status: string;
  application_fee: string;
  partner_id?: number | null;
  partner_code?: string | null;
  wallet_credit_status: string;
  wallet_credited_at?: string | null;
  kyc_status: string;
  rejection_reason?: string | null;
  additional_info_requested?: string | null;
  payment_reference?: string | null;
  payment_verified_at?: string | null;
  submitted_at?: string | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  created_at: string;
  owner_dob?: string | null;
  gender?: string | null;
  pan_number?: string | null;
  aadhaar_last4?: string | null;
  bank_name?: string | null;
  bank_account_name?: string | null;
  bank_ifsc?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_consent_given?: boolean;
  services_offered?: number[] | null;
  documents?: FaDocument[];
  field_agent?: { id: number; agent_code: string; state?: string; district?: string } | null;
  admin_notes?: string | null;
  payment_order?: {
    id: number;
    order_no: string;
    amount: string;
    status: string;
    gateway?: string;
    gateway_order_id?: string | null;
    created_at?: string;
  } | null;
  wallet_transaction?: {
    id: number;
    transaction_no: string;
    amount: string;
    balance_after: string;
    type: string;
    created_at?: string;
  } | null;
};

export type FaDocument = {
  id: number;
  doc_type: string;
  file_path: string;
  original_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  status?: string | null;
  created_at?: string;
};

export type FaVisit = {
  id: number;
  centre_name?: string | null;
  contact_person?: string | null;
  mobile?: string | null;
  visit_purpose?: string | null;
  visit_result?: string | null;
  discussion_notes?: string | null;
  next_follow_up_date?: string | null;
  photograph_path?: string | null;
  partner_id?: number | null;
  centre_registration_id?: number | null;
  check_in_at?: string | null;
  check_out_at?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  consent_given?: boolean;
  status?: string | null;
};

export type FaCheckin = {
  id: number;
  field_agent_id?: number;
  check_in_at?: string | null;
  check_out_at?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  consent_given?: boolean;
  notes?: string | null;
  status?: string | null;
};

export type FaFollowup = {
  id: number;
  centre_registration_id?: number | null;
  partner_id?: number | null;
  centre_name: string;
  contact_person?: string | null;
  mobile?: string | null;
  purpose: string;
  follow_up_date: string;
  priority?: string | null;
  notes?: string | null;
  status?: string | null;
  completed_at?: string | null;
  created_at?: string;
};

export type FaLead = {
  id: number;
  lead_id: string;
  centre_registration_id?: number | null;
  partner_id?: number | null;
  customer_name: string;
  mobile: string;
  service_category?: string | null;
  service_name?: string | null;
  application_status?: string | null;
  follow_up_date?: string | null;
  notes?: string | null;
  created_at?: string;
};

export type FaIncentive = {
  id: number;
  incentive_id: string;
  incentive_type: string;
  amount: string;
  eligibility_status?: string | null;
  approval_status?: string | null;
  reason?: string | null;
  transaction_date?: string | null;
  payment_date?: string | null;
  registration_id?: string | null;
  partner_id?: string | null;
  agent_code?: string | null;
  centre_registration_id?: number | null;
  created_at?: string;
};

export type FaPayout = {
  id: number;
  payout_id: string;
  amount: string;
  payment_mode?: string | null;
  transaction_reference?: string | null;
  status?: string | null;
  payment_date?: string | null;
  agent_code?: string | null;
  created_at?: string;
};

export type FaCategory = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  is_active: boolean;
  sort_order: number;
};

export type FaService = {
  id: number;
  name: string;
  slug: string;
  service_category_id?: number | null;
};

export type FaProfile = {
  id: number;
  agent_code: string;
  name?: string | null;
  email?: string | null;
  mobile?: string | null;
  address?: string | null;
  profile_photo_path?: string | null;
  assigned_state?: string | null;
  assigned_district?: string | null;
  assigned_area?: string | null;
  reporting_manager?: { id: number; employee_code: string; designation: string } | null;
  joining_date?: string | null;
  status?: string | null;
  kyc_status?: string | null;
  incentive_earned: string;
};

export type FaPerformance = {
  period: { from: string; to: string };
  metrics: {
    daily_centre_visits: number;
    total_centre_onboardings: number;
    total_approved_centres: number;
    approval_conversion_rate: number;
    leads_generated: number;
    approved_leads: number;
    followups_completed: number;
    incentives_earned: string;
  };
  daily: Array<Record<string, unknown>>;
};

export type FaNotification = {
  id: number;
  subject?: string | null;
  body?: string | null;
  template_key?: string | null;
  channel?: string | null;
  status?: string | null;
  sent_at?: string | null;
  created_at?: string;
  data?: Record<string, unknown> | null;
};

export type FaTicketMessage = {
  id: number;
  body: string;
  created_by: number | null;
  created_at?: string | null;
};

export type FaTicket = {
  id: number;
  ticket_no: string;
  subject: string;
  description?: string | null;
  category: string;
  priority?: string | null;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  messages?: FaTicketMessage[];
};

export type FaPaymentPayload = {
  payment_order_id: number;
  order_no: string;
  application_id: number;
  amount: string;
  currency: string;
  gateway: string;
  gateway_order_id?: string;
  key_id?: string;
  razorpay?: { key: string; order_id: string; amount: number; currency: string };
};
