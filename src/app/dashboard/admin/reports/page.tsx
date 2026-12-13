"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { api, apiDownload, qs } from "@/lib/api";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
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
import type { ReportPayload, ReportType } from "@/components/dashboard/types";

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: "partners", label: "Partners" },
  { value: "applications", label: "Applications" },
  { value: "service-charges", label: "Service charges" },
  { value: "wallet", label: "Wallet" },
  { value: "commission", label: "Commission" },
  { value: "payouts", label: "Payouts" },
  { value: "disbursements", label: "Disbursements" },
  { value: "rm-workload", label: "RM workload" },
  { value: "agents", label: "Agents" },
  { value: "tickets", label: "Support tickets" },
];

const MONEY_HINTS = ["amount", "charge", "commission", "payout", "total", "value", "wallet"];
const DATE_HINTS = ["date", "created_at", "updated_at", "disbursed"];

function isMoneyColumn(key: string): boolean {
  const lowered = key.toLowerCase();
  return MONEY_HINTS.some((hint) => lowered.includes(hint));
}

function isDateColumn(key: string): boolean {
  const lowered = key.toLowerCase();
  return DATE_HINTS.some((hint) => lowered.includes(hint));
}

function renderCell(key: string, raw: unknown) {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (typeof raw === "number") {
    return isMoneyColumn(key) ? formatINR(raw) : formatNumber(raw);
  }
  if (typeof raw === "boolean") return raw ? "Yes" : "No";
  if (typeof raw === "object") return JSON.stringify(raw);
  const text = String(raw);
  if (isDateColumn(key) && /^\d{4}-\d{2}-\d{2}/.test(text)) return formatDate(text);
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return formatDate(text);
  if (/^-?\d+(\.\d+)?$/.test(text) && isMoneyColumn(key)) return formatINR(Number(text));
  return text;
}

export default function ReportsPage() {
  const [type, setType] = React.useState<ReportType>("applications");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [downloading, setDownloading] = React.useState<string | null>(null);

  const path = `/reports/${type}${qs({ date_from: from || undefined, date_to: to || undefined })}`;
  const report = useResource<ReportPayload>(path);

  const download = async (format: "pdf" | "xlsx") => {
    setDownloading(format);
    try {
      await apiDownload(
        `/reports/${type}/export${qs({
          format,
          date_from: from || undefined,
          date_to: to || undefined,
        })}`,
        `${type}.${format}`,
      );
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(null);
    }
  };

  const columns = report.data?.columns ?? [];
  const rows = report.data?.rows ?? [];
  const totals = report.data?.totals ?? {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Operational reporting with totals and downloadable exports."
        actions={
          <>
            <RefreshButton onClick={() => void report.reload()} pending={report.loading} />
            <Button
              variant="outline"
              onClick={() => void download("pdf")}
              disabled={downloading !== null}
              aria-label="Download report as PDF"
            >
              <Download className="size-4" aria-hidden />
              PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => void download("xlsx")}
              disabled={downloading !== null}
              aria-label="Download report as Excel"
            >
              <Download className="size-4" aria-hidden />
              Excel
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-type">Report</Label>
              <Select value={type} onValueChange={(v) => setType(v as ReportType)}>
                <SelectTrigger id="report-type" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-from">From</Label>
              <Input
                id="report-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-11 text-base"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-to">To</Label>
              <Input
                id="report-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-11 text-base"
              />
            </div>
          </div>

          {report.error ? (
            <ErrorBanner message={report.error} onRetry={() => void report.reload()} />
          ) : report.loading && rows.length === 0 ? (
            <TableSkeleton cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState title="No data for this report" description="Try a different report or date range." />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((col) => (
                      <TableHead key={col.key}>{col.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, index) => (
                    <TableRow key={index}>
                      {columns.map((col) => (
                        <TableCell key={col.key}>{renderCell(col.key, row[col.key])}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {Object.keys(totals).length > 0 ? (
                    <TableRow className="bg-brand-surface font-semibold">
                      {columns.map((col, index) => (
                        <TableCell key={col.key}>
                          {index === 0 ? "Totals" : formatCellForTotals(col.key, totals[col.key])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function formatCellForTotals(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    return isMoneyColumn(key) ? formatINR(value) : formatNumber(value);
  }
  return String(value);
}
