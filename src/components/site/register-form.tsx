"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";
import { dashboardPathFor } from "@/lib/auth";
import { SiteForm, type FormFieldDef, type FormValues } from "@/components/site/site-form";

export function RegisterForm() {
  const router = useRouter();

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
      name: "email",
      label: "Email address",
      type: "email",
      required: true,
      autoComplete: "email",
      placeholder: "you@example.com",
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
    const data = await api<{ user?: { role?: { slug?: string } | null } }>("/auth/register", {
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
      },
    });
    toast.success("Account created successfully.");
    router.push(dashboardPathFor(data.user?.role?.slug));
  };

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold">Create your account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Register once and manage your applications, wallet and commissions.
        </p>
        <SiteForm className="mt-6" fields={fields} submitLabel="Create account" onSubmit={handleSubmit} />
        <p className="mt-5 text-sm text-muted-foreground">
          Already registered?{" "}
          <a
            href="/login"
            className="font-medium text-brand-blue underline-offset-4 hover:underline"
          >
            Sign in
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
