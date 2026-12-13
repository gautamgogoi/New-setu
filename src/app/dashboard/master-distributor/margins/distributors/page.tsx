"use client";

import * as React from "react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import {
  MarginBreakdown,
  MoneyInput,
  money,
} from "@/components/dashboard/master-distributor-ui";
import type {
  MdDistributor,
  MdMargin,
  MdPricingPreview,
  MdServicePricing,
} from "@/components/dashboard/master-distributor-types";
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
  errorMessage,
} from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MasterDistributorDistributorMarginsPage() {
  const [distributors, setDistributors] = React.useState<MdDistributor[] | null>(null);
  const [services, setServices] = React.useState<MdServicePricing[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [distributorId, setDistributorId] = React.useState("");
  const [serviceId, setServiceId] = React.useState("");
  const [margins, setMargins] = React.useState<MdMargin[] | null>(null);

  const [customerCharge, setCustomerCharge] = React.useState("");
  const [distributorMargin, setDistributorMargin] = React.useState("");
  const [retailerAllocation, setRetailerAllocation] = React.useState("");
  const [preview, setPreview] = React.useState<MdPricingPreview | null>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [distributorRows, serviceRows] = await Promise.all([
        masterDistributor.distributors(),
        masterDistributor.services(),
      ]);
      setDistributors(distributorRows);
      setServices(serviceRows);
    } catch (err) {
      setError(errorMessage(err, "Could not load the network."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const loadMargins = React.useCallback(async () => {
    if (!distributorId) {
      setMargins(null);
      return;
    }
    try {
      setMargins(await masterDistributor.distributorMargins(Number(distributorId)));
    } catch (err) {
      toast.error(errorMessage(err, "Could not load the distributor margins."));
    }
  }, [distributorId]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void loadMargins();
    });
  }, [loadMargins]);

  const selectedService = React.useMemo(
    () => (services ?? []).find((row) => String(row.service_id) === serviceId) ?? null,
    [services, serviceId],
  );

  const selectedMargin = React.useMemo(
    () => (margins ?? []).find((row) => String(row.service_id) === serviceId) ?? null,
    [margins, serviceId],
  );

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!selectedService) return;
      setCustomerCharge(selectedService.customer_charge ?? "");
      setDistributorMargin(selectedMargin?.distributor_margin ?? "");
      setRetailerAllocation(selectedMargin?.retailer_allocation ?? "");
      setPreview(null);
      setPreviewError(null);
    });
  }, [selectedService, selectedMargin]);

  const runPreview = async () => {
    if (!serviceId) {
      setPreviewError("Choose a service first.");
      return;
    }
    try {
      const result = await masterDistributor.preview({
        service_id: Number(serviceId),
        customer_charge: customerCharge,
        distributor_margin: distributorMargin,
        retailer_allocation: retailerAllocation,
      });
      setPreview(result);
      setPreviewError(null);
    } catch (err) {
      setPreview(null);
      setPreviewError(errorMessage(err, "The preview could not be calculated."));
    }
  };

  const save = async () => {
    if (!distributorId || !serviceId) {
      toast.error("Choose a distributor and a service first.");
      return;
    }
    setSaving(true);
    try {
      await masterDistributor.saveDistributorMargin(Number(distributorId), Number(serviceId), {
        customer_charge: customerCharge,
        distributor_margin: distributorMargin,
        retailer_allocation: retailerAllocation,
        status: "active",
      });
      toast.success("Distributor margin saved.");
      await loadMargins();
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the margin."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Distributor Margin Management"
        description="Split the payout pool between a distributor, their retail partners and your own remaining margin."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Distributors" value={(distributors ?? []).length} />
        <StatCard label="Services in the catalogue" value={(services ?? []).length} />
        <StatCard
          label="Margins saved for this distributor"
          value={(margins ?? []).length}
          trend="Only services with a configured payout limit can carry a margin."
        />
      </div>

      <SectionCard
        title="Select distributor and service"
        description="Every change is previewed against the payout limits before it is saved."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="md-margin-distributor">Distributor</Label>
            <select
              id="md-margin-distributor"
              value={distributorId}
              onChange={(event) => setDistributorId(event.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a distributor</option>
              {(distributors ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.business_name ?? row.name ?? `#${row.id}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="md-margin-service">Service</Label>
            <select
              id="md-margin-service"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              disabled={!distributorId}
            >
              <option value="">Select a service</option>
              {(services ?? []).map((row) => (
                <option key={row.service_id} value={row.service_id}>
                  {row.service_name ?? `#${row.service_id}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SectionCard>

      {distributorId && serviceId ? (
        <>
          <SectionCard
            title="Allocation"
            description="The customer charge is what the customer pays. The allocations must fit inside the maximum payout pool."
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <MoneyInput
                id="md-margin-charge"
                label="Customer charge"
                value={customerCharge}
                onChange={setCustomerCharge}
                required
                hint={`Minimum customer charge: ${money(
                  selectedService?.minimum_customer_charge ?? "0",
                )}`}
              />
              <MoneyInput
                id="md-margin-distributor-share"
                label="Distributor allocation"
                value={distributorMargin}
                onChange={setDistributorMargin}
                required
              />
              <MoneyInput
                id="md-margin-retailer-share"
                label="Retailer allocation"
                value={retailerAllocation}
                onChange={setRetailerAllocation}
                required
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void runPreview()}>
                Preview split
              </Button>
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? "Saving…" : "Save margin"}
              </Button>
            </div>

            {previewError ? (
              <p className="mt-3 text-sm text-destructive">{previewError}</p>
            ) : null}
          </SectionCard>

          {preview ? (
            <MarginBreakdown
              title="Live preview"
              customerCharge={preview.customer_charge}
              maximumPayout={preview.maximum_master_distributor_payout}
              firstLabel="Distributor allocation"
              firstValue={preview.first_allocation}
              secondLabel="Retailer allocation"
              secondValue={preview.second_allocation}
              remainingValue={preview.remaining_margin}
              isValid={preview.is_valid}
              errors={preview.errors}
            />
          ) : null}
        </>
      ) : null}

      <SectionCard
        title="Saved distributor margins"
        description="The current allocation for each service."
      >
        {loading && !distributors ? (
          <TableSkeleton rows={5} cols={5} />
        ) : !distributorId ? (
          <EmptyState
            title="Select a distributor"
            description="Choose a distributor above to see their saved margins."
          />
        ) : (margins?.length ?? 0) === 0 ? (
          <EmptyState
            title="No margins configured"
            description="Set an allocation for this distributor to get started."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Customer charge</TableHead>
                  <TableHead>Distributor allocation</TableHead>
                  <TableHead>Retailer allocation</TableHead>
                  <TableHead>Remaining margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {margins?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.service_name ?? `#${row.service_id}`}
                    </TableCell>
                    <TableCell className="tabular-nums">{money(row.customer_charge)}</TableCell>
                    <TableCell className="tabular-nums">
                      {money(row.distributor_margin ?? row.first_allocation)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {money(row.retailer_allocation ?? row.second_allocation)}
                    </TableCell>
                    <TableCell className="tabular-nums font-semibold">
                      {money(row.remaining_margin)}
                    </TableCell>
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
