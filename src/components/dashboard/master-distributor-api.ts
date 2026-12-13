import { api, qs } from "@/lib/api";
import type {
  MdAnnouncement,
  MdAnnouncementInboxItem,
  MdApplication,
  MdCommissionSummary,
  MdCommissionTransaction,
  MdDashboardPayload,
  MdDirectPartner,
  MdDistributor,
  MdHierarchyPayload,
  MdKycStatusPayload,
  MdLoginHistoryRow,
  MdMargin,
  MdMasterProfile,
  MdNotification,
  MdOnboardingApplication,
  MdOnboardingDocument,
  MdPayout,
  MdPayoutLimit,
  MdPricingHistory,
  MdPricingPreview,
  MdReportsPayload,
  MdServicePricing,
  MdSupportTicket,
  MdTransaction,
  MdWalletPayload,
  MdWalletTransaction,
} from "@/components/dashboard/master-distributor-types";

/**
 * API client for the Master Distributor panel.
 *
 * The backend resolves the Master Distributor from the signed-in user, so no
 * master distributor id is ever sent from the browser.
 */

type Envelope<T> = { data: T };

const unwrap = <T,>(p: Promise<Envelope<T>>) => p.then((r) => r.data);

export const masterDistributor = {
  dashboard: () => unwrap(api<Envelope<MdDashboardPayload>>("/master-distributor/dashboard")),

  distributors: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(
      api<Envelope<MdDistributor[]>>(`/master-distributor/network/distributors${qs(params)}`),
    ),

  directPartners: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(
      api<Envelope<MdDirectPartner[]>>(`/master-distributor/network/direct-partners${qs(params)}`),
    ),

  hierarchy: () => unwrap(api<Envelope<MdHierarchyPayload>>("/master-distributor/network/hierarchy")),

  applications: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(api<Envelope<MdApplication[]>>(`/master-distributor/applications${qs(params)}`)),

  transactions: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(api<Envelope<MdTransaction[]>>(`/master-distributor/transactions${qs(params)}`)),

  wallet: () => unwrap(api<Envelope<MdWalletPayload>>("/master-distributor/wallet")),

  walletTransactions: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(
      api<Envelope<MdWalletTransaction[]>>(`/master-distributor/wallet/transactions${qs(params)}`),
    ),

  commissionTransactions: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(
      api<Envelope<MdCommissionTransaction[]>>(
        `/master-distributor/commission/transactions${qs(params)}`,
      ),
    ),

  payouts: () => unwrap(api<Envelope<MdPayout[]>>("/master-distributor/payouts")),

  requestPayout: (amount: string) =>
    unwrap(
      api<Envelope<MdPayout>>("/master-distributor/payouts", {
        method: "POST",
        body: { amount },
      }),
    ),

  profile: () => unwrap(api<Envelope<MdMasterProfile>>("/master-distributor/profile")),

  updateProfile: (body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<MdMasterProfile>>("/master-distributor/profile", {
        method: "PATCH",
        body,
      }),
    ),

  // Pricing and margins.
  services: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(api<Envelope<MdServicePricing[]>>(`/master-distributor/pricing/services${qs(params)}`)),

  limits: () => unwrap(api<Envelope<MdPayoutLimit[]>>("/master-distributor/pricing/limits")),

  saveServicePricing: (serviceId: number, body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<MdServicePricing>>(`/master-distributor/pricing/services/${serviceId}`, {
        method: "POST",
        body,
      }),
    ),

  distributorMargins: (distributorId: number) =>
    unwrap(
      api<Envelope<MdMargin[]>>(`/master-distributor/pricing/distributors/${distributorId}`),
    ),

  saveDistributorMargin: (
    distributorId: number,
    serviceId: number,
    body: Record<string, unknown>,
  ) =>
    unwrap(
      api<Envelope<MdMargin>>(
        `/master-distributor/pricing/distributors/${distributorId}/services/${serviceId}`,
        { method: "POST", body },
      ),
    ),

  retailerMargins: (partnerId: number) =>
    unwrap(api<Envelope<MdMargin[]>>(`/master-distributor/pricing/retailers/${partnerId}`)),

  saveRetailerMargin: (partnerId: number, serviceId: number, body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<MdMargin>>(
        `/master-distributor/pricing/retailers/${partnerId}/services/${serviceId}`,
        { method: "POST", body },
      ),
    ),

  preview: (body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<MdPricingPreview>>("/master-distributor/pricing/preview", {
        method: "POST",
        body,
      }),
    ),

  pricingHistory: () => unwrap(api<Envelope<MdPricingHistory[]>>("/master-distributor/pricing/history")),

  // Onboarding.
  onboarding: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(
      api<Envelope<MdOnboardingApplication[]>>(`/master-distributor/onboarding${qs(params)}`),
    ),

  onboardingShow: (id: number) =>
    unwrap(
      api<Envelope<{ application: MdOnboardingApplication; documents: MdOnboardingDocument[] }>>(
        `/master-distributor/onboarding/${id}`,
      ),
    ),

  submitDistributorOnboarding: (body: Record<string, unknown> | FormData) =>
    unwrap(
      api<Envelope<MdOnboardingApplication>>("/master-distributor/onboarding/distributors", {
        method: "POST",
        body: body instanceof FormData ? undefined : body,
        formData: body instanceof FormData ? body : undefined,
      }),
    ),

  submitDirectPartnerOnboarding: (body: Record<string, unknown> | FormData) =>
    unwrap(
      api<Envelope<MdOnboardingApplication>>("/master-distributor/onboarding/direct-partners", {
        method: "POST",
        body: body instanceof FormData ? undefined : body,
        formData: body instanceof FormData ? body : undefined,
      }),
    ),

  uploadOnboardingDocument: (id: number, formData: FormData) =>
    unwrap(
      api<Envelope<MdOnboardingDocument>>(`/master-distributor/onboarding/${id}/documents`, {
        method: "POST",
        formData,
      }),
    ),

  kycStatus: () => unwrap(api<Envelope<MdKycStatusPayload>>("/master-distributor/onboarding/kyc-status")),

  // Announcements.
  announcements: () => unwrap(api<Envelope<MdAnnouncement[]>>("/master-distributor/announcements")),

  announcementInbox: () =>
    unwrap(api<Envelope<MdAnnouncementInboxItem[]>>("/master-distributor/announcements/inbox")),

  sendAnnouncement: (body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<{
        id: number;
        title: string;
        audience: string;
        recipients_count: number;
        published_at?: string | null;
      }>>("/master-distributor/announcements", { method: "POST", body }),
    ),

  // Login history.
  loginHistory: () => unwrap(api<Envelope<MdLoginHistoryRow[]>>("/master-distributor/login-history")),

  // Commission summary and network reports.
  commissionSummary: () =>
    unwrap(api<Envelope<MdCommissionSummary>>("/master-distributor/commission")),

  reports: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(api<Envelope<MdReportsPayload>>(`/master-distributor/reports${qs(params)}`)),

  // Support tickets of the network.
  supportTickets: (params: Record<string, string | number | undefined> = {}) =>
    unwrap(api<Envelope<MdSupportTicket[]>>(`/master-distributor/support/tickets${qs(params)}`)),

  supportTicket: (id: number) =>
    unwrap(api<Envelope<MdSupportTicket>>(`/master-distributor/support/tickets/${id}`)),

  createSupportTicket: (body: Record<string, unknown>) =>
    unwrap(
      api<Envelope<MdSupportTicket>>("/master-distributor/support/tickets", {
        method: "POST",
        body,
      }),
    ),

  replySupportTicket: (id: number, body: string) =>
    unwrap(
      api<Envelope<{ message: { id: number }; ticket: MdSupportTicket }>>(
        `/master-distributor/support/tickets/${id}/reply`,
        { method: "POST", body: { body } },
      ),
    ),

  // Notifications of the signed in account.
  notifications: (params: Record<string, string | number | boolean | undefined> = {}) =>
    api<{
      data: MdNotification[];
      meta: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        unread_count: number;
      };
    }>(`/notifications${qs(params)}`),

  markNotificationsRead: (ids?: number[]) =>
    api<{ message: string; updated: number }>("/notifications/read", {
      method: "POST",
      body: ids && ids.length > 0 ? { ids } : {},
    }),
};
