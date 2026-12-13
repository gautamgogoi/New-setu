import { api, apiDownload, qs, type Paginated } from "@/lib/api";
import type {
  CommissionLedgerRow,
  CommissionPayoutRow,
  CommissionTotals,
  PartnerAccount,
  PartnerAgreementsPayload,
  PartnerApplicationDetail,
  PartnerApplicationFilters,
  PartnerApplicationList,
  PartnerApplicationTracking,
  PartnerCentrePayload,
  PartnerCustomer,
  PartnerDraft,
  PartnerDocument,
  PartnerFieldAgent,
  PartnerNotification,
  PartnerProfilePayload,
  PartnerRelationshipManager,
  PartnerTicket,
  PartnerTicketMessage,
  PartnerUpiOrder,
  WalletLedgerRow,
  WalletStatementPayload,
} from "@/components/dashboard/partner-types";

/**
 * API client for the Retail Partner portal.
 *
 * The backend resolves the partner from the signed-in user, so no partner id
 * is ever sent from the browser.
 */

type Envelope<T> = { data: T };

export const partnerPortal = {
  profile: () =>
    api<Envelope<PartnerProfilePayload>>("/partner/portal/profile").then((r) => r.data),

  updateProfile: (body: Record<string, unknown>) =>
    api<Envelope<PartnerProfilePayload>>("/partner/portal/profile", {
      method: "PATCH",
      body,
    }).then((r) => r.data),

  centre: () =>
    api<Envelope<PartnerCentrePayload>>("/partner/portal/centre").then((r) => r.data),

  documents: () =>
    api<Envelope<PartnerDocument[]>>("/partner/portal/documents").then((r) => r.data),

  uploadDocument: (formData: FormData) =>
    api<Envelope<PartnerDocument>>("/partner/portal/documents", {
      method: "POST",
      formData,
    }).then((r) => r.data),

  agreements: () =>
    api<Envelope<PartnerAgreementsPayload>>("/partner/portal/agreements").then((r) => r.data),

  acceptAgreement: (versionId: number) =>
    api<Envelope<{ agreement: { id: number; version?: string; accepted_at?: string | null } }>>(
      `/partner/portal/agreements/${versionId}/accept`,
      { method: "POST" },
    ).then((r) => r.data),

  fieldAgent: () =>
    api<Envelope<{ field_agent: PartnerFieldAgent | null; assigned: boolean }>>(
      "/partner/portal/field-agent",
    ).then((r) => r.data),

  relationshipManager: () =>
    api<Envelope<{
      relationship_manager: PartnerRelationshipManager | null;
      assigned: boolean;
      source: string | null;
    }>>("/partner/portal/relationship-manager").then((r) => r.data),

  drafts: (params: Record<string, string | number> = {}) =>
    api<Paginated<PartnerDraft>>(`/partner/portal/drafts${qs(params)}`),

  draft: (id: number) =>
    api<Envelope<PartnerDraft>>(`/partner/portal/drafts/${id}`).then((r) => r.data),

  deleteDraft: (id: number) =>
    api<Envelope<{ deleted: boolean }>>(`/partner/portal/drafts/${id}`, {
      method: "DELETE",
    }).then((r) => r.data),

  account: () => api<Envelope<PartnerAccount>>("/partner/portal/account").then((r) => r.data),

  changePassword: (body: Record<string, unknown>) =>
    api<Envelope<{ message: string }>>("/partner/portal/password", {
      method: "POST",
      body,
    }).then((r) => r.data),
};

/**
 * Raise a UPI collection order. A `wallet_recharge` order is credited to the
 * partner's own Main Wallet; every other purpose is a plain collection.
 */
export function createUpiOrder(body: {
  purpose: "wallet_recharge" | "service_payment" | "application_charge" | "other";
  amount: number;
  description?: string;
  customer_name?: string;
  customer_mobile?: string;
  partner_id?: number;
  application_id?: number;
}) {
  return api<{ message: string; data: PartnerUpiOrder }>("/upi/orders", {
    method: "POST",
    body,
  });
}

export function fetchWalletStatement(params: Record<string, string | number>) {
  return api<WalletStatementPayload>(`/wallet/statement${qs(params)}`);
}

/* ------------------------------------------------------------------ *
 * Wallet ledger
 * ------------------------------------------------------------------ */

/** Every ledger row on one of the partner's wallets. */
export function fetchWalletTransactions(params: {
  wallet_type?: "main" | "commission";
  type?: string;
  direction?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
} = {}) {
  return api<Paginated<WalletLedgerRow>>(`/wallet/transactions${qs(params)}`);
}

/* ------------------------------------------------------------------ *
 * Commission
 * ------------------------------------------------------------------ */

/** The commission ledger for the signed-in partner. */
export function fetchCommission(params: {
  status?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
} = {}) {
  return api<Paginated<CommissionLedgerRow>>(`/commission${qs(params)}`);
}

/** The commission lifecycle totals for the signed-in partner. */
export function fetchCommissionSummary() {
  return api<CommissionTotals>("/commission/summary");
}

/** The commission wallet statement for the signed-in partner. */
export function fetchCommissionStatement(params: { from?: string; to?: string } = {}) {
  return api<WalletStatementPayload>(`/commission/wallet-statement${qs(params)}`);
}

/** Every payout request raised by the signed-in partner. */
export function fetchPayouts(params: { status?: string; page?: number; per_page?: number } = {}) {
  return api<Paginated<CommissionPayoutRow>>(`/commission/payouts${qs(params)}`);
}

