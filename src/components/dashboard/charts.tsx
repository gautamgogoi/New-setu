"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";
import type { ChartPoint } from "@/components/dashboard/types";

export const SERIES_COLORS = [
  "var(--color-brand-navy)",
  "var(--color-brand-blue)",
  "var(--color-brand-orange)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

export function pointLabel(point: ChartPoint): string {
  const candidate =
    point.label ?? point.date ?? point.period ?? point.name ?? point.status ?? "";
  return String(candidate);
}

export function pointValue(point: ChartPoint, keys: string[]): number {
  for (const key of keys) {
    const raw = point[key];
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw === "string" && raw.trim() !== "" && !Number.isNaN(Number(raw))) {
      return Number(raw);
    }
  }
  return 0;
}

export type SeriesRow = { x: string; value: number };

export function toSeries(points: ChartPoint[] | undefined, keys: string[]): SeriesRow[] {
  if (!points) return [];
  return points.map((point) => ({ x: pointLabel(point), value: pointValue(point, keys) }));
}

export function TrendAreaChart({
  data,
  label,
  valueKeys,
  height = 260,
}: {
  data: ChartPoint[] | undefined;
  label: string;
  valueKeys: string[];
  height?: number;
}) {
  const rows = toSeries(data, valueKeys);
  const config: ChartConfig = {
    value: { label, color: "var(--color-brand-blue)" },
  };

  return (
    <ChartContainer config={config} style={{ height }} className="w-full">
      <AreaChart data={rows} margin={{ left: 4, right: 12, top: 8 }}>
        <defs>
          <linearGradient id={`fill-${label.replace(/\s+/g, "-")}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-brand-blue)" stopOpacity={0.6} />
            <stop offset="95%" stopColor="var(--color-brand-blue)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="x" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => formatNumber(v)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(value) => String(value)}
              formatter={(value) => [formatNumber(Number(value)), label]}
            />
          }
        />
        <Area
          dataKey="value"
          type="monotone"
          stroke="var(--color-brand-blue)"
          strokeWidth={2}
          fill={`url(#fill-${label.replace(/\s+/g, "-")})`}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function StatusDonutChart({
  data,
  height = 260,
}: {
  data: ChartPoint[] | undefined;
  height?: number;
}) {
  const rows = React.useMemo(
    () =>
      (data ?? []).map((point, index) => ({
        name: pointLabel(point) || "Unknown",
        value: pointValue(point, ["count", "value", "total", "amount"]),
        fill: SERIES_COLORS[index % SERIES_COLORS.length],
      })),
    [data],
  );

  const config: ChartConfig = React.useMemo(() => {
    const next: ChartConfig = {};
    rows.forEach((row, index) => {
      next[`key-${index}`] = { label: row.name, color: SERIES_COLORS[index % SERIES_COLORS.length] };
    });
    return next;
  }, [rows]);

  if (rows.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
        No status data yet.
      </div>
    );
  }

  return (
    <ChartContainer config={config} style={{ height }} className="w-full">
      <PieChart>
        <ChartTooltip
          content={
            <ChartTooltipContent
              nameKey="name"
              formatter={(value) => [formatNumber(Number(value)), "Applications"]}
            />
          }
        />
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius={52} outerRadius={88} strokeWidth={2}>
          {rows.map((row, index) => (
            <Cell key={`${row.name}-${index}`} fill={row.fill} />
          ))}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
      </PieChart>
    </ChartContainer>
  );
}

export function SimpleBarChart({
  data,
  valueKeys,
  label,
  height = 240,
}: {
  data: ChartPoint[] | undefined;
  valueKeys: string[];
  label: string;
  height?: number;
}) {
  const rows = toSeries(data, valueKeys);
  const config: ChartConfig = { value: { label, color: "var(--color-brand-navy)" } };

  return (
    <ChartContainer config={config} style={{ height }} className="w-full">
      <BarChart data={rows} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="x" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => formatNumber(v)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent formatter={(value) => [formatNumber(Number(value)), label]} />
          }
        />
        <Bar dataKey="value" fill="var(--color-brand-navy)" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
