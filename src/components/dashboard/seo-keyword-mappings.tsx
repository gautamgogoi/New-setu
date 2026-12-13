"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import {
  SeoFormDialog,
  type SeoFieldDef,
  type SeoFormValues,
} from "@/components/dashboard/seo-form";
import type { SeoKeywordMapping } from "@/components/dashboard/seo-api";
import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
  EmptyState,
  Pager,
  RefreshButton,
  SectionCard,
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

const MAPPING_FIELDS: SeoFieldDef[] = [
  {
    name: "seo_keyword_id",
    label: "Keyword id",
    type: "number",
    required: true,
    hint: "The id of a keyword in the library.",
  },
  { name: "page_type", label: "Page type", type: "select", options: PAGE_TYPES, required: true },
  {
    name: "entity_id",
    label: "Entity id",
    type: "number",
    hint: "Leave empty for a static page.",
  },
  { name: "path", label: "Path", type: "text", placeholder: "/services/gst-registration" },
  {
    name: "is_primary",
    label: "Primary keyword for this page",
    type: "switch",
    hint: "Only one keyword can be the primary one per page.",
  },
];

const EMPTY_MAPPING: SeoFormValues = {
  seo_keyword_id: "",
  page_type: "page",
  entity_id: "",
  path: "",
  is_primary: false,
};

/**
 * The keyword to page mapping.
 *
 * It lives in its own module because a `page.tsx` may only export the page
 * component itself and the known route configuration fields. Keeping it here
 * lets the keywords screen show the mapping without breaking the route.
 */
export function SeoKeywordMappingsPanel() {
  const [page, setPage] = React.useState(1);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [values, setValues] = React.useState<SeoFormValues>(EMPTY_MAPPING);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<SeoKeywordMapping | null>(null);
  const { pending, run } = useAction();

  const list = useResource<Paginated<SeoKeywordMapping>>(`/seo/keyword-mappings${qs({ page })}`);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const change = React.useCallback((name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  const submit = React.useCallback(async () => {
    if (!String(values.seo_keyword_id ?? "").trim()) {
      setFormError("The keyword id is required.");
      return;
    }

    const body = {
      ...values,
      seo_keyword_id: Number(values.seo_keyword_id),
      entity_id: values.entity_id === "" ? null : Number(values.entity_id),
    };

    const result = await run(() => api("/seo/keyword-mappings", { method: "POST", body }));
    if (result !== undefined) {
      setDialogOpen(false);
      setValues(EMPTY_MAPPING);
      toast.success("Keyword mapped to the page.");
      await list.reload();
    }
  }, [values, run, list]);

  const remove = React.useCallback(async () => {
    if (!deleting) return;
    const result = await run(() => api(`/seo/keyword-mappings/${deleting.id}`, { method: "DELETE" }));
    if (result !== undefined) {
      setDeleting(null);
      toast.success("Mapping removed.");
      await list.reload();
    }
  }, [deleting, run, list]);

  return (
    <>
      <SectionCard
        title="Keyword to page mapping"
        description="Which keyword each page targets. Saving a primary keyword clears the previous primary one on the same page."
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
            <Button
              onClick={() => {
                setValues(EMPTY_MAPPING);
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Map keyword
            </Button>
          </div>
        }
      >
        <TableWrap>
          {list.loading && !list.data ? (
            <TableSkeleton rows={5} cols={5} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="Nothing mapped yet"
              description="Map a keyword to the page that should rank for it."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Keyword</TableHead>
                  <TableHead>Page type</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead>Primary</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.keyword ?? `Keyword ${row.seo_keyword_id}`}</TableCell>
                    <TableCell>{row.page_type}</TableCell>
                    <TableCell className="font-mono text-xs">{row.path ?? "—"}</TableCell>
                    <TableCell>{row.is_primary ? "Primary" : "Secondary"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleting(row)}
                        aria-label={`Remove the mapping of ${row.keyword ?? row.seo_keyword_id}`}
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
        title="Map a keyword to a page"
        description="Only one primary keyword is kept per page."
        fields={MAPPING_FIELDS}
        values={values}
        onChange={change}
        onSubmit={() => void submit()}
        pending={pending}
        error={formError}
        submitLabel="Save mapping"
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this mapping?"
        description="The page keeps its metadata, only the keyword mapping is removed."
        confirmLabel="Remove mapping"
        pending={pending}
        onConfirm={() => void remove()}
      />
    </>
  );
}
