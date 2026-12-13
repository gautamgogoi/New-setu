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
  MdDirectPartner,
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
import { Label } from "@/components/ui/label";

export default function MasterDistributorRetailerMarginsPage() {
  const [partners, setPartners] = React.useState<MdDirectPartner[] | null>(null);
  const [services, setServices] = React.useState<MdServicePricing[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [partnerId, setPartnerId] = React.useState("");
  const [serviceId, setServiceId] = React.useState("");
  const [margins, setMargins] = React.useState<MdMargin[] | null>(null);

  const [customerCharge, setCustomerCharge] = React.useState("");
  const [retailerMargin, setRetailerMargin] = React.useState("");
  const [preview, setPreview] = React.useState<MdPricingPreview | null>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [partnerRows, serviceRows] = await Promise.all([
        masterDistributor.directPartners(),
        masterDistributor.services(),
      ]);
      setPartners(partnerRows);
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
    if (!partnerId) {
      setMargins(null);
      return;
    }
    try {
      setMargins(await masterDistributor.retailerMargins(Number(partnerId)));
    } catch (err) {
      toast.error(errorMessage(err, "Could not load the retailer margins."));
    }
  }, [partnerId]);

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
      setRetailerMargin(selectedMargin?.retailer_margin ?? "");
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
        retailer_margin: retailerMargin,
      });
      setPreview(result);
      setPreviewError(null);
    } catch (err) {
      setPreview(null);
      setPreviewError(errorMessage(err, "The preview could not be calculated."));
    }
  };

  const save = async () => {
    if (!partnerId || !serviceId) {
      toast.error("Choose a direct retail partner and a service first.");
      return;
    }
    setSaving(true);
    try {
      await masterDistributor.saveRetailerMargin(Number(partnerId), Number(serviceId), {
        customer_charge: customerCharge,
        retailer_margin: retailerMargin,
        status: "active",
      });
      toast.success("Retailer margin saved.");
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
        title="Direct Retailer Margin Management"
        description="Set the share a direct retail partner receives from the maximum payout pool."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Direct retail partners" value={(partners ?? []).length} />
        <StatCard label="Services in the catalogue" value={(services ?? []).length} />
        <StatCard label="Margins saved for this partner" value={(margins ?? []).length} />
      </div>

      <SectionCard
        title="Select partner and service"
        description="Every change is previewed against the payout limits before it is saved."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="md-retailer-partner">Direct retail partner</Label>
            <select
              id="md-retailer-partner"
              value={partnerId}
              onChange={(event) => setPartnerId(event.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a partner</option>
              {(partners ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.business_name ?? `#${row.id}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="md-retailer-service">Service</Label>
            <select
              id="md-retailer-service"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              disabled={!partnerId}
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

      {partnerId && serviceId ? (
        <>
          <SectionCard
            title="Allocation"
            description="The retailer allocation can never exceed the maximum master distributor payout."
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <MoneyInput
                id="md-retailer-charge"
                label="Customer charge"
                value={customerCharge}
                onChange={setCustomerCharge}
                required
                hint={`Minimum customer charge: ${money(
                  selectedService?.minimum_customer_charge ?? "0",
                )}`}
              />
              <MoneyInput
                id="md-retailer-share"
                label="Retailer allocation"
                value={retailerMargin}
                onChange={setRetailerMargin}
                required
                hint={`Maximum payout pool: ${money(
                  selectedService?.maximum_master_distributor_payout ?? "0",
                )}`}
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
              firstLabel="Retailer allocation"
              firstValue={preview.first_allocation}
              secondLabel="Other downstream allocation"
              secondValue={preview.second_allocation}
              remainingValue={preview.remaining_margin}
              isValid={preview.is_valid}
              errors={preview.errors}
            />
          ) : null}
        </>
      ) : null}

      <SectionCard
        title="Saved retailer margins"
        description="The current allocation for each service."
      >
        {loading && !partners ? (
          <TableSkeleton rows={5} cols={4} />
        ) : !partnerId ? (
          <EmptyState
            title="Select a partner"
            description="Choose a direct retail partner above to see their saved margins."
          />
        ) : (margins?.length ?? 0) === 0 ? (
          <EmptyState
            title="No margins configured"
            description="Set an allocation for this partner to get started."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Customer charge</TableHead>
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
                      {money(row.retailer_margin ?? row.first_allocation)}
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
