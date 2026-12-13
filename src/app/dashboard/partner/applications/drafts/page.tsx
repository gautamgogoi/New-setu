"use client";

import * as React from "react";
import Link from "next/link";
import { FileEdit, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerDraft } from "@/components/dashboard/partner-types";
import { formatDateTime } from "@/lib/format";
import { qs } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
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
  useResource,
} from "@/components/dashboard/shared";

export default function PartnerDraftsPage() {
  const [page, setPage] = React.useState(1);
  const [pendingDelete, setPendingDelete] = React.useState<PartnerDraft | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const drafts = useResource<{ data: PartnerDraft[]; meta: { current_page: number; last_page: number; total: number } }>(
    `/partner/portal/drafts${qs({ page, per_page: 20 })}`,
  );

  const rows = drafts.data?.data ?? [];
  const meta = drafts.data?.meta;

  const removeDraft = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await partnerPortal.deleteDraft(pendingDelete.id);
      toast.success("Draft deleted");
      setPendingDelete(null);
      await drafts.reload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "We could not delete this draft. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Draft Applications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Applications you started but have not submitted yet. Resume any of them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton onClick={() => void drafts.reload()} pending={drafts.loading} />
          <Button asChild>
            <Link href="/dashboard/partner/new-application">Start new application</Link>
          </Button>
        </div>
      </div>

      {drafts.error ? (
        <ErrorBanner message={drafts.error} onRetry={() => void drafts.reload()} />
      ) : null}

      <SectionCard
        title="Saved drafts"
        description="Drafts are stored on your account and stay here until you submit or delete them."
      >
        {drafts.loading && !drafts.data ? (
          <TableSkeleton rows={4} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No drafts saved"
            description="When you start an application you can save your progress and come back to it later."
            action={
              <Button asChild>
                <Link href="/dashboard/partner/new-application">Start new application</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Draft</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Last saved</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((draft: PartnerDraft) => (
                    <TableRow key={draft.id}>
                      <TableCell className="font-medium">
                        {draft.title || `Draft #${draft.id}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {draft.service_name ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(draft.last_saved_at ?? draft.updated_at)}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {draft.status ?? "DRAFT"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link
                              href={`/dashboard/partner/new-application?draft=${draft.id}`}
                              className="inline-flex items-center gap-1.5"
                            >
                              <FileEdit className="size-4" aria-hidden />
                              Resume
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPendingDelete(draft)}
                            aria-label={`Delete ${draft.title ?? `draft ${draft.id}`}`}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>

            {meta ? (
              <Pager
                currentPage={meta.current_page}
                lastPage={meta.last_page}
                total={meta.total}
                onPageChange={setPage}
              />
            ) : null}
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this draft?"
        description={`"${
          pendingDelete?.title || `Draft #${pendingDelete?.id}`
        }" will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete draft"
        pending={deleting}
        onConfirm={removeDraft}
      />
    </div>
  );
}
