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
import type { SeoContent } from "@/components/dashboard/seo-api";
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

const CONTENT_TYPES = [
  { value: "guide", label: "Guide" },
  { value: "article", label: "Article" },
  { value: "landing_page", label: "Landing page" },
  { value: "help_article", label: "Help article" },
  { value: "legal_policy", label: "Legal policy" },
];

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
];

const FOOTER_CATEGORIES = [
  { value: "privacy", label: "Privacy & Data Protection" },
  { value: "legal", label: "Legal & Compliance" },
  { value: "payments", label: "Payments & Financial Policies" },
  { value: "agreements", label: "Partner & Business Agreements" },
];

const LOCALES = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "as", label: "Assamese" },
];

const FIELDS: SeoFieldDef[] = [
  { name: "content_type", label: "Content type", type: "select", options: CONTENT_TYPES, required: true },
  { name: "title", label: "Title", type: "text", required: true, className: "sm:col-span-2" },
  { name: "slug", label: "Slug", type: "text", hint: "Leave empty to build it from the title." },
  { name: "path", label: "Public path", type: "text", hint: "Leave empty for /{slug}." },
  { name: "excerpt", label: "Excerpt", type: "textarea", className: "sm:col-span-2" },
  {
    name: "body",
    label: "Body",
    type: "textarea",
    rows: 12,
    hint: "Plain HTML is accepted. For a policy, use ## headings for the sections.",
    className: "sm:col-span-2",
  },
  { name: "meta_title", label: "Meta title", type: "text" },
  { name: "meta_description", label: "Meta description", type: "textarea" },
  { name: "focus_keyword", label: "Focus keyword", type: "text" },
  { name: "canonical_url", label: "Canonical URL", type: "text" },
  { name: "og_image", label: "Open Graph image", type: "text" },
  { name: "schema_type", label: "Structured data type", type: "text" },
  { name: "status", label: "Status", type: "select", options: STATUSES, required: true },
  {
    name: "category",
    label: "Footer category",
    type: "select",
    options: FOOTER_CATEGORIES,
    hint: "Decides the footer column this policy appears under.",
  },
  {
    name: "locale",
    label: "Language",
    type: "select",
    options: LOCALES,
    hint: "A translation carries the language as a suffix of the slug.",
  },
  { name: "effective_date", label: "Effective date", type: "date" },
  {
    name: "footer_visible",
    label: "Show in the footer",
    type: "switch",
    hint: "A published policy is listed in the footer only when this is on.",
  },
  { name: "footer_order", label: "Footer order", type: "number" },
];

const EMPTY: SeoFormValues = {
  content_type: "guide",
  title: "",
  slug: "",
  path: "",
  excerpt: "",
  body: "",
  meta_title: "",
  meta_description: "",
  focus_keyword: "",
  canonical_url: "",
  og_image: "",
  schema_type: "",
  status: "draft",
  category: "",
  locale: "en",
  effective_date: "",
  footer_visible: false,
  footer_order: 0,
};

function toForm(row: SeoContent): SeoFormValues {
  return {
    content_type: row.content_type,
    title: row.title,
    slug: row.slug ?? "",
    path: row.path ?? "",
    excerpt: row.excerpt ?? "",
    body: row.body ?? "",
    meta_title: row.meta_title ?? "",
    meta_description: row.meta_description ?? "",
    focus_keyword: row.focus_keyword ?? "",
    canonical_url: row.canonical_url ?? "",
    og_image: row.og_image ?? "",
    schema_type: row.schema_type ?? "",
    status: row.status,
    category: row.category ?? "",
    locale: row.locale ?? "en",
    effective_date: row.effective_date ?? "",
    footer_visible: Boolean(row.footer_visible),
    footer_order: row.footer_order ?? 0,
  };
}

export default function SeoContentPage() {
  const [contentType, setContentType] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoContent | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoContent | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/contents${qs({
    content_type: contentType === "ALL" ? "" : contentType,
    status: status === "ALL" ? "" : status,
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoContent>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoContent) => {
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

    const result = await run(() =>
      editing
        ? api(`/seo/contents/${editing.id}`, { method: "PATCH", body: values })
        : api("/seo/contents", { method: "POST", body: values }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Content updated." : "Content created.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/contents/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Content removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content Library"
        description="The editorial pages of the site. A published page is served from the public content endpoint and can be listed in the sitemap."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add content
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Content pages"
        description="Most recently updated first."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Title or slug"
              className="h-9 w-[200px]"
              aria-label="Search content"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setContentType((current) => (current === "ALL" ? "guide" : current === "guide" ? "article" : "ALL"));
                setPage(1);
              }}
            >
              {contentType === "ALL" ? "All types" : CONTENT_TYPES.find((item) => item.value === contentType)?.label}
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
            <TableSkeleton rows={6} cols={7} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No content yet"
              description="Write the guide, article or landing page you want the site to publish."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead>Footer</TableHead>
                  <TableHead>Words</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell>{row.content_type.replace(/_/g, " ")}</TableCell>
                    <TableCell className="font-mono text-xs">{row.path}</TableCell>
                    <TableCell className="text-xs">
                      {row.footer_visible ? (
                        <span className="font-medium">
                          {FOOTER_CATEGORIES.find((item) => item.value === row.category)?.label ??
                            row.category}
                          <span className="block text-muted-foreground">
                            {(row.locale ?? "en").toUpperCase()} · #{row.footer_order}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Not in the footer</span>
                      )}
                    </TableCell>
                    <TableCell>{row.word_count}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.title}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove ${row.title}`}>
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
        title={editing ? "Edit content" : "Add content"}
        description="A draft is never served publicly and never appears in the sitemap."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Create content"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this content page?"
        description={`The page ${deleting?.title ?? ""} will be deleted.`}
        confirmLabel="Remove content"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
