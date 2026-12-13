"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { api, ApiRequestError } from "@/lib/api";
import { dashboardPathFor, useAuth } from "@/lib/auth";
import { SiteForm, type FormFieldDef, type FormValues } from "@/components/site/site-form";

const CENTRE_TYPES = [
  { value: "csc", label: "CSC / Jan Seva Kendra" },
  { value: "bank_point", label: "Banking Point / Bank Correspondent" },
  { value: "digital_seva_kendra", label: "Digital Seva Kendra" },
  { value: "cyber_cafe", label: "Cyber Cafe / Mobile Shop" },
  { value: "loan_agent", label: "Loan Agent / Consultant" },
  { value: "other", label: "Other" },
];

export function PartnerRegistrationForm({
  title = "Partner registration",
  description = "Fill in your details and our team will get back to you.",
  submitLabel = "Submit registration",
  includeAccount = false,
  onSuccess,
}: {
  title?: string;
  description?: string;
  submitLabel?: string;
  includeAccount?: boolean;
  onSuccess?: (message: string) => void;
}) {
  const router = useRouter();

  const accountFields: FormFieldDef[] = includeAccount
    ? [
        {
          name: "name",
          label: "Full name",
          type: "text",
          required: true,
          autoComplete: "name",
          placeholder: "As per your ID",
        },
        {
          name: "password",
          label: "Password",
          type: "password",
          required: true,
          minLength: 8,
          autoComplete: "new-password",
          hint: "At least 8 characters.",
        },
        {
          name: "password_confirmation",
          label: "Confirm password",
          type: "password",
          required: true,
          minLength: 8,
          autoComplete: "new-password",
        },
      ]
    : [];

  const fields: FormFieldDef[] = [
    ...accountFields,
    {
      name: "business_name",
      label: "Centre / business name",
      type: "text",
      required: true,
      placeholder: "e.g. Seva Kendra",
    },
    {
      name: "owner_name",
      label: "Owner name",
      type: "text",
      required: !includeAccount,
      placeholder: "Full name of the owner",
    },
    {
      name: "mobile",
      label: "Mobile number",
      type: "tel",
      required: true,
      inputMode: "numeric",
      placeholder: "10-digit mobile number",
      hint: "We use this number for verification and updates.",
    },
    {
      name: "email",
      label: "Email address",
      type: "email",
      required: includeAccount,
      autoComplete: "email",
      placeholder: "you@example.com",
    },
    {
      name: "centre_type",
      label: "Centre type",
      type: "select",
      required: true,
      options: CENTRE_TYPES,
      placeholder: "Select your centre type",
    },
    {
      name: "state",
      label: "State",
      type: "text",
      required: true,
      placeholder: "e.g. Maharashtra",
    },
    {
      name: "district",
      label: "District",
      type: "text",
      required: true,
      placeholder: "e.g. Pune",
    },
    {
      name: "pincode",
      label: "PIN code",
      type: "text",
      required: true,
      inputMode: "numeric",
      pattern: /^\d{6}$/,
      patternMessage: "Enter a valid 6-digit PIN code.",
      placeholder: "6-digit PIN code",
    },
    {
      name: "address",
      label: "Full address",
      type: "textarea",
      required: true,
      colSpan: 2,
      placeholder: "Shop / centre address with landmark",
    },
    {
      name: "privacy_consent",
      label: "I have read and agree to the Privacy Policy.",
      type: "checkbox",
      required: true,
      colSpan: 2,
      linkHref: "/privacy-policy",
      linkLabel: "Read Privacy Policy",
    },
  ];

  const handleSubmit = async (values: FormValues) => {
    if (includeAccount) {
      const data = await api<{ token: string; user: { role?: { slug?: string } | null } }>(
        "/auth/register",
        {
          method: "POST",
          auth: false,
          body: {
            name: values.name,
            email: values.email,
            mobile: values.mobile,
            password: values.password,
            password_confirmation: values.password_confirmation,
            privacy_consent: values.privacy_consent === "1",
            role: "retail_partner",
            business_name: values.business_name,
            owner_name: values.owner_name,
            centre_type: values.centre_type,
            state: values.state,
            district: values.district,
            pincode: values.pincode,
            address: values.address,
          },
        },
      );
      const role = data.user?.role?.slug;
      const message = "Your partner account is ready. Welcome to SetuServe!";
      toast.success(message);
      onSuccess?.(message);
      router.push(dashboardPathFor(role));
      return;
    }

    const data = await api<{ data?: { message?: string; partner_code?: string } }>(
      "/public/partner/register",
      {
        method: "POST",
        auth: false,
        body: {
          business_name: values.business_name,
          owner_name: values.owner_name,
          mobile: values.mobile,
          email: values.email || undefined,
          centre_type: values.centre_type,
          state: values.state,
          district: values.district,
          pincode: values.pincode,
          address: values.address,
          privacy_consent: values.privacy_consent === "1",
        },
      },
    );
    const message =
      data?.data?.message ?? "Registration received. Our partner team will contact you shortly.";
    toast.success(message);
    onSuccess?.(message);
  };

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <SiteForm
          className="mt-6"
          fields={fields}
          submitLabel={submitLabel}
          onSubmit={handleSubmit}
        />
      </CardContent>
    </Card>
  );
}

