"use client";

import * as React from "react";
import { CheckCircle2, Play } from "lucide-react";
import { toast } from "sonner";

import { api, qs } from "@/lib/api";
import type { SeoAuditSummary } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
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
  useAction,
  useResource,
} from "@/components/dashboard/shared";

const SEVERITIES = [
  { value: "error", label: "Error" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Info" },
];

export default function SeoAuditPage() {
  const [severity, setSeverity] = React.useState("ALL");
  const [issue, setIssue] = React.useState("");
  const [resolving, setResolving] = React.useState<number | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/audit/findings${qs({
    severity: severity === "ALL" ? "" : severity,
    issue: issue.trim(),
  })}`;

  const list = useResource<SeoAuditSummary>(path);
  const summary = list.data;
  const items = summary?.items ?? [];

  const runAudit = React.useCallback(async () => {
    const result = await run(() =>
      api<{ data: { total: number; issues: Record<string, unknown[]>; ran_at: string } }>("/seo/audit/run", {
        method: "POST",
      }),
    );
    if (result !== undefined) {
      toast.success(`Audit finished. ${result.data.total} issues found.`);
      await list.reload();
    }
  }, [run, list]);

  const resolve = React.useCallback(async () => {
    if (resolving === null) return;
    const result = await run(() => api(`/seo/audit/findings/${resolving}/resolve`, { method: "POST" }));
    if (result !== undefined) {
      setResolving(null);
      toast.success("Finding marked as resolved.");
      await list.reload();
    }
  }, [resolving, run, list]);

  const bySeverity = summary?.by_severity ?? {};
  const byIssue = summary?.by_issue ?? {};

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SEO Audit"
        description="The audit reads the real published content and reports what is missing. It never states a ranking, a score against a competitor or a traffic figure."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={() => void runAudit()} disabled={pending}>
              <Play className="size-4" aria-hidden="true" />
              {pending ? "Running…" : "Run the audit"}
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open findings" value={summary?.total ?? 0} />
        <StatCard label="Errors" value={bySeverity.error ?? 0} />
        <StatCard label="Warnings" value={bySeverity.warning ?? 0} />
        <StatCard label="Information" value={bySeverity.info ?? 0} />
      </div>

      {Object.keys(byIssue).length > 0 ? (
        <SectionCard title="Findings by check" description="How many times each check reported something.">
          <div className="flex flex-wrap gap-2">
            {Object.entries(byIssue).map(([key, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setIssue((current) => (current === key ? "" : key))}
                className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border px-3 text-sm transition-colors hover:bg-brand-surface"
                aria-pressed={issue === key}
              >
                <span className="text-muted-foreground">{key.replace(/_/g, " ")}</span>
                <span className="font-medium">{count}</span>
              </button>
            ))}
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        title="Findings"
        description="The newest finding first. A resolved finding stays in the log as a record."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSeverity((current) => (current === "ALL" ? "error" : current === "error" ? "warning" : "ALL"));
              }}
            >
              {severity === "ALL" ? "Every severity" : SEVERITIES.find((item) => item.value === severity)?.label}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={5} />
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing to report"
              description="Run the audit to read the published content and list what is missing."
              action={
                <Button onClick={() => void runAudit()} disabled={pending}>
                  <Play className="size-4" aria-hidden="true" />
                  Run the audit
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Check</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Page</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.issue.replace(/_/g, " ")}</TableCell>
                    <TableCell>
                      <StatusBadge status={item.severity} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{item.path ?? "—"}</TableCell>
                    <TableCell className="max-w-[320px]">{item.message ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setResolving(item.id)}
                        aria-label={`Mark the ${item.issue.replace(/_/g, " ")} finding as resolved`}
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        Resolve
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableWrap>
      </SectionCard>

      <ConfirmDialog
        open={resolving !== null}
        onOpenChange={(open) => !open && setResolving(null)}
        title="Mark this finding as resolved?"
        description="The finding stays in the log as a record. Fixing the underlying content is what actually resolves it."
        confirmLabel="Mark as resolved"
        pending={pending}
        onConfirm={() => void resolve()}
      />
    </div>
  );
}
