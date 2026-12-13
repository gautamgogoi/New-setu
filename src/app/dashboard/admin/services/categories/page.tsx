"use client";

import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  archiveComposerCategory,
  composerCategories,
  deleteComposerCategory,
  reorderComposerCategories,
} from "@/components/dashboard/admin/composer-api";
import { ComposerCategoryDialog } from "@/components/dashboard/admin/composer-category-dialog";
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
} from "@/components/dashboard/shared";
import type { ComposerCategory } from "@/components/dashboard/admin/composer-types";

/**
 * The admin category manager.
 *
 * Categories are never destroyed while they hold services or subcategories —
 * they are archived instead, so the historical catalogue stays intact.
 */
export default function AdminCategoriesPage() {
  const [categories, setCategories] = React.useState<ComposerCategory[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [collapsed, setCollapsed] = React.useState<Record<number, boolean>>({});
  const [deleting, setDeleting] = React.useState<ComposerCategory | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [dialogParentId, setDialogParentId] = React.useState<number | null>(null);
  const [dialogParentName, setDialogParentName] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<ComposerCategory | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await composerCategories();
      setCategories(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const roots = React.useMemo(
    () => categories.filter((category) => !category.parent_id),
    [categories],
  );

  const childrenOf = React.useCallback(
    (parentId: number) => categories.filter((category) => category.parent_id === parentId),
    [categories],
  );

  const visibleRoots = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return roots;

    return categories.filter(
      (category) =>
        category.name.toLowerCase().includes(needle) ||
        (category.code ?? "").toLowerCase().includes(needle),
    );
  }, [roots, categories, search]);

  const move = async (category: ComposerCategory, direction: -1 | 1) => {
    const siblings = childrenOf(category.parent_id ?? 0);
    const index = siblings.findIndex((row) => row.id === category.id);
    const target = siblings[index + direction];

    if (!target) return;

    // Swap the two rows' display orders.
    const order = siblings.map((row) => ({
      id: row.id,
      sort_order:
        row.id === category.id
          ? target.sort_order
          : row.id === target.id
            ? category.sort_order
            : row.sort_order,
    }));

    try {
      await reorderComposerCategories(order);
      await load();
      toast.success("Category order updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reorder the categories.");
    }
  };

  const toggleArchive = async (category: ComposerCategory) => {
    try {
      await archiveComposerCategory(category.id, !category.is_archived);
      toast.success(category.is_archived ? "Category restored" : "Category archived");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the category.");
    }
  };

  const remove = async () => {
    if (!deleting) return;

    setBusy(true);
    try {
      await deleteComposerCategory(deleting.id);
      toast.success("Category deleted");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the category.");
    } finally {
      setBusy(false);
    }
  };

  const openCreate = (parentId: number | null, parentName: string | null) => {
    setEditing(null);
    setDialogParentId(parentId);
    setDialogParentName(parentName);
    setDialogOpen(true);
  };

  const openEdit = (category: ComposerCategory) => {
    setEditing(category);
    setDialogParentId(category.parent_id);
    setDialogParentName(null);
    setDialogOpen(true);
  };

  const renderRow = (category: ComposerCategory, depth: number) => {
    const children = childrenOf(category.id);
    const isCollapsed = collapsed[category.id];
    const canDelete = category.services_count === 0 && category.children_count === 0;

    return (
      <li key={category.id} className="border-b border-border last:border-b-0">
        <div
          className="flex flex-wrap items-center gap-3 py-3"
          style={{ paddingLeft: depth * 16 }}
        >
          {children.length ? (
            <button
              type="button"
              onClick={() => setCollapsed((c) => ({ ...c, [category.id]: !c[category.id] }))}
              aria-label={isCollapsed ? `Expand ${category.name}` : `Collapse ${category.name}`}
              className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-brand-surface"
            >
              {isCollapsed ? (
                <ChevronRight className="size-4" aria-hidden />
              ) : (
                <ChevronDown className="size-4" aria-hidden />
              )}
            </button>
          ) : (
            <span className="size-8 shrink-0" aria-hidden />
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{category.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {category.code ?? "No code"} · {category.services_count} services ·{" "}
              {category.children_count} subcategories
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={category.is_active ? "ACTIVE" : "INACTIVE"} />
            <StatusBadge status={category.is_published ? "PUBLISHED" : "DRAFT"} />
            <StatusBadge status={category.is_visible ? "ON MARKETPLACE" : "HIDDEN"} />
            {category.is_archived ? <StatusBadge status="ARCHIVED" /> : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void move(category, -1)}
              aria-label={`Move ${category.name} up`}
              disabled={depth > 0}
            >
              <ChevronRight className="size-4 -rotate-90" aria-hidden />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void move(category, 1)}
              aria-label={`Move ${category.name} down`}
              disabled={depth > 0}
            >
              <ChevronRight className="size-4 rotate-90" aria-hidden />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openEdit(category)}
              aria-label={`Edit ${category.name}`}
            >
              <Pencil className="size-4" aria-hidden />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openCreate(category.id, category.name)}
              aria-label={`Add a subcategory under ${category.name}`}
            >
              <Plus className="size-4" aria-hidden />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void toggleArchive(category)}
              aria-label={category.is_archived ? "Restore category" : "Archive category"}
            >
              {category.is_archived ? (
                <ArchiveRestore className="size-4" aria-hidden />
              ) : (
                <Archive className="size-4" aria-hidden />
              )}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDeleting(category)}
              aria-label={`Delete ${category.name}`}
              disabled={!canDelete}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        </div>

        {children.length && !isCollapsed ? (
          <ul>
            {children.map((child) => (
              <li key={child.id}>{renderRow(child, depth + 1)}</li>
            ))}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage categories"
        description="Group the marketplace services. Categories in use are archived, never deleted."
        actions={
          <>
            <RefreshButton onClick={() => void load()} pending={loading} />
            <Button onClick={() => openCreate(null, null)}>
              <Plus className="size-4" aria-hidden />
              Create category
            </Button>
          </>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <SectionCard
        title="Category tree"
        description="Archived categories are hidden from the marketplace but keep their history."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading categories…</p>
        ) : visibleRoots.length === 0 ? (
          <EmptyState
            title="No categories"
            description="Create the first category to group your marketplace services."
          />
        ) : (
          <>
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories…"
              aria-label="Search categories"
              className="mb-3 h-11 text-base"
            />

            <ul>
              {visibleRoots.map((category) => (
                <li key={category.id}>{renderRow(category, 0)}</li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <ComposerCategoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        parentId={dialogParentId}
        parentName={dialogParentName}
        editing={editing}
        onCreated={(category) =>
          setCategories((current) =>
            current.some((row) => row.id === category.id)
              ? current.map((row) => (row.id === category.id ? category : row))
              : [...current, category],
          )
        }
        onSaved={(category) =>
          setCategories((current) =>
            current.map((row) => (row.id === category.id ? category : row)),
          )
        }
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete category"
        description={
          deleting
            ? `“${deleting.name}” will be permanently deleted. This is only possible because it has no services and no subcategories.`
            : ""
        }
        confirmLabel="Delete"
        pending={busy}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