export function FieldAgentForm() {
  const fields: FormFieldDef[] = [
    {
      name: "name",
      label: "Full name",
      type: "text",
      required: true,
      autoComplete: "name",
      placeholder: "Your full name",
    },
    {
      name: "mobile",
      label: "Mobile number",
      type: "tel",
      required: true,
      inputMode: "numeric",
      placeholder: "10-digit mobile number",
    },
    {
      name: "email",
      label: "Email address",
      type: "email",
      required: true,
      autoComplete: "email",
      placeholder: "you@example.com",
      hint: "The email address is the login for the agent account.",
    },
    {
      name: "password",
      label: "Choose a password",
      type: "password",
      required: true,
      minLength: 8,
      autoComplete: "new-password",
      hint: "At least 8 characters. You use this to sign in to the agent panel.",
    },
    {
      name: "state",
      label: "State",
      type: "text",
      required: true,
      placeholder: "e.g. Uttar Pradesh",
    },
    {
      name: "district",
      label: "District",
      type: "text",
      required: true,
      placeholder: "e.g. Lucknow",
    },
    {
      name: "privacy_consent",
      label: "I have read and agree to the Privacy Policy and Terms of Service.",
      type: "checkbox",
      required: true,
      colSpan: 2,
      linkHref: "/privacy-policy",
      linkLabel: "Read Privacy Policy",
    },
  ];

  const handleSubmit = async (values: FormValues) => {
    const data = await api<{ data?: { message?: string; agent_code?: string } }>(
      "/public/field-agent/register",
      {
        method: "POST",
        auth: false,
        body: {
          name: values.name,
          mobile: values.mobile,
          email: values.email || undefined,
          password: values.password,
          state: values.state,
          district: values.district,
          privacy_consent: values.privacy_consent === "1",
        },
      },
    );
    const message =
      data?.data?.message ??
      "Thank you. Our team will contact you about field agent opportunities.";
    toast.success(message);
  };

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold">Field agent application</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tell us where you operate and we will get in touch about field agent roles.
        </p>
        <SiteForm className="mt-6" fields={fields} submitLabel="Apply now" onSubmit={handleSubmit} />
      </CardContent>
    </Card>
  );
}

export function LoginForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const fields: FormFieldDef[] = [
    {
      name: "email",
      label: "Email address",
      type: "email",
      required: true,
      autoComplete: "email",
      placeholder: "you@example.com",
    },
    {
      name: "password",
      label: "Password",
      type: "password",
      required: true,
      autoComplete: "current-password",
    },
  ];

  const handleSubmit = async (values: FormValues) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const user = await signIn(values.email, values.password);
      toast.success("Signed in successfully.");
      router.push(dashboardPathFor(user.role?.slug));
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.message || "Invalid email or password."
          : "Unable to sign you in right now. Please try again.";
      setFormError(message);
      throw error instanceof ApiRequestError ? error : new ApiRequestError({ message, status: 500 });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your registered email and password.
        </p>
        {formError ? (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {formError}
          </div>
        ) : null}
        <SiteForm
          className="mt-6"
          fields={fields}
          submitLabel="Sign in"
          onSubmit={handleSubmit}
        />
        <div className="mt-4 flex justify-end">
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand-blue underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Forgot password?
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
