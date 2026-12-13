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
import type { SeoFaq } from "@/components/dashboard/seo-api";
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
  { name: "question", label: "Question", type: "text", required: true, className: "sm:col-span-2" },
  { name: "answer", label: "Answer", type: "textarea", rows: 6, required: true, className: "sm:col-span-2" },
  { name: "category", label: "Category", type: "text", required: true, hint: "For example services, fees or partners." },
  { name: "service_id", label: "Service id", type: "number", hint: "Attach the question to one service." },
  { name: "service_category_id", label: "Service category id", type: "number" },
  { name: "seo_location_id", label: "Location id", type: "number", hint: "Attach the question to one location page." },
  { name: "display_order", label: "Display order", type: "number", hint: "Lower numbers appear first." },
  { name: "is_published", label: "Published", type: "switch", className: "sm:col-span-2" },
];

const EMPTY: SeoFormValues = {
  question: "",
  answer: "",
  category: "",
  service_id: "",
  service_category_id: "",
  seo_location_id: "",
  display_order: 0,
  is_published: true,
};

function toForm(row: SeoFaq): SeoFormValues {
  return {
    question: row.question,
    answer: row.answer,
    category: row.category,
    service_id: row.service_id ?? "",
    service_category_id: row.service_category_id ?? "",
    seo_location_id: row.seo_location_id ?? "",
    display_order: String(row.display_order ?? 0),
    is_published: row.is_published,
  };
}

export default function SeoFaqsPage() {
  const [category, setCategory] = React.useState("");
  const [published, setPublished] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoFaq | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoFaq | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/faqs${qs({
    category: category.trim(),
    is_published: published === "ALL" ? "" : published === "published" ? "1" : "0",
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoFaq>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoFaq) => {
    setEditing(row);
    setValues(toForm(row));
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.question ?? "").trim()) {
      setFormError("The question is required.");
      return;
    }
    if (!String(values.category ?? "").trim()) {
      setFormError("The category is required.");
      return;
    }

    const body = {
      ...values,
      service_id: values.service_id === "" ? null : Number(values.service_id),
      service_category_id: values.service_category_id === "" ? null : Number(values.service_category_id),
      seo_location_id: values.seo_location_id === "" ? null : Number(values.seo_location_id),
      display_order: Number(values.display_order ?? 0),
    };

    const result = await run(() =>
      editing
        ? api(`/seo/faqs/${editing.id}`, { method: "PATCH", body })
        : api("/seo/faqs", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Question updated." : "Question added.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/faqs/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Question removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="FAQ Library"
        description="The questions and answers shown on the service, location and help pages. A published question also feeds the FAQ structured data."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add question
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Questions"
        description="The order they are shown in."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search the questions"
              className="h-9 w-[190px]"
              aria-label="Search questions"
            />
            <Input
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              placeholder="Category"
              className="h-9 w-[140px]"
              aria-label="Filter by category"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPublished((current) => (current === "ALL" ? "published" : current === "published" ? "draft" : "ALL"));
                setPage(1);
              }}
            >
              {published === "ALL" ? "Any state" : published === "published" ? "Published" : "Unpublished"}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No questions yet"
              description="Publish the questions your customers ask most, so they appear on the pages and in the structured data."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Question</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.question}</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell>{row.display_order}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.is_published ? "published" : "draft"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(row)} aria-label={`Edit ${row.question}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setDeleting(row)} aria-label={`Remove ${row.question}`}>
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
        title={editing ? "Edit question" : "Add question"}
        description="The slug is generated from the question, so the link stays stable when the wording changes."
        fields={FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Add question"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this question?"
        description={`The question ${deleting?.question ?? ""} will be removed from the pages it appears on.`}
        confirmLabel="Remove question"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
