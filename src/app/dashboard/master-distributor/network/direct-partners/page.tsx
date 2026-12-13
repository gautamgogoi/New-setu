"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
import type { MdDirectPartner } from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SearchInput,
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
} from "@/components/dashboard/shared";
import { formatDate } from "@/lib/format";

export default function MasterDistributorDirectPartnersPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");

  const [rows, setRows] = React.useState<MdDirectPartner[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDistributor.directPartners({ search, status });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load direct retail partners.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  React.useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    return {
      count: list.length,
      applications: list.reduce((sum, row) => sum + (row.applications ?? 0), 0),
      earnings: list.reduce((sum, row) => sum + Number(row.earnings ?? 0), 0),
      transactions: list.reduce((sum, row) => sum + Number(row.transactions ?? 0), 0),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Direct Retail Partners"
        description="Retail partners who work directly for your master distributor account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Direct partners" value={totals.count} />
        <StatCard label="Applications" value={totals.applications} />
        <StatCard label="Transactions" value={money(totals.transactions.toFixed(2))} />
        <StatCard label="Earnings" value={money(totals.earnings.toFixed(2))} />
      </div>

      <SectionCard
        title="Direct partner directory"
        description="Search by business name, code, owner or mobile."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending</option>
            </select>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search partners…"
              id="md-partner-search"
            />
          </div>
        }
      >
        {error ? (
          <ErrorBanner message={error} onRetry={() => void load()} />
        ) : loading && !rows ? (
          <TableSkeleton rows={6} cols={7} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No direct retail partners"
            description="Onboard a direct retail partner to sell services under your account."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead>Transactions</TableHead>
                  <TableHead>Earnings</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.business_name ?? "Unnamed"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.partner_code ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.owner_name ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {[row.state, row.district].filter(Boolean).join(", ") || "—"}
                    </TableCell>
                    <TableCell>{row.applications}</TableCell>
                    <MoneyCell value={row.transactions} />
                    <MoneyCell value={row.earnings} />
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      {rows && rows.length > 0 ? (
        <SectionCard title="Partner details" description="Registration and contact information.">
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Partner</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Registered on</TableHead>
                  <TableHead>Contact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.business_name ?? "Unnamed"}</TableCell>
                    <TableCell className="font-mono text-xs">{row.partner_code ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(row.registration_date)}
                    </TableCell>
                    <TableCell className="text-sm">{row.mobile ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        </SectionCard>
      ) : null}
    </div>
  );
}
