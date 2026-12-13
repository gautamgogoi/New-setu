"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import {
  SeoFormDialog,
  type SeoFieldDef,
  type SeoFormValues,
} from "@/components/dashboard/seo-form";
import type { SeoBusinessProfile } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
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

const FIELDS: SeoFieldDef[] = [
  { name: "official_name", label: "Official name", type: "text", required: true, className: "sm:col-span-2" },
  { name: "brand_name", label: "Brand name", type: "text" },
  { name: "parent_company", label: "Parent company", type: "text" },
  { name: "registered_address", label: "Registered address", type: "text", className: "sm:col-span-2" },
  { name: "office_address", label: "Office address", type: "text", className: "sm:col-span-2" },
  { name: "city", label: "City", type: "text" },
  { name: "district", label: "District", type: "text" },
  { name: "state", label: "State", type: "text" },
  { name: "pincode", label: "Pincode", type: "text" },
  { name: "country", label: "Country", type: "text", hint: "India" },
  { name: "phone", label: "Phone", type: "text" },
  { name: "whatsapp", label: "WhatsApp", type: "text" },
  { name: "support_email", label: "Support email", type: "text" },
  { name: "website", label: "Website", type: "text" },
  { name: "google_business_profile_url", label: "Google Business Profile URL", type: "text" },
  { name: "google_maps_url", label: "Google Maps URL", type: "text" },
  { name: "logo_path", label: "Logo path", type: "text" },
  { name: "latitude", label: "Latitude", type: "text" },
  { name: "longitude", label: "Longitude", type: "text" },
  {
    name: "business_description",
    label: "Business description",
    type: "textarea",
    className: "sm:col-span-2",
  },
  { name: "is_primary", label: "This is the primary profile", type: "switch", className: "sm:col-span-2" },
];

const EMPTY: SeoFormValues = {
  official_name: "",
  brand_name: "",
  parent_company: "",
  registered_address: "",
  office_address: "",
  city: "",
  district: "",
  state: "",
  pincode: "",
  country: "India",
  phone: "",
  whatsapp: "",
  support_email: "",
  website: "",
  google_business_profile_url: "",
  google_maps_url: "",
  logo_path: "",
  latitude: "",
  longitude: "",
  business_description: "",
  is_primary: false,
};

function toForm(row: SeoBusinessProfile): SeoFormValues {
  return {
    official_name: row.official_name,
    brand_name: row.brand_name ?? "",
    parent_company: row.parent_company ?? "",
    registered_address: row.registered_address ?? "",
    office_address: row.office_address ?? "",
    city: row.city ?? "",
    district: row.district ?? "",
    state: row.state ?? "",
    pincode: row.pincode ?? "",
    country: row.country ?? "India",
    phone: row.phone ?? "",
    whatsapp: row.whatsapp ?? "",
    support_email: row.support_email ?? "",
    website: row.website ?? "",
    google_business_profile_url: row.google_business_profile_url ?? "",
    google_maps_url: row.google_maps_url ?? "",
    logo_path: row.logo_path ?? "",
    latitude: row.latitude ?? "",
    longitude: row.longitude ?? "",
    business_description: row.business_description ?? "",
    is_primary: row.is_primary,
  };
}

export default function SeoBusinessPage() {
  const [editing, setEditing] = React.useState<SeoBusinessProfile | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoBusinessProfile | null>(null);
  const { pending, run } = useAction();

  const list = useResource<{ data: SeoBusinessProfile[] }>("/seo/business-profiles");
  const rows = list.data?.data ?? [];

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoBusinessProfile) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.official_name ?? "").trim()) {
      setFormError("The official name is required.");
      return;
    }

    const result = await run(() =>
      editing
        ? api(`/seo/business-profiles/${editing.id}`, { method: "PATCH", body: values })
        : api("/seo/business-profiles", { method: "POST", body: values }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Profile updated." : "Profile created.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/business-profiles/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Profile removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Business Profile"
        description="The name, address and phone of the company behind SetuServe. These values feed the LocalBusiness structured data, so they must match the published location pages."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add profile
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Profiles"
        description="Only one profile can be the primary one. Saving a primary profile clears the primary flag of the others."
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={3} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No business profile yet"
              description="Add the company details so the structured data and the local checklist have something real to read."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Official name</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Service areas</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.official_name}
                      {row.is_primary ? (
                        <span className="ml-2 text-xs text-muted-foreground">Primary</span>
                      ) : null}
                    </TableCell>
                    <TableCell>{row.city ?? "—"}</TableCell>
                    <TableCell>{row.phone ?? "—"}</TableCell>
                    <TableCell>{row.service_areas?.length ?? 0}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_primary ? "active" : "inactive"} label={row.is_primary ? "Primary" : "Secondary"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.official_name}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove ${row.official_name}`}>
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableWrap>
      </SectionCard>

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit business profile" : "Add business profile"}
        description="The name, address and phone must be identical on the published location pages, otherwise the local checklist reports the difference."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Create profile"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this business profile?"
        description={`The profile ${deleting?.official_name ?? ""} will be removed and the structured data will fall back to the remaining one.`}
        confirmLabel="Remove profile"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
