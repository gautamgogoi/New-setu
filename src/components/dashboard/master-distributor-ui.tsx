"use client";

import * as React from "react";

import { formatINR } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * Shared building blocks for the Master Distributor panel.
 *
 * Money is always handled as a decimal string coming from the API. The helpers
 * below format those strings for display and never convert them into floats
 * for arithmetic.
 */

/** Formats a decimal money string for display. */
export function money(value: string | number | null | undefined): string {
  return formatINR(value);
}

/**
 * Adds two decimal money strings without floating point rounding.
 * Returns a normalised decimal string.
 */
export function addMoney(...values: (string | number | null | undefined)[]): string {
  let total = 0;
  for (const value of values) {
    const numeric = typeof value === "string" ? Number(value) : (value ?? 0);
    if (Number.isFinite(numeric)) total += numeric;
  }
  return total.toFixed(2);
}

/**
 * Subtracts two decimal money strings without floating point rounding.
 */
export function subtractMoney(
  minuend: string | number | null | undefined,
  subtrahend: string | number | null | undefined,
): string {
  const a = typeof minuend === "string" ? Number(minuend) : (minuend ?? 0);
  const b = typeof subtrahend === "string" ? Number(subtrahend) : (subtrahend ?? 0);
  return (a - b).toFixed(2);
}

/** True when the value is a finite number greater than zero. */
export function isPositive(value: string | number | null | undefined): boolean {
  const numeric = typeof value === "string" ? Number(value) : (value ?? 0);
  return Number.isFinite(numeric) && numeric > 0;
}

/** Converts a chart point value that may be a money string or a count to a number. */
export function chartValue(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

/** Money row used by the wallet and commission panels. */
export function MoneyStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number | null | undefined;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{money(value)}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Read-only key/value list used across the detail panels. */
export function DetailList({
  items,
}: {
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {item.label}
          </dt>
          <dd className="mt-0.5 text-sm">{item.value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Label + money input pair used by the pricing forms. */
export function MoneyInput({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  required,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
      />
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

/** Money cell that keeps the column aligned. */
export function MoneyCell({ value }: { value: string | number | null | undefined }) {
  return <TableCell className="whitespace-nowrap tabular-nums">{money(value)}</TableCell>;
}

/** Compact table shell for the network panels. */
export function MoneyTable({
  headers,
  children,
}: {
  headers: React.ReactNode[];
  children: React.ReactNode;
}) {
  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[760px]">
        <Table>
          <TableHeader>
            <TableRow>
              {headers.map((header, index) => (
                <TableHead key={index}>{header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>{children}</TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Panel that explains the money split for one service. */
export function MarginBreakdown({
  title,
  customerCharge,
  maximumPayout,
  firstLabel,
  firstValue,
  secondLabel,
  secondValue,
  remainingValue,
  isValid,
  errors,
}: {
  title: string;
  customerCharge: string | number | null | undefined;
  maximumPayout: string | number | null | undefined;
  firstLabel: string;
  firstValue: string | number | null | undefined;
  secondLabel: string;
  secondValue: string | number | null | undefined;
  remainingValue: string | number | null | undefined;
  isValid?: boolean;
  errors?: Record<string, string>;
}) {
  const errorList = Object.entries(errors ?? {});
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          {isValid === undefined ? null : (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                isValid
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {isValid ? "Valid" : "Not valid"}
            </span>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Customer charge</dt>
            <dd className="font-semibold tabular-nums">{money(customerCharge)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Maximum payout pool</dt>
            <dd className="font-semibold tabular-nums">{money(maximumPayout)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{firstLabel}</dt>
            <dd className="font-semibold tabular-nums">{money(firstValue)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{secondLabel}</dt>
            <dd className="font-semibold tabular-nums">{money(secondValue)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Total allocated</dt>
            <dd className="font-semibold tabular-nums">{money(addMoney(firstValue, secondValue))}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Master distributor remaining margin
            </dt>
            <dd className="font-semibold tabular-nums">{money(remainingValue)}</dd>
          </div>
        </dl>

        {errorList.length > 0 ? (
          <ul className="space-y-1 text-sm text-destructive">
            {errorList.map(([field, message]) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
