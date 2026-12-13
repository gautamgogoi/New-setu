"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { apiDownload, qs } from "@/lib/api";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

/**
 * A date-ranged statement backed by the real report engine.
 *
 * The report builder scopes every report to the signed-in partner, so a
 * partner can only ever download their own statement.
 */
export default function PartnerStatement({
  reportType,
  title,
  description,
  emptyTitle,
  emptyDescription,
}: {
  reportType: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [downloading, setDownloading] = React.useState<string | null>(null);

  const path = React.useMemo(
    () => `/reports/${reportType}${qs({ date_from: from || undefined, date_to: to || undefined })}`,
    [reportType, from, to],
  );

  const report = useResource<ReportPayload>(path);

  const columns = report.data?.columns ?? [];
  const rows = report.data?.rows ?? [];
  const totals = report.data?.totals ?? {};

  const download = async (format: "pdf" | "xlsx") => {
    setDownloading(format);
    try {
      await apiDownload(
        `/reports/${reportType}/export${qs({
          format,
          date_from: from || undefined,
          date_to: to || undefined,
        })}`,
        `${reportType}.${format}`,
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
        title={title}
        description={description}
        actions={
          <>
            <RefreshButton onClick={() => void report.reload()} pending={report.loading} />
            <Button
              variant="outline"
              onClick={() => void download("pdf")}
              disabled={downloading !== null}
            >
              <Download className="size-4" aria-hidden />
              PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => void download("xlsx")}
              disabled={downloading !== null}
            >
              <Download className="size-4" aria-hidden />
              Excel
            </Button>
          </>
        }
      />

      {report.error ? (
        <ErrorBanner message={report.error} onRetry={() => void report.reload()} />
      ) : null}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-lg">
          <div className="flex flex-col gap-2">
            <Label htmlFor="stmt-from">From</Label>
            <Input
              id="stmt-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="stmt-to">To</Label>
            <Input
              id="stmt-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 text-base"
            />
          </div>
        </CardContent>
      </Card>

      <SectionCard
        title="Statement"
        description="Every figure is taken from the live ledger and already scoped to your centre."
      >
        {report.loading && !report.data ? (
          <TableSkeleton rows={6} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <div className="space-y-4">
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
                          {index === 0
                            ? "Totals"
                            : renderCell(column.key, totals[column.key])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </TableWrap>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
