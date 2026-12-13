"use client";

import * as React from "react";
import Link from "next/link";
import { TicketCheckIcon } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { api, ApiRequestError } from "@/lib/api";
import { SiteForm, type FormFieldDef, type FormValues } from "@/components/site/site-form";
import { usePublicResource } from "@/components/site/public-api";

export type GrievanceCategory = {
  value: string;
  label: string;
};

export type GrievanceCategoriesResponse = {
  data?: { categories?: GrievanceCategory[] };
};

/**
 * The complaint form of the grievance redressal centre.
 *
 * A complaint is filed without an account and receives a unique ticket
 * number, which the complainant keeps to track the complaint.
 */
export function GrievanceForm({
  initialCategory = "",
  title = "File a complaint",
  description = "Tell us what happened. Every complaint receives a unique ticket number, which you can use to track it.",
  submitLabel = "Submit complaint",
}: {
  initialCategory?: string;
  title?: string;
  description?: string;
  submitLabel?: string;
}) {
  const { data } = usePublicResource<GrievanceCategoriesResponse>(
    "/public/grievances/categories",
  );

  const [ticketNumber, setTicketNumber] = React.useState<string | null>(null);

  const categories = data?.data?.categories ?? [];

  const fields: FormFieldDef[] = [
    {
      name: "category",
      label: "Complaint type",
      type: "select",
      required: true,
      options: categories.map((category) => ({
        value: category.value,
        label: category.label,
      })),
      placeholder: "Select the complaint type",
      colSpan: 2,
    },
    {
      name: "name",
      label: "Your name",
      type: "text",
      required: true,
      autoComplete: "name",
      placeholder: "Full name",
    },
    {
      name: "email",
      label: "Email address",
      type: "email",
      required: true,
      autoComplete: "email",
      placeholder: "you@example.com",
      hint: "The ticket can only be tracked with this email address.",
    },
    {
      name: "phone",
      label: "Mobile number",
      type: "tel",
      required: false,
      inputMode: "numeric",
      placeholder: "10-digit mobile number",
    },
    {
      name: "subject",
      label: "Subject",
      type: "text",
      required: true,
      maxLength: 255,
      placeholder: "A short summary of the complaint",
      colSpan: 2,
    },
    {
      name: "description",
      label: "What happened?",
      type: "textarea",
      required: true,
      maxLength: 10000,
      colSpan: 2,
      placeholder: "Include the application code, the transaction reference or the date, so we can look into it quickly.",
    },
  ];

  const handleSubmit = async (values: FormValues) => {
    const response = await api<{ data?: { ticket_number?: string } }>("/public/grievances", {
      method: "POST",
      auth: false,
      body: {
        category: values.category,
        name: values.name,
        email: values.email,
        phone: values.phone || undefined,
        subject: values.subject,
        description: values.description,
      },
    });

    const ticket = response.data?.ticket_number ?? null;

    setTicketNumber(ticket);
    toast.success("Your complaint has been registered.");
  };

  if (ticketNumber) {
    return (
      <Card className="border-border shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white">
              <TicketCheckIcon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Complaint registered</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep the ticket number below. It is the only way to track the complaint.
              </p>
            </div>
          </div>

          <p className="mt-5 rounded-xl border border-brand-navy/20 bg-brand-surface px-4 py-3 text-center font-mono text-lg font-semibold tracking-wide text-brand-navy">
            {ticketNumber}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/grievance/track"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand-blue px-4 text-sm font-medium text-brand-blue-foreground hover:bg-brand-blue/90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Track this complaint
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:border-brand-blue hover:text-brand-blue focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Contact the support team
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        {categories.length === 0 ? (
          <p className="mt-4 rounded-lg border border-border bg-brand-surface px-4 py-3 text-sm text-muted-foreground">
            The complaint types are being loaded. Please try again in a moment.
          </p>
        ) : null}
        <SiteForm
          className="mt-6"
          fields={fields}
          submitLabel={submitLabel}
          defaultValues={{ category: initialCategory }}
          onSubmit={handleSubmit}
        />
      </CardContent>
    </Card>
  );
}

/**
 * The tracking form of the grievance redressal centre.
 *
 * A ticket is only opened for the email address the complaint was filed
 * with, so the answer to a request is never given to somebody else.
 */
export function GrievanceTrackForm() {
  const [result, setResult] = React.useState<{
    ticket_number: string;
    category: string;
    subject: string;
    status: string;
    raised_at?: string | null;
    resolved_at?: string | null;
    resolution?: string | null;
  } | null>(null);

  const fields: FormFieldDef[] = [
    {
      name: "ticket_number",
      label: "Ticket number",
      type: "text",
      required: true,
      placeholder: "SSG20260100001",
      colSpan: 2,
    },
    {
      name: "email",
      label: "Email address",
      type: "email",
      required: true,
      autoComplete: "email",
      placeholder: "you@example.com",
      colSpan: 2,
      hint: "Use the same email address the complaint was filed with.",
    },
  ];

  const handleSubmit = async (values: FormValues) => {
    const ticket = values.ticket_number.trim();

    try {
      const response = await api<{ data?: Record<string, unknown> }>(
        `/public/grievances/${encodeURIComponent(ticket)}`,
        { method: "POST", auth: false, body: { email: values.email } },
      );

      setResult((response.data ?? null) as typeof result);
      toast.success("Complaint found.");
    } catch (error) {
      if (error instanceof ApiRequestError) {
        toast.error(error.message);
        throw error;
      }
      throw error;
    }
  };

  return (
    <>
      {result ? (
        <div className="mb-6 rounded-2xl border border-border bg-white p-6 card-elevated">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-blue">
            Ticket {result.ticket_number}
          </p>
          <h2 className="mt-2 text-lg font-semibold">{result.subject}</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd className="mt-1 text-sm font-medium">{result.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Category</dt>
              <dd className="mt-1 text-sm font-medium">{result.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Raised on</dt>
              <dd className="mt-1 text-sm font-medium">
                {result.raised_at ? new Date(result.raised_at).toLocaleString("en-IN") : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Resolved on</dt>
              <dd className="mt-1 text-sm font-medium">
                {result.resolved_at ? new Date(result.resolved_at).toLocaleString("en-IN") : "—"}
              </dd>
            </div>
          </dl>
          {result.resolution ? (
            <p className="mt-4 rounded-lg border border-border bg-brand-surface px-4 py-3 text-sm leading-relaxed text-muted-foreground">
              {result.resolution}
            </p>
          ) : null}
        </div>
      ) : null}

      <Card className="border-border shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold">Track a complaint</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the ticket number you received when you filed the complaint, together with the
            email address you used.
          </p>
          <SiteForm
            className="mt-6"
            fields={fields}
            submitLabel="Track complaint"
            onSubmit={handleSubmit}
          />
        </CardContent>
      </Card>
    </>
  );
}
