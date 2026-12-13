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
  SectionCard,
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
import type { ReportPayload } from "@/components/dashboard/types";

type ReportCatalogEntry = { type: string; title: string };

const MONEY_HINTS = ["amount", "charge", "commission", "payout", "total", "value", "wallet", "price"];
const DATE_HINTS = ["date", "created_at", "updated_at", "credited", "disbursed"];

function isMoneyColumn(key: string): boolean {
  const lowered = key.toLowerCase();
  return MONEY_HINTS.some((hint) => lowered.includes(hint));
}

function isDateColumn(key: string): boolean {
  const lowered = key.toLowerCase();
  return DATE_HINTS.some((hint) => lowered.includes(hint));
}

function renderCell(key: string, raw: unknown): React.ReactNode {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (typeof raw === "number") {
    return isMoneyColumn(key) ? formatINR(raw) : formatNumber(raw);
  }
  if (typeof raw === "boolean") return raw ? "Yes" : "No";
  if (typeof raw === "object") return JSON.stringify(raw);

  const text = String(raw);

  if (isDateColumn(key) && /^\d{4}-\d{2}-\d{2}/.test(text)) return formatDate(text);
  if (/^-?\d+(\.\d+)?$/.test(text) && isMoneyColumn(key)) return formatINR(Number(text));

  return text;
}

export default function PartnerReportsPage() {
  const catalog = useResource<{ data: ReportCatalogEntry[] }>("/reports");
  const [type, setType] = React.useState<string>("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [downloading, setDownloading] = React.useState<string | null>(null);

  const entries = catalog.data?.data ?? [];

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!type && entries.length) setType(entries[0].type);
    });
  }, [entries, type]);

  const path = React.useMemo(
    () => (type ? `/reports/${type}${qs({ date_from: from || undefined, date_to: to || undefined })}` : null),
    [type, from, to],
  );

  const report = useResource<ReportPayload>(path);

  const columns = report.data?.columns ?? [];
  const rows = report.data?.rows ?? [];
  const totals = report.data?.totals ?? {};

  const download = async (format: "pdf" | "xlsx") => {
    if (!type) return;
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Downloads"
        description="Every report is generated live from the ledger and already scoped to your centre."
        actions={
          <>
            <RefreshButton onClick={() => void report.reload()} pending={report.loading} />
            <Button
              variant="outline"
              onClick={() => void download("pdf")}
              disabled={downloading !== null || !type}
              aria-label="Download report as PDF"
            >
              <Download className="size-4" aria-hidden />
              PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => void download("xlsx")}
              disabled={downloading !== null || !type}
              aria-label="Download report as Excel"
            >
              <Download className="size-4" aria-hidden />
              Excel
            </Button>
          </>
        }
      />

      {catalog.error ? (
        <ErrorBanner message={catalog.error} onRetry={() => void catalog.reload()} />
      ) : null}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="report-type">Report</Label>
            {catalog.loading && entries.length === 0 ? (
              <div className="h-11 animate-pulse rounded-md bg-muted" />
            ) : (
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="report-type" className="h-11 w-full">
                  <SelectValue placeholder="Choose a report" />
                </SelectTrigger>
                <SelectContent>
                  {entries.map((entry) => (
                    <SelectItem key={entry.type} value={entry.type}>
                      {entry.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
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
        </CardContent>
      </Card>

      {report.error ? (
        <ErrorBanner message={report.error} onRetry={() => void report.reload()} />
      ) : null}

      <SectionCard
        title="Report"
        description="Totals are calculated by the reporting engine from the same records shown below."
      >
        {report.loading && !report.data ? (
          <TableSkeleton rows={6} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No records for this report"
            description="Try a different report or widen the date range."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.key}>{column.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={index}>
                    {columns.map((column) => (
                      <TableCell key={column.key}>{renderCell(column.key, row[column.key])}</TableCell>
                    ))}
                  </TableRow>
                ))}
                {Object.keys(totals).length > 0 ? (
                  <TableRow className="bg-brand-surface font-semibold">
                    {columns.map((column, index) => (
                      <TableCell key={column.key}>
                        {index === 0 ? "Totals" : renderCell(column.key, totals[column.key])}
                      </TableCell>
                    ))}
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </div>
  );
}
