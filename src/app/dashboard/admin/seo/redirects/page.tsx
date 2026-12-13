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
import type { SeoRedirect } from "@/components/dashboard/seo-api";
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

const FIELDS: SeoFieldDef[] = [
  { name: "from_path", label: "From path", type: "text", required: true, placeholder: "/old-service-page" },
  { name: "to_path", label: "To path", type: "text", required: true, placeholder: "/services/new-service" },
  {
    name: "status_code",
    label: "Status code",
    type: "select",
    options: [
      { value: "301", label: "301 — permanent" },
      { value: "302", label: "302 — temporary" },
    ],
    required: true,
  },
  { name: "is_active", label: "Active", type: "switch" },
  { name: "notes", label: "Notes", type: "textarea", className: "sm:col-span-2" },
];

const EMPTY: SeoFormValues = {
  from_path: "",
  to_path: "",
  status_code: "301",
  is_active: true,
  notes: "",
};

function toForm(row: SeoRedirect): SeoFormValues {
  return {
    from_path: row.from_path,
    to_path: row.to_path,
    status_code: String(row.status_code),
    is_active: row.is_active,
    notes: row.notes ?? "",
  };
}

export default function SeoRedirectsPage() {
  const [active, setActive] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoRedirect | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoRedirect | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/redirects${qs({
    is_active: active === "ALL" ? "" : active === "active" ? "1" : "0",
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoRedirect>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoRedirect) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.from_path ?? "").trim()) {
      setFormError("The source path is required.");
      return;
    }
    if (!String(values.to_path ?? "").trim()) {
      setFormError("The target path is required.");
      return;
    }

    const body = { ...values, status_code: Number(values.status_code) };

    const result = await run(() =>
      editing
        ? api(`/seo/redirects/${editing.id}`, { method: "PATCH", body })
        : api("/seo/redirects", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Redirect updated." : "Redirect created.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/redirects/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Redirect removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Redirects"
        description="The 301 and 302 rules used when a URL changes. A redirect to itself, or a chain of redirects, is refused by the server."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add redirect
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Redirect rules"
        description="The hit count is recorded by the server when the rule is served."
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
              aria-label="Search redirects"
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
              title="No redirects yet"
              description="Add a rule whenever a public URL changes, so the old link keeps working."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Hits</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.from_path}</TableCell>
                    <TableCell className="font-mono text-xs">{row.to_path}</TableCell>
                    <TableCell>{row.status_code}</TableCell>
                    <TableCell>{row.hit_count}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit the redirect of ${row.from_path}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove the redirect of ${row.from_path}`}>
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
        title={editing ? "Edit redirect" : "Add redirect"}
        description="Both paths are stored with a leading slash. Use 301 for a permanent move and 302 for a temporary one."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Create redirect"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this redirect?"
        description={`The rule ${deleting?.from_path ?? ""} will stop being served.`}
        confirmLabel="Remove redirect"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
