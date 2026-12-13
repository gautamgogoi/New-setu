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
import type { SeoInternalLink } from "@/components/dashboard/seo-api";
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

const PLACEMENTS = [
  { value: "contextual", label: "Contextual" },
  { value: "navigation", label: "Navigation" },
  { value: "footer", label: "Footer" },
  { value: "body", label: "Body" },
];

const FIELDS: SeoFieldDef[] = [
  { name: "source_path", label: "Source path", type: "text", required: true, placeholder: "/services/gst-registration" },
  { name: "target_path", label: "Target path", type: "text", required: true, placeholder: "/faq" },
  { name: "anchor_text", label: "Anchor text", type: "text", hint: "The words that carry the link." },
  { name: "placement", label: "Placement", type: "select", options: PLACEMENTS, required: true },
  { name: "is_active", label: "Active", type: "switch" },
];

const EMPTY: SeoFormValues = {
  source_path: "",
  target_path: "",
  anchor_text: "",
  placement: "contextual",
  is_active: true,
};

function toForm(row: SeoInternalLink): SeoFormValues {
  return {
    source_path: row.source_path,
    target_path: row.target_path,
    anchor_text: row.anchor_text ?? "",
    placement: row.placement,
    is_active: row.is_active,
  };
}

export default function SeoInternalLinksPage() {
  const [active, setActive] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoInternalLink | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoInternalLink | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/internal-links${qs({
    is_active: active === "ALL" ? "" : active === "active" ? "1" : "0",
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoInternalLink>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoInternalLink) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.source_path ?? "").trim()) {
      setFormError("The source path is required.");
      return;
    }
    if (!String(values.target_path ?? "").trim()) {
      setFormError("The target path is required.");
      return;
    }

    const result = await run(() =>
      editing
        ? api(`/seo/internal-links/${editing.id}`, { method: "PATCH", body: values })
        : api("/seo/internal-links", { method: "POST", body: values }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Link updated." : "Link saved.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/internal-links/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Link removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Internal Links"
        description="The pages that link to each other. A page that links to itself is refused by the server, and saving the same pair again updates the existing link."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add link
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Links"
        description="Where the link sits on the source page."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search the paths"
              className="h-9 w-[200px]"
              aria-label="Search internal links"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActive((current) => (current === "ALL" ? "active" : current === "active" ? "inactive" : "ALL"));
                setPage(1);
              }}
            >
              {active === "ALL" ? "Any state" : active === "active" ? "Active" : "Inactive"}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No internal links yet"
              description="Record the links between your pages so the relationship between them is documented."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Anchor text</TableHead>
                  <TableHead>Placement</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.source_path}</TableCell>
                    <TableCell className="font-mono text-xs">{row.target_path}</TableCell>
                    <TableCell>{row.anchor_text ?? "—"}</TableCell>
                    <TableCell>{row.placement}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit the link of ${row.source_path}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove the link of ${row.source_path}`}>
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

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit internal link" : "Add internal link"}
        description="Both paths are stored with a leading slash."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Save link"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this link?"
        description={`The link from ${deleting?.source_path ?? ""} will be removed.`}
        confirmLabel="Remove link"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
