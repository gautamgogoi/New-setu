"use client";

import * as React from "react";
import { LockKeyhole } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type { MdLoginHistoryRow } from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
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
  errorMessage,
} from "@/components/dashboard/shared";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorLoginHistoryPage() {
  const [rows, setRows] = React.useState<MdLoginHistoryRow[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.loginHistory());
    } catch (err) {
      setError(errorMessage(err, "Could not load the login history."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const failed = React.useMemo(
    () => (rows ?? []).filter((row) => (row.status ?? "").toLowerCase() !== "success").length,
    [rows],
  );

  const devices = React.useMemo(
    () => new Set((rows ?? []).map((row) => row.device).filter(Boolean)).size,
    [rows],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Login History"
        description="Every sign-in attempt recorded against your master distributor account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Sign-in attempts" value={rows?.length ?? 0} icon={LockKeyhole} />
        <StatCard label="Failed attempts" value={failed} />
        <StatCard label="Devices seen" value={devices} />
      </div>

      <SectionCard title="Sign-in activity" description="Newest first.">
        {loading && !rows ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No sign-in history"
            description="Your sign-in attempts appear here the first time you log in."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Identifier</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="text-sm">{row.identifier ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{row.ip_address ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.device ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="max-w-xs text-sm text-muted-foreground">
                      <span className="line-clamp-1">{row.remarks ?? "—"}</span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.logged_in_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <p className="text-xs text-muted-foreground">
        If you see a sign-in you do not recognise, change your password and contact the support desk.
      </p>
    </div>
  );
}
