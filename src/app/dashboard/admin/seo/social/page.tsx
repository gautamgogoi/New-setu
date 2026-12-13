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
import type { SeoSocialProfile } from "@/components/dashboard/seo-api";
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

const NETWORKS = [
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "x", label: "X" },
  { value: "youtube", label: "YouTube" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telegram", label: "Telegram" },
];

const FIELDS: SeoFieldDef[] = [
  { name: "network", label: "Network", type: "select", options: NETWORKS, required: true },
  { name: "url", label: "Profile URL", type: "text", required: true, placeholder: "https://www.facebook.com/setuserve" },
  { name: "label", label: "Label", type: "text", hint: "The name shown in the social card." },
  { name: "sort_order", label: "Sort order", type: "number", hint: "Lower numbers come first." },
  { name: "is_active", label: "Active", type: "switch" },
];

const EMPTY: SeoFormValues = {
  network: "facebook",
  url: "",
  label: "",
  sort_order: 0,
  is_active: true,
};

function toForm(row: SeoSocialProfile): SeoFormValues {
  return {
    network: row.network,
    url: row.url,
    label: row.label ?? "",
    sort_order: String(row.sort_order ?? 0),
    is_active: row.is_active,
  };
}

export default function SeoSocialPage() {
  const [editing, setEditing] = React.useState<SeoSocialProfile | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoSocialProfile | null>(null);
  const { pending, run } = useAction();

  const list = useResource<{ data: SeoSocialProfile[] }>("/seo/social-profiles");
  const rows = list.data?.data ?? [];

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoSocialProfile) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.url ?? "").trim()) {
      setFormError("The profile URL is required.");
      return;
    }

    const body = { ...values, sort_order: Number(values.sort_order ?? 0) };

    const result = await run(() =>
      editing
        ? api(`/seo/social-profiles/${editing.id}`, { method: "PATCH", body })
        : api("/seo/social-profiles", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Profile updated." : "Profile added.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/social-profiles/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Profile removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Social Profiles"
        description="The profiles linked from the site and used when a page is shared on a social network."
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

      <SectionCard title="Profiles" description="Sorted by the display order.">
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={4} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No social profiles yet"
              description="Add at least one profile so the social cards can point at the right page."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Network</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.network}</TableCell>
                    <TableCell>{row.label ?? "—"}</TableCell>
                    <TableCell className="max-w-[280px] truncate font-mono text-xs">{row.url}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.network}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove ${row.network}`}>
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
        title={editing ? "Edit social profile" : "Add social profile"}
        description="Only a URL the administrator entered is shown. No follower count or engagement figure is displayed."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Add profile"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this social profile?"
        description={`The ${deleting?.network ?? ""} profile will no longer be linked from the site.`}
        confirmLabel="Remove profile"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
