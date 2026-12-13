"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api, qs } from "@/lib/api";
import {
  SeoFormDialog,
  type SeoFieldDef,
  type SeoFormValues,
} from "@/components/dashboard/seo-form";
import type { SeoSetting } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const GROUPS = [
  { value: "global", label: "Global" },
  { value: "business", label: "Business" },
  { value: "local", label: "Local" },
  { value: "analytics", label: "Analytics" },
  { value: "social", label: "Social" },
  { value: "llm", label: "Language model" },
];

const TYPES = [
  { value: "string", label: "String" },
  { value: "text", label: "Text" },
  { value: "boolean", label: "Boolean" },
  { value: "integer", label: "Integer" },
  { value: "json", label: "JSON" },
];

const CREATE_FIELDS: SeoFieldDef[] = [
  { name: "group", label: "Group", type: "select", options: GROUPS, required: true },
  { name: "key", label: "Key", type: "text", required: true, hint: "Unique inside the group." },
  { name: "value", label: "Value", type: "textarea", rows: 6, className: "sm:col-span-2" },
  { name: "type", label: "Type", type: "select", options: TYPES, required: true },
  { name: "description", label: "Description", type: "text", className: "sm:col-span-2" },
];

const EDIT_FIELDS: SeoFieldDef[] = [
  { name: "value", label: "Value", type: "textarea", rows: 6, className: "sm:col-span-2" },
  { name: "type", label: "Type", type: "select", options: TYPES, required: true },
  { name: "description", label: "Description", type: "text", className: "sm:col-span-2" },
];

const EMPTY_CREATE: SeoFormValues = {
  group: "global",
  key: "",
  value: "",
  type: "string",
  description: "",
};

const EMPTY_EDIT: SeoFormValues = {
  value: "",
  type: "string",
  description: "",
};

export default function SeoSettingsPage() {
  const [group, setGroup] = React.useState("ALL");
  const [editing, setEditing] = React.useState<SeoSetting | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY_CREATE);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoSetting | null>(null);
  const { pending, run } = useAction();

  const list = useResource<{ data: SeoSetting[]; groups: string[] }>(
    `/seo/settings${qs({ group: group === "ALL" ? "" : group })}`,
  );
  const rows = list.data?.data ?? [];
  const groups = list.data?.groups ?? GROUPS.map((item) => item.value);

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY_CREATE);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoSetting) => {
    setEditing(row);
    setValues({
      value: row.value ?? "",
      type: row.type,
      description: row.description ?? "",
    });
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!editing && !String(values.key ?? "").trim()) {
      setFormError("The key is required.");
      return;
    }

    const result = await run(() =>
      editing
        ? api(`/seo/settings/${editing.id}`, { method: "PATCH", body: values })
        : api("/seo/settings", { method: "POST", body: values }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Setting updated." : "Setting saved.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/settings/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Setting removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Global Settings"
        description="The sitewide SEO settings, grouped by their purpose. The analytics group also carries the Search Console and analytics identifiers."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add setting
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Settings"
        description="Grouped by the purpose of the setting."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setGroup((current) => (current === "ALL" ? "global" : current === "global" ? "business" : "ALL"))}
            >
              {group === "ALL" ? "All groups" : GROUPS.find((item) => item.value === group)?.label ?? group}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No settings yet"
              description="Add the sitewide values the pages read, for example the default title template."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Group</TableHead>
                  <TableHead>Key</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <StatusBadge status={row.group} label={row.group} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.key}</TableCell>
                    <TableCell className="max-w-[320px] truncate">
                      {row.value ? row.value : "—"}
                    </TableCell>
                    <TableCell>{row.type}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.key}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove ${row.key}`}>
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

        {groups.length > 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">
            Groups the server accepts: {groups.join(", ")}.
          </p>
        ) : null}
      </SectionCard>

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? `Edit ${editing.key}` : "Add setting"}
        description="The key is unique inside its group and cannot be changed after the setting is saved."
        fields={editing ? EDIT_FIELDS : CREATE_FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Save setting"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this setting?"
        description={`The setting ${deleting?.key ?? ""} will be removed and the pages fall back to their own values.`}
        confirmLabel="Remove setting"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
