"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, Wallet } from "lucide-react";

import { formatDateTime, formatINR } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
} from "@/components/dashboard/shared";
import type { FaRegistration } from "@/components/dashboard/field-agent-types";

const TIMELINE = [
  { key: "DRAFT", label: "Application created", hint: "You submitted the centre details." },
  {
    key: "PAYMENT_PENDING",
    label: "Application fee due",
    hint: "The centre owner pays the ₹2,000 fee at the gateway.",
  },
  {
    key: "UNDER_REVIEW",
    label: "Payment verified, under review",
    hint: "The admin is verifying the KYC and the centre details.",
  },
  {
    key: "APPROVED",
    label: "Approved",
    hint: "The Partner ID is generated and the wallet is credited.",
  },
] as const;

const ORDER = ["DRAFT", "PAYMENT_PENDING", "UNDER_REVIEW", "APPROVED"] as const;

export default function ApprovalStatusPage() {
  const [page, setPage] = React.useState(1);

  const registrations = useCollection<FaRegistration>(
    `/field-agent/registrations?per_page=20&page=${page}`,
  );

  const rows = registrations.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centre approval status"
        description="Track every application from the first draft to the approved centre and the credited wallet."
        actions={
          <RefreshButton
            onClick={() => void registrations.reload()}
            pending={registrations.loading}
          />
        }
      />

      {registrations.error ? (
        <ErrorBanner message={registrations.error} onRetry={() => void registrations.reload()} />
      ) : null}

      {registrations.loading && rows.length === 0 ? (
        <TableSkeleton cols={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Onboard a centre to start tracking the approval status."
          action={
            <Button asChild size="sm">
              <Link href="/dashboard/field-agent/onboard">Onboard a centre</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {rows.map((registration) => (
            <Card key={registration.id}>
              <CardHeader className="px-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{registration.centre_name}</CardTitle>
                    <CardDescription>
                      {registration.registration_id} · {registration.owner_name} ·{" "}
                      {registration.district}, {registration.state}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={registration.status} />
                    <StatusBadge status={registration.payment_status} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 sm:px-6">
                <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  {TIMELINE.map((stage) => {
                    const currentIndex = ORDER.indexOf(
                      registration.status as (typeof ORDER)[number],
                    );
                    const stageIndex = ORDER.indexOf(stage.key);
                    const rejected = registration.status === "REJECTED";
                    const done = !rejected && currentIndex >= stageIndex && currentIndex !== -1;

                    return (
                      <li key={stage.key} className="flex gap-2">
                        <span className="mt-0.5">
                          {done ? (
                            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                          ) : (
                            <Clock className="size-4 text-muted-foreground" aria-hidden />
                          )}
                        </span>
                        <span>
                          <span className="block text-sm font-medium">{stage.label}</span>
                          <span className="block text-xs text-muted-foreground">{stage.hint}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {registration.status === "REJECTED" ? (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <div>
                      <p className="font-medium">The application was rejected</p>
                      <p className="mt-0.5">{registration.rejection_reason}</p>
                      <p className="mt-1 text-xs">
                        No wallet credit was made. A refund can be requested for the application fee.
                      </p>
                    </div>
                  </div>
                ) : null}

                {registration.additional_info_requested ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <div>
                      <p className="font-medium">More information is required</p>
                      <p className="mt-0.5">{registration.additional_info_requested}</p>
                    </div>
                  </div>
                ) : null}

                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted-foreground">Application fee</dt>
                    <dd className="font-medium">{formatINR(registration.application_fee)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Payment reference</dt>
                    <dd className="font-medium break-all">
                      {registration.payment_reference ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Partner ID</dt>
                    <dd className="font-medium">{registration.partner_code ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Wallet credit</dt>
                    <dd>
                      <StatusBadge status={registration.wallet_credit_status} />
                    </dd>
                  </div>
                </dl>

                {registration.wallet_credited_at ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-700">
                    <Wallet className="size-4" aria-hidden />
                    The application fee was credited to the partner&apos;s Main Wallet on{" "}
                    {formatDateTime(registration.wallet_credited_at)}.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}

          <SectionCard title="All applications" description="The complete list.">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centre</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Wallet</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((registration) => (
                    <TableRow key={registration.id}>
                      <TableCell className="font-medium">{registration.centre_name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {registration.registration_id}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={registration.status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={registration.payment_status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={registration.wallet_credit_status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={registrations.data?.meta.current_page ?? 1}
                lastPage={registrations.data?.meta.last_page ?? 1}
                total={registrations.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
