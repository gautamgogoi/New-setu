"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
import type { MdPayoutLimit } from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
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

export default function MasterDistributorChargesPage() {
  const limits = useResource<MdPayoutLimit[]>("/master-distributor/pricing/limits");

  const rows = limits.data ?? [];

  const totals = React.useMemo(() => {
    const pool = rows.reduce((sum, row) => sum + Number(row.maximum_master_distributor_payout ?? 0), 0);
    const minimum = rows.reduce((sum, row) => sum + Number(row.minimum_customer_charge ?? 0), 0);
    const downstream = rows.reduce(
      (sum, row) => sum + Number(row.maximum_downstream_allocation ?? 0),
      0,
    );
    return {
      pool: pool.toFixed(2),
      minimum: minimum.toFixed(2),
      downstream: downstream.toFixed(2),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service-wise Charges"
        description="The charge and payout limits the admin has configured for each service."
        actions={<RefreshButton onClick={() => void limits.reload()} pending={limits.loading} />}
      />

      {limits.error ? (
        <ErrorBanner message={limits.error} onRetry={() => void limits.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Services configured" value={rows.length} />
        <StatCard label="Total minimum customer charge" value={money(totals.minimum)} />
        <StatCard label="Total downstream allocation" value={money(totals.downstream)} />
      </div>

      <SectionCard
        title="Charge configuration"
        description="Maximum master distributor payout is the pool, not an amount added on top of the customer charge."
      >
        {limits.loading && rows.length === 0 ? (
          <TableSkeleton rows={8} cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No charge configuration"
            description="The admin has not configured payout limits for any service yet."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Minimum customer charge</TableHead>
                  <TableHead>Service cost</TableHead>
                  <TableHead>Maximum MD payout</TableHead>
                  <TableHead>Max downstream allocation</TableHead>
                  <TableHead>Commission type</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Tax</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.service_id}>
                    <TableCell className="font-medium">
                      {row.service_name ?? `#${row.service_id}`}
                    </TableCell>
                    <MoneyCell value={row.minimum_customer_charge} />
                    <MoneyCell value={row.service_cost} />
                    <MoneyCell value={row.maximum_master_distributor_payout} />
                    <MoneyCell value={row.maximum_downstream_allocation} />
                    <TableCell className="text-sm">{row.commission_calculation_type}</TableCell>
                    <TableCell className="text-sm">{row.commission_trigger}</TableCell>
                    <TableCell className="text-sm">{row.tax_treatment}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </div>
  );
}
