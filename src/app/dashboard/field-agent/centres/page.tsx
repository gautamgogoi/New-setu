"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, PlusCircle } from "lucide-react";

import { formatDate, formatINR } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
  RefreshButton,
  SearchInput,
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

export default function MyCentresPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);

  const query = new URLSearchParams({ per_page: "20", page: String(page) });
  if (search.trim()) query.set("search", search.trim());
  if (status) query.set("status", status);

  const centres = useCollection<FaRegistration>(`/field-agent/registrations?${query.toString()}`);
  const rows = centres.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My onboarded centres"
        description="Every retail centre you have registered, with the current application status."
        actions={
          <>
            <RefreshButton onClick={() => void centres.reload()} pending={centres.loading} />
            <Button asChild>
              <Link href="/dashboard/field-agent/onboard">
                <PlusCircle className="size-4" aria-hidden />
                Onboard new centre
              </Link>
            </Button>
          </>
        }
      />

      <SectionCard title="Centres" description="Search by centre name, owner or application number.">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search centres…"
          />
          <div className="flex flex-wrap gap-2">
            {[
              { value: "", label: "All" },
              { value: "DRAFT", label: "Draft" },
              { value: "PAYMENT_PENDING", label: "Payment pending" },
              { value: "UNDER_REVIEW", label: "Under review" },
              { value: "APPROVED", label: "Approved" },
              { value: "REJECTED", label: "Rejected" },
            ].map((option) => (
              <Button
                key={option.value || "all"}
                size="sm"
                variant={status === option.value ? "default" : "outline"}
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        {centres.error ? (
          <ErrorBanner message={centres.error} onRetry={() => void centres.reload()} />
        ) : centres.loading && rows.length === 0 ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No centres found"
            description="Onboard your first centre to start earning incentives."
            action={
              <Button asChild size="sm">
                <Link href="/dashboard/field-agent/onboard">Onboard a centre</Link>
              </Button>
            }
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centre</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead>Registered</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((centre) => (
                    <TableRow key={centre.id}>
                      <TableCell>
                        <p className="font-medium">{centre.centre_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {centre.owner_name} · {centre.owner_mobile}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {centre.registration_id}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {[centre.district, centre.state].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={centre.status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={centre.payment_status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={centre.wallet_credit_status} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(centre.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={centres.data?.meta.current_page ?? 1}
                lastPage={centres.data?.meta.last_page ?? 1}
                total={centres.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SectionCard title="Application fee" description="What the centre owner pays.">
          <p className="text-2xl font-semibold">{formatINR(2000)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Credited 100% to the approved partner&apos;s Main Wallet. Never to the field agent.
          </p>
        </SectionCard>
        <SectionCard title="Your centres" description="Total centres registered by you.">
          <p className="text-2xl font-semibold">{centres.data?.meta.total ?? 0}</p>
        </SectionCard>
        <SectionCard title="Where to go next" description="Approval tracking and earnings.">
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/field-agent/approval-status">Approval status</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/field-agent/incentives">
                <Building2 className="size-4" aria-hidden />
                Incentives
              </Link>
            </Button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
