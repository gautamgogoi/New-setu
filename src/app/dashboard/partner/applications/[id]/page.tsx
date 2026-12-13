"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CircleDollarSign,
  Copy,
  Download,
  FileText,
  History,
  Phone,
  Receipt,
  ShieldCheck,
  User,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ApplicationActionButtons,
  ApplicationActionMenu,
  copyToClipboard,
} from "@/components/dashboard/application-actions";
import {
  EmptyState,
  ErrorBanner,
  Field,
  LoadingBlock,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/shared";
import { fetchPartnerApplication } from "@/components/dashboard/partner-api";
import type { PartnerApplicationDetail } from "@/components/dashboard/partner-types";

export default function PartnerApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params?.id);

  const [application, setApplication] = React.useState<PartnerApplicationDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!Number.isFinite(id) || id <= 0) {
      setError("This application link is not valid.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await fetchPartnerApplication(id);
      setApplication(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "This application could not be loaded. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const copyId = async () => {
    if (!application) return;
    const ok = await copyToClipboard(application.application_code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  if (loading) {
    return <LoadingBlock label="Loading application…" />;
  }

  if (error || !application) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error ?? "Application not found."} onRetry={() => void load()} />
        <Button variant="outline" onClick={() => router.push("/dashboard/partner/applications")}>
          <ArrowLeft className="size-4" aria-hidden />
          Back to My Applications
        </Button>
      </div>
    );
  }

  const financial = application.financial;
  const commission = financial?.commission;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 mb-1"
            onClick={() => router.push("/dashboard/partner/applications")}
          >
            <ArrowLeft className="size-4" aria-hidden />
            My Applications
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {application.service?.name ?? "Application"}
            </h1>
            <StatusBadge status={application.status} label={application.status_label} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">
              {application.application_code}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void copyId()}
              aria-label={`Copy application ID ${application.application_code}`}
            >
              <Copy className={cn("size-3.5", copied && "text-emerald-600")} aria-hidden />
            </Button>
          </div>
        </div>

        {/* The actions are the ones the backend permits. */}
        <div className="flex flex-wrap items-center gap-2">
          <ApplicationActionButtons application={application} />
          <ApplicationActionMenu
            application={application}
            actions={application.actions}
            onDone={() => void load()}
          />
        </div>
      </div>

      {application.action_required && application.action_required_note ? (
        <Card className="border-red-200 bg-red-50/60">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-red-800">Action required</p>
            <p className="mt-0.5 text-sm text-red-700">{application.action_required_note}</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* A. Application information */}
          <SectionCard title="Application Information">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail label="Application ID" value={application.application_code} mono />
              <Detail label="Status" value={application.status_label} />
              <Detail label="Service" value={application.service?.name ?? "—"} />
              <Detail label="Product" value={application.product?.name ?? "—"} />
              <Detail label="Category" value={application.service?.category ?? "—"} />
              <Detail label="Service type" value={application.service?.service_type ?? "—"} />
              <Detail
                label="Applied on"
                value={formatDateTime(application.created_at)}
                icon={CalendarDays}
              />
              <Detail
                label="Last updated"
                value={formatDateTime(application.updated_at)}
                icon={History}
              />
              <Detail label="Submitted on" value={formatDateTime(application.submitted_at)} />
              <Detail label="Completed on" value={formatDateTime(application.completed_at)} />
              <Detail label="Relationship manager" value={application.assigned_rm?.name ?? "—"} />
              <Detail label="Raised by" value={application.created_by ?? "—"} />
            </dl>
          </SectionCard>

          {/* B. Customer information */}
          <SectionCard title="Customer Information">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail label="Name" value={application.customer?.name ?? "—"} icon={User} />
              <Detail
                label="Mobile"
                value={application.customer?.mobile ?? "—"}
                icon={Phone}
              />
              <Detail label="Email" value={application.customer?.email ?? "—"} />
              <Detail label="Customer ID" value={application.customer?.customer_code ?? "—"} />
              <Detail label="State" value={application.customer?.state ?? "—"} />
              <Detail label="District" value={application.customer?.district ?? "—"} />
              <Detail label="PAN" value={application.customer?.pan_number ?? "—"} />
              <Detail label="Address" value={application.customer?.address ?? "—"} />
            </dl>
          </SectionCard>

          {/* C. Application form details */}
          <SectionCard title="Application Form Details">
            {application.responses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No form responses were recorded for this application.
              </p>
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2">
                {application.responses.map((response) => (
                  <Detail
                    key={response.id}
                    label={response.label}
                    value={response.value || "—"}
                  />
                ))}
              </dl>
            )}
            {application.communication_notes ? (
              <div className="mt-4 border-t pt-4">
                <Detail label="Partner notes" value={application.communication_notes} />
              </div>
            ) : null}
          </SectionCard>

          {/* D. Documents */}
          <SectionCard title="Documents">
            {application.documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No documents have been uploaded for this application.
              </p>
            ) : (
              <ul className="divide-y">
                {application.documents.map((document) => (
                  <li
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{document.label ?? document.doc_type}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {document.original_name ?? document.doc_type} ·{" "}
                        {formatDate(document.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={document.status} />
                      <Button asChild variant="outline" size="sm">
                        <a href={document.download_url} target="_blank" rel="noreferrer">
                          <Download className="size-4" aria-hidden />
                          Download
                        </a>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          {/* E. Financial information */}
          <SectionCard title="Financial Information">
            <dl className="space-y-3">
              <Detail
                label="Service charge"
                value={formatINR(financial?.service_charge ?? 0)}
                icon={CircleDollarSign}
              />
              {financial?.show_customer_price ? (
                <Detail label="Customer price" value={formatINR(financial.customer_price ?? 0)} />
              ) : null}

              {commission ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {commission.label}
                  </dt>
                  <dd className="mt-1 text-lg font-semibold">{commission.text ?? "—"}</dd>
                  {commission.basis ? (
                    <p className="mt-1 text-xs text-muted-foreground">{commission.basis}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {commission.verification_note ?? commission.note ??
                      "This is a potential commission, subject to eligibility and verification."}
                  </p>
                  {commission.earned_amount ? (
                    <p className="mt-1 text-xs font-medium text-emerald-700">
                      Credited to your Commission Wallet: {formatINR(commission.earned_amount)}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </dl>
          </SectionCard>

          {/* F. Application timeline */}
          <SectionCard title="Application Timeline">
            {application.timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No status history has been recorded yet.
              </p>
            ) : (
              <ol className="relative space-y-4 border-l pl-5">
                {application.timeline.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[1.6rem] top-1 size-3 rounded-full border-2 border-background bg-primary" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={entry.status} label={entry.status_label} />
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </div>
                    {entry.reason ? (
                      <p className="mt-1 text-sm text-muted-foreground">{entry.reason}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>

          {application.remarks.length > 0 ? (
            <SectionCard title="Remarks">
              <ul className="space-y-3">
                {application.remarks.map((remark) => (
                  <li key={remark.id} className="rounded-lg border p-3">
                    <p className="text-sm">{remark.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(remark.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * One labelled value.
 */
function Detail({
  label,
  value,
  mono,
  icon: Icon,
}: {
  label: string;
  value: string;
  mono?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 text-sm break-words leading-snug",
          mono ? "font-mono text-xs" : "font-medium",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
