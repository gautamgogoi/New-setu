"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import {
  SeoFormDialog,
  type SeoFieldDef,
  type SeoFormValues,
} from "@/components/dashboard/seo-form";
import type {
  SeoBusinessProfile,
  SeoLocation,
  SeoServiceArea,
} from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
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

const KINDS = [
  { value: "state", label: "State" },
  { value: "district", label: "District" },
  { value: "city", label: "City" },
  { value: "town", label: "Town" },
  { value: "service_area", label: "Service area" },
];

const SERVICE_MODES = [
  { value: "in_person", label: "Visits in person" },
  { value: "remote", label: "Served remotely" },
  { value: "partner_network", label: "Served through the partner network" },
];

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
];

const LOCATION_FIELDS: SeoFieldDef[] = [
  { name: "kind", label: "Kind", type: "select", options: KINDS, required: true },
  { name: "name", label: "Name", type: "text", required: true },
  { name: "slug", label: "Slug", type: "text", hint: "Leave empty to build it from the name." },
  { name: "parent_id", label: "Parent location id", type: "number", hint: "The district or state this location belongs to." },
  { name: "state", label: "State", type: "text" },
  { name: "district", label: "District", type: "text" },
  { name: "path", label: "Public path", type: "text", hint: "Leave empty for /locations/{state}/{name}." },
  {
    name: "service_mode",
    label: "How the service is delivered",
    type: "select",
    options: SERVICE_MODES,
    required: true,
  },
  {
    name: "is_physical_office",
    label: "This is a genuine physical office",
    type: "switch",
    hint: "A service area may never claim an address or coordinates.",
    className: "sm:col-span-2",
  },
  { name: "latitude", label: "Latitude", type: "text", hint: "Only for a physical office." },
  { name: "longitude", label: "Longitude", type: "text", hint: "Only for a physical office." },
  { name: "phone", label: "Phone", type: "text" },
  {
    name: "services",
    label: "Services offered here",
    type: "tags",
    hint: "Separate the service names with a comma.",
    className: "sm:col-span-2",
  },
  {
    name: "description",
    label: "Short description",
    type: "textarea",
    hint: "Shown on the location page and in the LocalBusiness structured data.",
    className: "sm:col-span-2",
  },
  {
    name: "content",
    label: "Page content",
    type: "textarea",
    rows: 8,
    className: "sm:col-span-2",
  },
  { name: "availability_note", label: "Availability note", type: "textarea", className: "sm:col-span-2" },
  { name: "contact_note", label: "Contact note", type: "textarea", className: "sm:col-span-2" },
  { name: "meta_title", label: "Meta title", type: "text" },
  { name: "meta_description", label: "Meta description", type: "textarea" },
  { name: "focus_keyword", label: "Focus keyword", type: "text" },
  { name: "canonical_url", label: "Canonical URL", type: "text" },
  { name: "og_image", label: "Open Graph image", type: "text" },
  { name: "status", label: "Status", type: "select", options: STATUSES, required: true },
  { name: "sort_order", label: "Sort order", type: "number", hint: "Lower numbers come first." },
];

const EMPTY_LOCATION: SeoFormValues = {
  kind: "city",
  name: "",
  slug: "",
  parent_id: "",
  state: "",
  district: "",
  path: "",
  service_mode: "in_person",
  is_physical_office: false,
  latitude: "",
  longitude: "",
  phone: "",
  services: [],
  description: "",
  content: "",
  availability_note: "",
  contact_note: "",
  meta_title: "",
  meta_description: "",
  focus_keyword: "",
  canonical_url: "",
  og_image: "",
  status: "draft",
  sort_order: 0,
};

const AREA_KINDS = [
  { value: "city", label: "City" },
  { value: "district", label: "District" },
  { value: "state", label: "State" },
  { value: "service_area", label: "Service area" },
];

const AREA_FIELDS: SeoFieldDef[] = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "kind", label: "Kind", type: "select", options: AREA_KINDS, required: true },
  { name: "state", label: "State", type: "text" },
  { name: "district", label: "District", type: "text" },
  { name: "description", label: "Description", type: "textarea", className: "sm:col-span-2" },
  { name: "is_active", label: "Published", type: "switch" },
];

const EMPTY_AREA: SeoFormValues = {
  name: "",
  kind: "district",
  state: "",
  district: "",
  description: "",
  is_active: true,
};

function toForm(row: SeoLocation): SeoFormValues {
  return {
    kind: row.kind,
    name: row.name,
    slug: row.slug ?? "",
    parent_id: row.parent_id ?? "",
    state: row.state ?? "",
    district: row.district ?? "",
    path: row.path,
    service_mode: row.service_mode,
    is_physical_office: row.is_physical_office,
    latitude: row.latitude ?? "",
    longitude: row.longitude ?? "",
    phone: row.phone ?? "",
    services: row.services ?? [],
    description: row.description ?? "",
    content: "",
    availability_note: row.availability_note ?? "",
    contact_note: row.contact_note ?? "",
    meta_title: row.meta_title ?? "",
    meta_description: row.meta_description ?? "",
    focus_keyword: row.focus_keyword ?? "",
    canonical_url: row.canonical_url ?? "",
    og_image: row.og_image ?? "",
    status: row.status,
    sort_order: String(row.sort_order ?? 0),
  };
}

