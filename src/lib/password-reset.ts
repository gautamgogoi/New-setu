import { api } from "@/lib/api";

export type ForgotPasswordResponse = {
  message: string;
  reset_url?: string | null;
};

export type VerifyResetTokenResponse = {
  valid: boolean;
  email: string;
  message: string;
};

export type ResetPasswordResponse = {
  message: string;
};

/**
 * Ask the API to email a password reset link.
 *
 * The identifier accepts either the registered email address or the
 * registered mobile number — the API resolves the account either way and
 * always answers with the same generic message.
 */
export async function requestPasswordReset(identifier: string) {
  return api<ForgotPasswordResponse>("/auth/forgot-password", {
    method: "POST",
    auth: false,
    body: { email: identifier.trim() },
  });
}

/** Check whether a reset link is still valid before showing the new-password form. */
export async function verifyResetToken(email: string, token: string) {
  return api<VerifyResetTokenResponse>("/auth/reset-password/verify", {
    method: "POST",
    auth: false,
    body: { email: email.trim(), token },
  });
}

/** Set a new password using a valid reset token. */
export async function resetPassword(payload: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}) {
  return api<ResetPasswordResponse>("/auth/reset-password", {
    method: "POST",
    auth: false,
    body: payload,
  });
}
