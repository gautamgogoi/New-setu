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
import { seoApi, type SeoMetadataRow } from "@/components/dashboard/seo-api";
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

const PAGE_TYPES = [
  { value: "page", label: "Static page" },
  { value: "service", label: "Service" },
  { value: "category", label: "Category" },
  { value: "location", label: "Location" },
  { value: "blog", label: "Blog article" },
];

const FIELDS: SeoFieldDef[] = [
  { name: "page_type", label: "Page type", type: "select", options: PAGE_TYPES, required: true },
  { name: "entity_id", label: "Entity id", type: "number", hint: "Leave empty for a static page." },
  { name: "path", label: "Path", type: "text", required: true, placeholder: "/services/gst-registration" },
  {
    name: "title",
    label: "Title",
    type: "text",
    required: true,
    hint: "Saved up to 70 characters.",
    className: "sm:col-span-2",
  },
  {
    name: "description",
    label: "Description",
    type: "textarea",
    required: true,
    hint: "Saved up to 160 characters.",
  },
  { name: "focus_keyword", label: "Focus keyword", type: "text" },
  {
    name: "secondary_keywords",
    label: "Secondary keywords",
    type: "tags",
    hint: "Separate the keywords with a comma.",
  },
  { name: "slug", label: "Slug", type: "text" },
  { name: "canonical_url", label: "Canonical URL", type: "text" },
  { name: "og_title", label: "Open Graph title", type: "text" },
  { name: "og_description", label: "Open Graph description", type: "textarea" },
  { name: "og_image", label: "Open Graph image", type: "text" },
  {
    name: "twitter_card",
    label: "Twitter card",
    type: "select",
    options: [
      { value: "summary", label: "Summary" },
      { value: "summary_large_image", label: "Summary with large image" },
    ],
  },
  {
    name: "robots",
    label: "Robots",
    type: "select",
    options: [
      { value: "index", label: "Index — allow search engines" },
      { value: "noindex", label: "Noindex — keep out of the index" },
    ],
  },
  { name: "is_follow", label: "Follow links on this page", type: "switch" },
  { name: "schema_type", label: "Structured data type", type: "text" },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "published", label: "Published" },
      { value: "draft", label: "Draft" },
    ],
  },
];

const EMPTY: SeoFormValues = {
  page_type: "page",
  entity_id: "",
  path: "",
  title: "",
  description: "",
  focus_keyword: "",
  secondary_keywords: [],
  slug: "",
  canonical_url: "",
  og_title: "",
  og_description: "",
  og_image: "",
  twitter_card: "summary_large_image",
  robots: "index",
  is_follow: true,
  schema_type: "",
  status: "published",
};

function toForm(row: SeoMetadataRow): SeoFormValues {
  return {
    page_type: row.page_type,
    entity_id: row.entity_id ?? "",
    path: row.path,
    title: row.title,
    description: row.description,
    focus_keyword: row.focus_keyword ?? "",
    secondary_keywords: row.secondary_keywords ?? [],
    slug: row.slug ?? "",
    canonical_url: row.canonical_url ?? "",
    og_title: row.og_title ?? "",
    og_description: row.og_description ?? "",
    og_image: row.og_image ?? "",
    twitter_card: row.twitter_card,
    robots: row.robots,
    is_follow: row.is_follow,
    schema_type: row.schema_type ?? "",
    status: row.status,
  };
}

export default function SeoMetadataPage() {
  const [pageType, setPageType] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoMetadataRow | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoMetadataRow | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/metadata${qs({
    page_type: pageType === "ALL" ? "" : pageType,
    status: status === "ALL" ? "" : status,
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoMetadataRow>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoMetadataRow) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.title ?? "").trim()) {
      setFormError("The title is required.");
      return;
    }
    if (!String(values.description ?? "").trim()) {
      setFormError("The description is required.");
      return;
    }
    if (!String(values.path ?? "").trim()) {
      setFormError("The path is required.");
      return;
    }

    const body = {
      ...values,
      entity_id: values.entity_id === "" ? null : Number(values.entity_id),
    };

    const result = await run(() =>
      editing
        ? api(`/seo/metadata/${editing.id}`, { method: "PATCH", body })
        : api("/seo/metadata", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Metadata updated." : "Metadata saved.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/metadata/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Metadata removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Page Metadata"
        description="The title, description, canonical and social tags of every public page. Saving the same page again updates the existing row."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add metadata
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Metadata rows"
        description="Newest first. A page falls back to its own columns when no row exists."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Path or title"
              className="h-9 w-[200px]"
              aria-label="Search metadata"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPageType((current) => (current === "ALL" ? "service" : current === "service" ? "page" : "ALL"));
                setPage(1);
              }}
            >
              {pageType === "ALL" ? "All types" : PAGE_TYPES.find((item) => item.value === pageType)?.label}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStatus((current) =>
                  current === "ALL" ? "published" : current === "published" ? "draft" : "ALL",
                );
                setPage(1);
              }}
            >
              {status === "ALL" ? "All statuses" : status === "published" ? "Published" : "Draft"}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No metadata saved yet"
              description="Add the title and description of a page to override what the page itself shows."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Path</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.path}</TableCell>
                    <TableCell>{row.page_type}</TableCell>
                    <TableCell className="max-w-[280px] truncate">{row.title}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} label={row.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
                          <Pencil className="size-4" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(row)}
                          aria-label={`Delete metadata for ${row.path}`}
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

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit page metadata" : "Add page metadata"}
        description="The title is saved up to 70 characters and the description up to 160."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Save metadata"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this metadata?"
        description={`The page ${deleting?.path ?? ""} will fall back to its own title and description.`}
        confirmLabel="Remove metadata"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