export default function SeoLocationsPage() {
  const [kind, setKind] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoLocation | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY_LOCATION);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoLocation | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/locations${qs({
    kind: kind === "ALL" ? "" : kind,
    status: status === "ALL" ? "" : status,
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoLocation>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY_LOCATION);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoLocation) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.name ?? "").trim()) {
      setFormError("The name is required.");
      return;
    }

    const body = {
      ...values,
      parent_id: values.parent_id === "" ? null : Number(values.parent_id),
      sort_order: Number(values.sort_order ?? 0),
    };

    const result = await run(() =>
      editing
        ? api(`/seo/locations/${editing.id}`, { method: "PATCH", body })
        : api("/seo/locations", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Location updated." : "Location created.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/locations/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Location removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Locations"
        description="The city, district, town and service area pages of the site. A location that is not a genuine office never publishes an address or coordinates."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add location
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Location pages"
        description="Sorted by the display order and then by the name."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Name or slug"
              className="h-9 w-[180px]"
              aria-label="Search locations"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setKind((current) => (current === "ALL" ? "city" : current === "city" ? "district" : "ALL"));
                setPage(1);
              }}
            >
              {kind === "ALL" ? "All kinds" : KINDS.find((item) => item.value === kind)?.label}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStatus((current) => (current === "ALL" ? "published" : current === "published" ? "draft" : "ALL"));
                setPage(1);
              }}
            >
              {status === "ALL" ? "Any status" : status === "published" ? "Published" : "Draft"}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No location pages yet"
              description="Add the places SetuServe serves. Only a published location appears in the sitemap and in the location browser."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>Service mode</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {row.name}
                      {row.is_physical_office ? (
                        <span className="ml-2 text-xs text-muted-foreground">Office</span>
                      ) : null}
                    </TableCell>
                    <TableCell>{row.kind.replace(/_/g, " ")}</TableCell>
                    <TableCell>{row.service_mode.replace(/_/g, " ")}</TableCell>
                    <TableCell className="font-mono text-xs">{row.path}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(row)}
                          aria-label={`Edit ${row.name}`}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(row)}
                          aria-label={`Remove ${row.name}`}
                        >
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

        {meta ? (
          <div className="mt-4">
            <Pager
              currentPage={meta.current_page}
              lastPage={meta.last_page}
              total={meta.total}
              onPageChange={setPage}
            />
          </div>
        ) : null}
      </SectionCard>

      <SeoServiceAreasPanel />

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit location" : "Add location"}
        description="A service area may not carry coordinates, an address or a phone number."
        fields={LOCATION_FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Create location"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this location page?"
        description={`The location ${deleting?.name ?? ""} and its page will be removed from the site.`}
        confirmLabel="Remove location"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}

/**
 * The service areas of the business.
 *
 * A service area is a place that is served remotely or through the partner
 * network. It is listed in the LocalBusiness structured data, so it is
 * managed separately from the location pages.
 */
function SeoServiceAreasPanel() {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SeoServiceArea | null>(null);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY_AREA);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoServiceArea | null>(null);
  const { pending, run } = useAction();

  const list = useResource<{ data: SeoServiceArea[] }>("/seo/service-areas");
  const rows = list.data?.data ?? [];

  const profiles = useResource<{ data: SeoBusinessProfile[] }>("/seo/business-profiles");
  const profileRows = profiles.data?.data ?? [];
  const primaryProfile =
    profileRows.find((profile) => profile.is_primary) ?? profileRows[0] ?? null;

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.name ?? "").trim()) {
      setFormError("The name is required.");
      return;
    }

    const body = { ...values };

    const result = await run(() =>
      editing
        ? api(`/seo/service-areas/${editing.id}`, { method: "PATCH", body })
        : api("/seo/service-areas", {
            method: "POST",
            body: {
              ...body,
              seo_business_profile_id: primaryProfile?.id ?? null,
            },
          }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Service area updated." : "Service area added.");
      await list.reload();
    }
  }, [values, editing, run, list, primaryProfile]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/service-areas/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Service area removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <>
      <SectionCard
        title="Service areas"
        description="The districts and towns SetuServe serves. These are listed in the LocalBusiness structured data of the site."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button
              disabled={!primaryProfile}
              onClick={() => {
                setEditing(null);
                setValues(EMPTY_AREA);
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add service area
            </Button>
            {!primaryProfile ? (
              <span className="text-xs text-muted-foreground">
                Save a business profile first: a service area belongs to one profile.
              </span>
            ) : null}
          </div>
        }
      >
        {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={4} cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No service areas yet"
              description="Publish at least one service area so the LocalBusiness data can list the areas SetuServe covers."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>District</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.kind.replace(/_/g, " ")}</TableCell>
                    <TableCell>{row.state ?? "—"}</TableCell>
                    <TableCell>{row.district ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditing(row);
                            setValues({
                              name: row.name,
                              kind: row.kind,
                              state: row.state ?? "",
                              district: row.district ?? "",
                              description: row.description ?? "",
                              is_active: row.is_active,
                            });
                            setFormError(null);
                            setDialogOpen(true);
                          }}
                          aria-label={`Edit ${row.name}`}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(row)}
                          aria-label={`Remove ${row.name}`}
                        >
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
        title={editing ? "Edit service area" : "Add service area"}
        description="A service area is served remotely or through the partner network. It is never presented as a company branch."
        fields={AREA_FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Add service area"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this service area?"
        description={`The service area ${deleting?.name ?? ""} will no longer be listed in the structured data.`}
        confirmLabel="Remove service area"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </>
  );
}
