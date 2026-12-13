"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import type {
  Application,
  CommissionSummary,
  Customer,
  WalletPayload,
} from "@/components/dashboard/types";
import type { WalletStatementPayload } from "@/components/dashboard/partner-types";

export default function PartnerDashboardPage() {
  const router = useRouter();
  const wallet = useResource<WalletPayload>("/wallet");
  const commission = useResource<CommissionSummary>("/commission/summary");
  const applications = useResource<Paginated<Application>>(`/applications${qs({ per_page: 8 })}`);
  const customers = useResource<Paginated<Customer>>(`/customers${qs({ per_page: 5 })}`);

  const [statementFrom, setStatementFrom] = React.useState("");
  const [statementTo, setStatementTo] = React.useState("");
  const [ticketSubject, setTicketSubject] = React.useState("");
  const [ticketMessage, setTicketMessage] = React.useState("");
  const [raisingTicket, setRaisingTicket] = React.useState(false);
  const [ticketError, setTicketError] = React.useState<string | null>(null);

  const statement = useResource<WalletStatementPayload>(
    `/wallet/statement${qs({ from: statementFrom, to: statementTo })}`,
  );

  const apps = applications.data?.data ?? [];
  const counts = React.useMemo(() => {
    const base = { total: 0, new: 0, pending: 0, approved: 0, rejected: 0, completed: 0 };
    apps.forEach((app) => {
      base.total += 1;
      const status = (app.status ?? "").toUpperCase();
      if (status === "NEW") base.new += 1;
      if (["PENDING", "UNDER_REVIEW", "IN_PROCESS", "DOCUMENT_REQUIRED"].includes(status))
        base.pending += 1;
      if (["APPROVED", "DISBURSED"].includes(status)) base.approved += 1;
      if (status === "REJECTED") base.rejected += 1;
      if (status === "COMPLETED") base.completed += 1;
    });
    return base;
  }, [apps]);

  const raiseTicket = async () => {
    setRaisingTicket(true);
    setTicketError(null);
    try {
      await api("/tickets", {
        method: "POST",
        body: {
          subject: ticketSubject.trim(),
          description: ticketMessage.trim(),
          category: "PARTNER_SUPPORT",
          priority: "medium",
        },
      });
      toast.success("Support ticket raised");
      setTicketSubject("");
      setTicketMessage("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not raise the ticket";
      setTicketError(message);
      toast.error(message);
    } finally {
      setRaisingTicket(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partner overview"
        description="Applications, wallet balance and commission earned."
        actions={
          <>
            <RefreshButton onClick={() => void applications.reload()} pending={applications.loading} />
            <Button onClick={() => router.push("/dashboard/partner/new-application")}>
              <Plus className="size-4" aria-hidden />
              New application
            </Button>
          </>
        }
      />

      {wallet.error ? (
        <ErrorBanner message={wallet.error} onRetry={() => void wallet.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total applications" value={counts.total} icon={Plus} />
        <StatCard label="New" value={counts.new} />
        <StatCard label="Pending" value={counts.pending} />
        <StatCard label="Approved" value={counts.approved} />
        <StatCard label="Rejected" value={counts.rejected} />
        <StatCard label="Completed" value={counts.completed} />
        <StatCard
          label="Wallet balance"
          value={formatINR(wallet.data?.balance ?? 0)}
          icon={Wallet}
        />
        <StatCard
          label="Commission pending"
          value={formatINR(commission.data?.pending ?? 0)}
          icon={CreditCard}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          id="applications"
          title="Recent applications"
          description="Your latest submissions and their progress."
          actions={
            <Button variant="outline" size="sm" onClick={() => router.push("/dashboard/partner#applications")}>
              View all
            </Button>
          }
        >
          {applications.error ? (
            <ErrorBanner message={applications.error} onRetry={() => void applications.reload()} />
          ) : applications.loading && apps.length === 0 ? (
            <TableSkeleton cols={4} />
          ) : apps.length === 0 ? (
            <EmptyState
              title="No applications yet"
              description="Start your first application to begin earning commission."
              action={
                <Button onClick={() => router.push("/dashboard/partner/new-application")}>
                  <Plus className="size-4" aria-hidden />
                  New application
                </Button>
              }
            />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Application</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apps.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell className="font-mono text-xs">
                        {app.application_code ?? `#${app.id}`}
                      </TableCell>
                      <TableCell>{app.customer?.name ?? app.customer_name ?? "—"}</TableCell>
                      <TableCell>{formatINR(app.loan_amount ?? 0)}</TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard
            id="wallet"
            title="Wallet"
            description="Recharge your service-charge wallet."
            actions={
              <Button asChild size="sm">
                <Link href="/dashboard/partner/wallet/add-money">
                  <Plus className="size-4" aria-hidden />
                  Add money
                </Link>
              </Button>
            }
          >
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Balance</dt>
                <dd className="text-lg font-semibold">{formatINR(wallet.data?.balance ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Available</dt>
                <dd className="font-medium">{formatINR(wallet.data?.available ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Pending</dt>
                <dd className="font-medium">{formatINR(wallet.data?.pending ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Commission credited</dt>
                <dd className="font-medium">
                  {formatINR(wallet.data?.total_credited_commission ?? 0)}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard id="commission" title="Commission" description="Earnings lifecycle.">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Generated</dt>
                <dd className="font-medium">{formatINR(commission.data?.generated ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Pending</dt>
                <dd className="font-medium">{formatINR(commission.data?.pending ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Approved</dt>
                <dd className="font-medium">{formatINR(commission.data?.approved ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Paid out</dt>
                <dd className="font-medium">{formatINR(commission.data?.paid_out ?? 0)}</dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard id="statements" title="Statements" description="Wallet statement for a date range.">
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="stmt-from">From</Label>
                  <Input
                    id="stmt-from"
                    type="date"
                    value={statementFrom}
                    onChange={(e) => setStatementFrom(e.target.value)}
                    className="h-11 text-base"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="stmt-to">To</Label>
                  <Input
                    id="stmt-to"
                    type="date"
                    value={statementTo}
                    onChange={(e) => setStatementTo(e.target.value)}
                    className="h-11 text-base"
                  />
                </div>
              </div>
              <div>
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() => void statement.reload()}
                  disabled={statement.loading}
                >
                  {statement.loading ? "Loading…" : "Load statement"}
                </Button>
              </div>
              {statement.error ? <InlineError message={statement.error} /> : null}
              {statement.data?.rows?.length ? (
                <ul className="space-y-2">
                  {statement.data.rows.slice(0, 10).map((row, index) => (
                    <li
                      key={String(row.transaction_no ?? index)}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm">{row.description ?? "Transaction"}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(row.date)}</p>
                      </div>
                      <p className="text-sm font-semibold">{formatINR(row.amount ?? 0)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard id="support" title="Support" description="Raise a ticket for the support team.">
            <div className="flex flex-col gap-3">
              <Field label="Subject" htmlFor="ticket-subject" required>
                <Input
                  id="ticket-subject"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  className="h-11 text-base"
                />
              </Field>
              <Field label="Message" htmlFor="ticket-message" required>
                <Textarea
                  id="ticket-message"
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  className="min-h-24 text-base"
                />
              </Field>
              {ticketError ? <InlineError message={ticketError} /> : null}
              <div>
                <Button
                  onClick={() => void raiseTicket()}
                  disabled={raisingTicket || !ticketSubject.trim() || !ticketMessage.trim()}
                >
                  {raisingTicket ? "Submitting…" : "Raise ticket"}
                </Button>
              </div>
            </div>
          </SectionCard>

          <SectionCard id="customers" title="Recent customers" description="Applicants added recently.">
            {customers.loading ? (
              <TableSkeleton rows={3} cols={1} />
            ) : (customers.data?.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No customers yet.</p>
            ) : (
              <ul className="space-y-2">
                {customers.data?.data.map((customer) => (
                  <li key={customer.id} className="rounded-lg border p-3">
                    <p className="text-sm font-medium">{customer.name ?? "Unnamed"}</p>
                    <p className="text-xs text-muted-foreground">
                      {customer.mobile ?? customer.email ?? "—"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Need help? Raise a support ticket from the Support link in the navigation menu.
        </CardContent>
      </Card>
    </div>
  );
}
