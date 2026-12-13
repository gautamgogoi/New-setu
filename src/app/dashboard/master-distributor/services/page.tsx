"use client";

import * as React from "react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
import type { MdServicePricing } from "@/components/dashboard/master-distributor-types";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MasterDistributorServicesPage() {
  const [rows, setRows] = React.useState<MdServicePricing[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [editing, setEditing] = React.useState<MdServicePricing | null>(null);
  const [customerCharge, setCustomerCharge] = React.useState("");
  const [effectiveFrom, setEffectiveFrom] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.services());
    } catch (err) {
      setError(errorMessage(err, "Could not load the service catalogue."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const openEditor = (row: MdServicePricing) => {
    setEditing(row);
    setCustomerCharge(row.customer_charge ?? "");
    setEffectiveFrom(row.effective_from ?? "");
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const updated = await masterDistributor.saveServicePricing(editing.service_id, {
        customer_charge: customerCharge,
        effective_from: effectiveFrom || null,
        status: "active",
      });
      setRows((current) =>
        (current ?? []).map((row) => (row.service_id === updated.service_id ? updated : row)),
      );
      toast.success("Service pricing saved.");
      setEditing(null);
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the pricing."));
    } finally {
      setSaving(false);
    }
  };

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    return {
      services: list.length,
      configured: list.filter((row) => row.configured).length,
      notConfigured: list.filter((row) => !row.configured).length,
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Marketplace"
        description="The customer charge you apply to each service. The payout pool below is set by the admin."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Services available" value={totals.services} />
        <StatCard label="Pricing configured" value={totals.configured} />
        <StatCard label="Not configured" value={totals.notConfigured} />
      </div>

      <SectionCard
        title="Service pricing"
        description="The customer charge must never be lower than the minimum customer charge."
      >
        {loading && !rows ? (
          <TableSkeleton rows={8} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState title="No services" description="The service catalogue is empty." />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Minimum charge</TableHead>
                  <TableHead>Maximum payout</TableHead>
                  <TableHead>Your customer charge</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.service_id}>
                    <TableCell className="font-medium">{row.service_name ?? `#${row.service_id}`}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{row.category ?? "—"}</TableCell>
                    <MoneyCell value={row.minimum_customer_charge} />
                    <MoneyCell value={row.maximum_master_distributor_payout} />
                    <TableCell className="font-semibold tabular-nums">
                      {money(row.customer_charge)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.configured ? row.status : "not_configured"} />
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" onClick={() => openEditor(row)}>
                        Set charge
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <Dialog open={editing !== null} onOpenChange={(open) => (!open ? setEditing(null) : undefined)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.service_name ?? "Set customer charge"}</DialogTitle>
            <DialogDescription>
              The maximum master distributor payout is the pool shared with your downstream network. Your
              own remaining margin is what is left after every downstream allocation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Minimum customer charge
                </dt>
                <dd className="font-semibold tabular-nums">
                  {money(editing?.minimum_customer_charge)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Maximum master distributor payout
                </dt>
                <dd className="font-semibold tabular-nums">
                  {money(editing?.maximum_master_distributor_payout)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Service cost</dt>
                <dd className="font-semibold tabular-nums">{money(editing?.service_cost)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Commission trigger
                </dt>
                <dd className="font-semibold">{editing?.commission_trigger ?? "—"}</dd>
              </div>
            </dl>

            <div className="space-y-2">
              <Label htmlFor="md-customer-charge">
                Customer charge<span className="text-destructive"> *</span>
              </Label>
              <Input
                id="md-customer-charge"
                type="number"
                step="0.01"
                min="0"
                value={customerCharge}
                onChange={(event) => setCustomerCharge(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="md-effective-from">Effective from</Label>
              <Input
                id="md-effective-from"
                type="date"
                value={effectiveFrom}
                onChange={(event) => setEffectiveFrom(event.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save pricing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
