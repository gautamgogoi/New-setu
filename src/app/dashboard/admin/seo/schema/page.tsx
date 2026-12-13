"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import {
  SeoFormDialog,
  type SeoFieldDef,
  type SeoFormValues,
} from "@/components/dashboard/seo-form";
import type { SeoSchemaSetting } from "@/components/dashboard/seo-api";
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

const PAGE_TYPES = [
  { value: "page", label: "Static page" },
  { value: "service", label: "Service" },
  { value: "category", label: "Category" },
  { value: "location", label: "Location" },
  { value: "blog", label: "Blog article" },
];

const SCHEMA_TYPES = [
  { value: "Organization", label: "Organization" },
  { value: "LocalBusiness", label: "LocalBusiness" },
  { value: "Service", label: "Service" },
  { value: "BreadcrumbList", label: "BreadcrumbList" },
  { value: "FAQPage", label: "FAQPage" },
  { value: "Article", label: "Article" },
];

const FIELDS: SeoFieldDef[] = [
  { name: "schema_type", label: "Schema type", type: "select", options: SCHEMA_TYPES, required: true },
  { name: "page_type", label: "Page type", type: "select", options: PAGE_TYPES, required: true },
  {
    name: "entity_id",
    label: "Entity id",
    type: "number",
    hint: "Leave empty to apply the schema to every page of that type.",
  },
  { name: "is_enabled", label: "Enabled", type: "switch" },
];

const EMPTY: SeoFormValues = {
  schema_type: "Service",
  page_type: "service",
  entity_id: "",
  is_enabled: true,
};

export default function SeoSchemaPage() {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoSchemaSetting | null>(null);
  const { pending, run } = useAction();

  const list = useResource<{ data: SeoSchemaSetting[] }>("/seo/schema-settings");
  const rows = list.data?.data ?? [];

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    const body = {
      ...values,
      entity_id: values.entity_id === "" ? null : Number(values.entity_id),
    };

    const result = await run(() => api("/seo/schema-settings", { method: "POST", body }));
    if (result !== undefined) {
      setDialogOpen(false);
      toast.success("Structured data setting saved.");
      await list.reload();
    }
  }, [values, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/schema-settings/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Structured data setting removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Structured Data"
        description="Which schema.org type is emitted on which kind of page. Saving the same type and page type again updates the existing row."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button
              onClick={() => {
                setValues(EMPTY);
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add schema
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Schema settings"
        description="An empty entity id applies to every page of that type."
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={4} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No structured data settings yet"
              description="Add the schema types the pages should carry, for example Service on a service page."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Schema type</TableHead>
                  <TableHead>Page type</TableHead>
                  <TableHead>Entity id</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.schema_type}</TableCell>
                    <TableCell>{row.page_type}</TableCell>
                    <TableCell>{row.entity_id ?? "All"}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_enabled ? "active" : "inactive"} label={row.is_enabled ? "Enabled" : "Disabled"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleting(row)}
                        aria-label={`Remove the ${row.schema_type} setting`}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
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
        title="Add structured data setting"
        description="The values themselves are generated by the server from the real content, so nothing here can state a false fact."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel="Save setting"
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this structured data setting?"
        description={`The ${deleting?.schema_type ?? ""} schema will no longer be emitted for that page type.`}
        confirmLabel="Remove setting"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
