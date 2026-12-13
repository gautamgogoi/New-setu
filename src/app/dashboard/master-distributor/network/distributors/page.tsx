"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
import type { MdDistributor } from "@/components/dashboard/master-distributor-types";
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

export default function MasterDistributorDistributorsPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");

  const [rows, setRows] = React.useState<MdDistributor[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDistributor.distributors({ search, status });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load distributors.");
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
      partners: list.reduce((sum, row) => sum + (row.retail_partners ?? 0), 0),
      applications: list.reduce((sum, row) => sum + (row.applications ?? 0), 0),
      commission: list.reduce((sum, row) => sum + Number(row.commission_earnings ?? 0), 0),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="All Distributors"
        description="Distributors working under your master distributor account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Distributors" value={totals.count} />
        <StatCard label="Retail partners" value={totals.partners} />
        <StatCard label="Applications" value={totals.applications} />
        <StatCard label="Commission earnings" value={money(totals.commission.toFixed(2))} />
      </div>

      <SectionCard
        title="Distributor directory"
        description="Search by name, code, mobile or email."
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
              <option value="suspended">Suspended</option>
            </select>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search distributors…"
              id="md-distributor-search"
            />
          </div>
        }
      >
        {error ? (
          <ErrorBanner message={error} onRetry={() => void load()} />
        ) : loading && !rows ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No distributors"
            description="Onboard a distributor to start building your network."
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
                  <TableHead>Retail partners</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead>Transactions</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.business_name ?? row.name ?? "Unnamed"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.distributor_code ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.owner_name ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {[row.state, row.district].filter(Boolean).join(", ") || "—"}
                    </TableCell>
                    <TableCell>{row.retail_partners}</TableCell>
                    <TableCell>{row.applications}</TableCell>
                    <MoneyCell value={row.transactions} />
                    <MoneyCell value={row.commission_earnings} />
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
        <SectionCard title="Registration dates" description="When each distributor joined.">
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Distributor</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Registered on</TableHead>
                  <TableHead>Contact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.business_name ?? row.name ?? "Unnamed"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.distributor_code ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(row.registration_date)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {row.mobile ?? "—"}
                      {row.email ? (
                        <span className="block text-xs text-muted-foreground">{row.email}</span>
                      ) : null}
                    </TableCell>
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