/** Ask for the credited commission balance to be paid out. */
export function requestPayout(amount: number) {
  return api<{ message: string; payout: CommissionPayoutRow }>("/wallet/payouts", {
    method: "POST",
    body: { amount },
  });
}

/* ------------------------------------------------------------------ *
 * Applications
 * ------------------------------------------------------------------ */

/**
 * The partner's own applications with every filter the page offers.
 *
 * The backend scopes the list to the signed-in partner, so a partner id is
 * never sent from the browser.
 */
export function fetchPartnerApplications(
  params: {
    search?: string;
    status?: string;
    service_id?: string | number;
    service_category_id?: string | number;
    service_type?: string;
    date_from?: string;
    date_to?: string;
    sort?: "latest" | "oldest";
    page?: number;
    per_page?: number;
  } = {},
) {
  return api<PartnerApplicationList>(`/partner/applications${qs(params)}`);
}

/** The filter options offered by the My Applications page. */
export function fetchPartnerApplicationFilters() {
  return api<{ data: PartnerApplicationFilters }>("/partner/applications/filters").then(
    (r) => r.data,
  );
}

/** The full detail view of one application. */
export function fetchPartnerApplication(id: number) {
  return api<{ data: PartnerApplicationDetail }>(`/partner/applications/${id}`).then(
    (r) => r.data,
  );
}

/** The tracking history of one application. */
export function fetchPartnerApplicationTracking(id: number) {
  return api<{ data: { tracking: PartnerApplicationTracking } }>(
    `/partner/applications/${id}/track`,
  ).then((r) => r.data.tracking);
}

/** Cancel an application. The backend refuses when the matrix disallows it. */
export function cancelPartnerApplication(id: number, reason: string) {
  return api<{ data: { message: string; application: PartnerApplicationDetail } }>(
    `/partner/applications/${id}/cancel`,
    { method: "POST", body: { reason } },
  ).then((r) => r.data);
}

/** Upload a document against an application. */
export function uploadPartnerApplicationDocument(id: number, formData: FormData) {
  return api<{ data: { message: string } }>(`/partner/applications/${id}/documents`, {
    method: "POST",
    formData,
  }).then((r) => r.data);
}

/** Raise a support ticket linked to an application. */
export function createPartnerApplicationTicket(
  id: number,
  body: { subject: string; description: string; priority?: string; category?: string },
) {
  return api<{ data: { message: string; ticket: PartnerTicket } }>(
    `/partner/applications/${id}/tickets`,
    { method: "POST", body },
  ).then((r) => r.data);
}

/** Download the PDF summary of an application. */
export function downloadPartnerApplicationSummary(id: number, code: string) {
  return apiDownload(
    `/partner/applications/${id}/summary`,
    `setuserve-application-${code}-summary.pdf`,
  );
}

/** Download the PDF receipt of a paid application. */
export function downloadPartnerApplicationReceipt(id: number, code: string) {
  return apiDownload(
    `/partner/applications/${id}/receipt`,
    `setuserve-application-${code}-receipt.pdf`,
  );
}

/* ------------------------------------------------------------------ *
 * Customers
 * ------------------------------------------------------------------ */

/** The customers that belong to the signed-in partner. */
export function fetchCustomers(params: {
  search?: string;
  state?: string;
  district?: string;
  status?: string;
  page?: number;
  per_page?: number;
} = {}) {
  return api<Paginated<PartnerCustomer>>(`/customers${qs(params)}`);
}

export function fetchCustomer(id: number) {
  return api<{ data: PartnerCustomer & Record<string, unknown> }>(`/customers/${id}`).then(
    (r) => r.data,
  );
}

/* ------------------------------------------------------------------ *
 * Support
 * ------------------------------------------------------------------ */

/** The support tickets raised by the signed-in partner. */
export function fetchTickets(params: {
  search?: string;
  status?: string;
  priority?: string;
  page?: number;
  per_page?: number;
} = {}) {
  return api<Paginated<PartnerTicket>>(`/tickets${qs(params)}`);
}

export function fetchTicket(id: number) {
  return api<{ data: PartnerTicket & { messages?: PartnerTicketMessage[] } }>(
    `/tickets/${id}`,
  ).then((r) => r.data);
}

/** Raise a support ticket on behalf of the partner. */
export function createTicket(body: {
  subject: string;
  description?: string;
  category: string;
  priority?: string;
}) {
  return api<{ message: string; data: PartnerTicket }>("/tickets", {
    method: "POST",
    body,
  });
}

/** Reply on a ticket. */
export function replyToTicket(id: number, body: string) {
  return api<{ message: string; data: PartnerTicketMessage }>(`/tickets/${id}/messages`, {
    method: "POST",
    body: { body },
  });
}

/* ------------------------------------------------------------------ *
 * Notifications
 * ------------------------------------------------------------------ */

/** The notifications addressed to the signed-in user. */
export function fetchNotifications(params: {
  unread?: boolean;
  read?: boolean;
  page?: number;
  per_page?: number;
} = {}) {
  return api<
    Paginated<PartnerNotification> & { meta: { unread_count?: number } }
  >(`/notifications${qs(params)}`);
}

/** Mark notifications as read. Omit the ids to mark every unread one. */
export function markNotificationsRead(ids?: number[]) {
  return api<{ message: string; updated: number }>("/notifications/read", {
    method: "POST",
    body: ids ? { ids } : {},
  });
}
