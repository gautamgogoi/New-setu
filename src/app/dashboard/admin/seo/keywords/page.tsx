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
import { seoApi, type SeoKeyword } from "@/components/dashboard/seo-api";
import { SeoKeywordMappingsPanel } from "@/components/dashboard/seo-keyword-mappings";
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

const CATEGORIES = [
  { value: "brand", label: "Brand" },
  { value: "business", label: "Business" },
  { value: "credit", label: "Credit" },
  { value: "loan", label: "Loan" },
  { value: "tax", label: "Tax" },
  { value: "local", label: "Local" },
  { value: "long_tail", label: "Long tail" },
];

const INTENTS = [
  { value: "informational", label: "Informational" },
  { value: "commercial", label: "Commercial" },
  { value: "transactional", label: "Transactional" },
  { value: "navigational", label: "Navigational" },
];

const KEYWORD_FIELDS: SeoFieldDef[] = [
  { name: "keyword", label: "Keyword", type: "text", required: true, className: "sm:col-span-2" },
  { name: "category", label: "Category", type: "select", options: CATEGORIES, required: true },
  { name: "intent", label: "Search intent", type: "select", options: INTENTS, required: true },
  {
    name: "volume_score",
    label: "Relative volume score",
    type: "number",
    required: true,
    hint: "A score from 0 to 100, not a search count.",
  },
  {
    name: "difficulty_score",
    label: "Relative difficulty score",
    type: "number",
    required: true,
    hint: "A score from 0 to 100, not a ranking forecast.",
  },
  { name: "notes", label: "Notes", type: "textarea" },
  { name: "is_active", label: "Active", type: "switch" },
];

const EMPTY_KEYWORD: SeoFormValues = {
  keyword: "",
  category: "business",
  intent: "commercial",
  volume_score: "10",
  difficulty_score: "10",
  notes: "",
  is_active: true,
};

export default function SeoKeywordsPage() {
  const [category, setCategory] = React.useState("ALL");
  const [intent, setIntent] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<SeoKeyword | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY_KEYWORD);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoKeyword | null>(null);
  const { pending, run } = useAction();

  const path = `/seo/keywords${qs({
    category: category === "ALL" ? "" : category,
    intent: intent === "ALL" ? "" : intent,
    search: search.trim(),
    page,
  })}`;

  const list = useResource<Paginated<SeoKeyword>>(path);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const openCreate = React.useCallback(() => {
    setEditing(null);
    setValues(EMPTY_KEYWORD);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((row: SeoKeyword) => {
    setEditing(row);
    setValues({
      keyword: row.keyword,
      category: row.category,
      intent: row.intent,
      volume_score: String(row.volume_score),
      difficulty_score: String(row.difficulty_score),
      notes: row.notes ?? "",
      is_active: row.is_active,
    });
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.keyword ?? "").trim()) {
      setFormError("The keyword is required.");
      return;
    }

    const body = {
      ...values,
      volume_score: Number(values.volume_score),
      difficulty_score: Number(values.difficulty_score),
    };

    const result = await run(() =>
      editing
        ? api(`/seo/keywords/${editing.id}`, { method: "PATCH", body })
        : api("/seo/keywords", { method: "POST", body }),
    );

    if (result !== undefined) {
      setDialogOpen(false);
      toast.success(editing ? "Keyword updated." : "Keyword added.");
      await list.reload();
    }
  }, [values, editing, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/keywords/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Keyword removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Keyword Library"
        description="The keywords SetuServe targets. The volume and difficulty are relative scores between 0 and 100 and never a search count or a ranking promise."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Add keyword
            </Button>
          </div>
        }
      />

      {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.reload()} /> : null}

      <SectionCard
        title="Keywords"
        description="Sorted by the relative volume score."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search a keyword"
              className="h-9 w-[190px]"
              aria-label="Search keywords"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCategory((current) => {
                  const index = CATEGORIES.findIndex((item) => item.value === current);
                  if (current === "ALL") return CATEGORIES[0].value;
                  return index === CATEGORIES.length - 1 ? "ALL" : CATEGORIES[index + 1].value;
                });
                setPage(1);
              }}
            >
              {category === "ALL" ? "All categories" : CATEGORIES.find((i) => i.value === category)?.label}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIntent((current) => {
                  const index = INTENTS.findIndex((item) => item.value === current);
                  if (current === "ALL") return INTENTS[0].value;
                  return index === INTENTS.length - 1 ? "ALL" : INTENTS[index + 1].value;
                });
                setPage(1);
              }}
            >
              {intent === "ALL" ? "All intents" : INTENTS.find((i) => i.value === intent)?.label}
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={6} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No keywords yet"
              description="Add the keywords SetuServe should target so each page can be mapped to one primary keyword."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Keyword</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Intent</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>Difficulty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.keyword}</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell>{row.intent}</TableCell>
                    <TableCell>{row.volume_score}</TableCell>
                    <TableCell>{row.difficulty_score}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={row.is_active ? "active" : "inactive"}
                        label={row.is_active ? "Active" : "Inactive"}
                      />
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
                          aria-label={`Delete keyword ${row.keyword}`}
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

      <SeoKeywordMappingsPanel />

      <SeoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit keyword" : "Add keyword"}
        description="The scores are relative to the other keywords in this library."
        fields={KEYWORD_FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel={editing ? "Save changes" : "Add keyword"}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this keyword?"
        description={`The keyword ${deleting?.keyword ?? ""} and its mappings to pages will be removed.`}
        confirmLabel="Remove keyword"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
