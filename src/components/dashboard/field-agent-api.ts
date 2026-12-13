import { api, qs, type Paginated } from "@/lib/api";
import type {
  FaCategory,
  FaCheckin,
  FaDashboard,
  FaFollowup,
  FaIncentive,
  FaLead,
  FaPayout,
  FaPaymentPayload,
  FaPerformance,
  FaProfile,
  FaRegistration,
  FaService,
  FaTicket,
  FaVisit,
} from "@/components/dashboard/field-agent-types";

/**
 * The onboarding API answers with a `{ data: ... }` envelope for single
 * resources and with `{ data: [...], meta: {...} }` for collections. These
 * helpers keep the unwrapping in one place.
 */

export type Envelope<T> = { data: T };

export const fa = {
  dashboard: () => api<Envelope<FaDashboard>>("/field-agent/dashboard").then((r) => r.data),

  profile: () => api<Envelope<FaProfile>>("/field-agent/profile").then((r) => r.data),

  updateProfile: (body: Record<string, unknown>) =>
    api<Envelope<FaProfile>>("/field-agent/profile", { method: "PATCH", body }).then((r) => r.data),

  changePassword: (body: Record<string, unknown>) =>
    api<Envelope<{ message: string }>>("/field-agent/profile/password", { method: "POST", body }).then(
      (r) => r.data,
    ),

  categories: () => api<Envelope<FaCategory[]>>("/field-agent/centre-categories").then((r) => r.data),

  services: () => api<Envelope<FaService[]>>("/field-agent/services").then((r) => r.data),

  registrations: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaRegistration>>(`/field-agent/registrations${qs(params)}`),

  registration: (id: number) =>
    api<Envelope<FaRegistration>>(`/field-agent/registrations/${id}`).then((r) => r.data),

  createRegistration: (body: Record<string, unknown>) =>
    api<Envelope<FaRegistration>>("/field-agent/registrations", { method: "POST", body }).then(
      (r) => r.data,
    ),

  updateRegistration: (id: number, body: Record<string, unknown>) =>
    api<Envelope<FaRegistration>>(`/field-agent/registrations/${id}`, { method: "PATCH", body }).then(
      (r) => r.data,
    ),

  uploadDocuments: (id: number, formData: FormData) =>
    api<Envelope<unknown[]>>(`/field-agent/registrations/${id}/documents`, {
      method: "POST",
      formData,
    }).then((r) => r.data),

  submitRegistration: (id: number) =>
    api<Envelope<{ registration: FaRegistration; payment: FaPaymentPayload }>>(
      `/field-agent/registrations/${id}/submit`,
      { method: "POST", body: {} },
    ).then((r) => r.data),

  verifyPayment: (id: number, body: Record<string, unknown>) =>
    api<Envelope<FaRegistration>>(`/field-agent/registrations/${id}/payment/verify`, {
      method: "POST",
      body,
    }).then((r) => r.data),

  paymentFailed: (id: number, reason: string) =>
    api<Envelope<FaRegistration>>(`/field-agent/registrations/${id}/payment/failed`, {
      method: "POST",
      body: { reason },
    }).then((r) => r.data),

  visits: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaVisit>>(`/field-agent/visits${qs(params)}`),

  createVisit: (body: Record<string, unknown>) =>
    api<Envelope<FaVisit>>("/field-agent/visits", { method: "POST", body }).then((r) => r.data),

  checkins: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaCheckin>>(`/field-agent/checkins${qs(params)}`),

  checkIn: (body: Record<string, unknown>) =>
    api<Envelope<FaCheckin>>("/field-agent/checkins", { method: "POST", body }).then((r) => r.data),

  checkOut: (body: Record<string, unknown>) =>
    api<Envelope<FaCheckin>>("/field-agent/checkins/checkout", { method: "POST", body }).then(
      (r) => r.data,
    ),

  followups: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaFollowup>>(`/field-agent/followups${qs(params)}`),

  createFollowup: (body: Record<string, unknown>) =>
    api<Envelope<FaFollowup>>("/field-agent/followups", { method: "POST", body }).then((r) => r.data),

  completeFollowup: (id: number, body: Record<string, unknown>) =>
    api<Envelope<FaFollowup>>(`/field-agent/followups/${id}/complete`, { method: "POST", body }).then(
      (r) => r.data,
    ),

  leads: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaLead>>(`/field-agent/leads${qs(params)}`),

  createLead: (body: Record<string, unknown>) =>
    api<Envelope<FaLead>>("/field-agent/leads", { method: "POST", body }).then((r) => r.data),

  incentives: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaIncentive> & { summary?: Record<string, string> }>(
      `/field-agent/incentives${qs(params)}`,
    ),

  payouts: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaPayout>>(`/field-agent/payouts${qs(params)}`),

  performance: (params: Record<string, string | number> = {}) =>
    api<Envelope<FaPerformance>>(`/field-agent/performance${qs(params)}`).then((r) => r.data),

  supportTickets: (params: Record<string, string | number> = {}) =>
    api<Paginated<FaTicket>>(`/field-agent/support-tickets${qs(params)}`),

  supportTicket: (id: number) =>
    api<Envelope<FaTicket>>(`/field-agent/support-tickets/${id}`).then((r) => r.data),

  createSupportTicket: (body: Record<string, unknown>) =>
    api<Envelope<FaTicket>>("/field-agent/support-tickets", { method: "POST", body }).then((r) => r.data),

  replySupportTicket: (id: number, body: string) =>
    api<Envelope<{ message: unknown; ticket: FaTicket }>>(
      `/field-agent/support-tickets/${id}/reply`,
      { method: "POST", body: { body } },
    ).then((r) => r.data),
};
