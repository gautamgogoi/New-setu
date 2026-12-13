"use client";

import * as React from "react";
import { toast } from "sonner";

import { api, ApiRequestError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field, InlineError } from "@/components/dashboard/shared";
import {
  createComposerCategory,
  type ComposerCategoryPayload,
} from "@/components/dashboard/admin/composer-api";
import type { ComposerCategory } from "@/components/dashboard/admin/composer-types";

/**
 * The Create / Edit category dialog used by the service composer.
 *
 * The dialog never leaves the Add New Service screen. When the admin chooses
 * "Save & Select", the new category is returned to the caller so it can be
 * selected straight away and added to the dropdown without a page reload.
 */
export function ComposerCategoryDialog({
  open,
  onOpenChange,
  parentId,
  parentName,
  editing,
  onCreated,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentId: number | null;
  parentName?: string | null;
  editing?: ComposerCategory | null;
  onCreated?: (category: ComposerCategory) => void;
  onSaved?: (category: ComposerCategory) => void;
}) {
  const [form, setForm] = React.useState<ComposerCategoryPayload>({
    name: "",
    code: "",
    description: "",
    icon: "",
    image_path: "",
    sort_order: 0,
    is_active: true,
    is_published: true,
    is_visible: true,
    seo_title: "",
    seo_description: "",
  });
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!open) return;

      if (editing) {
        setForm({
          name: editing.name,
          code: editing.code ?? "",
          parent_id: editing.parent_id,
          description: editing.description ?? "",
          icon: editing.icon ?? "",
          image_path: editing.image_path ?? "",
          sort_order: editing.sort_order,
          is_active: editing.is_active,
          is_published: editing.is_published,
          is_visible: editing.is_visible,
          seo_title: editing.seo_title ?? "",
          seo_description: editing.seo_description ?? "",
        });
      } else {
        setForm({
          name: "",
          code: "",
          parent_id: parentId,
          description: "",
          icon: "",
          image_path: "",
          sort_order: 0,
          is_active: true,
          is_published: true,
          is_visible: true,
          seo_title: "",
          seo_description: "",
        });
      }

      setError(null);
      setFieldErrors({});
    });
  }, [open, editing, parentId]);

  const submit = async (selectAfter: boolean) => {
    setSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      const payload: ComposerCategoryPayload = {
        ...form,
        name: form.name.trim(),
        code: form.code?.trim() || null,
        description: form.description?.trim() || null,
        icon: form.icon?.trim() || null,
        image_path: form.image_path?.trim() || null,
        seo_title: form.seo_title?.trim() || null,
        seo_description: form.seo_description?.trim() || null,
      };

      if (editing) {
        const { data } = await api<{ data: ComposerCategory }>(
          `/admin/service-composer/categories/${editing.id}`,
          { method: "PATCH", body: payload },
        );
        toast.success("Category updated");
        onSaved?.(data);
        onOpenChange(false);
        return;
      }

      const { data } = await createComposerCategory(payload);

      toast.success(selectAfter ? "Category created and selected" : "Category created");

      if (selectAfter) {
        onCreated?.(data);
      } else {
        onSaved?.(data);
      }

      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save category";
      setError(message);

      if (err instanceof ApiRequestError) {
        const mapped: Record<string, string> = {};
        Object.entries(err.fieldErrors).forEach(([key, list]) => {
          if (list && list.length) mapped[key] = list[0];
        });
        setFieldErrors(mapped);
      }
    } finally {
      setSaving(false);
    }
  };

  const isEditing = Boolean(editing);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit category" : "Create new category"}</DialogTitle>
          <DialogDescription>
            {parentName
              ? `This will be created under “${parentName}”.`
              : "Categories group the services shown in the marketplace."}
          </DialogDescription>
        </DialogHeader>

        {error ? <InlineError message={error} /> : null}

        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(false);
          }}
        >
          <Field label="Category name" htmlFor="cat-name" required error={fieldErrors.name}>
            <Input
              id="cat-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="h-11 text-base"
              required
            />
          </Field>

          <Field
            label="Category code"
            htmlFor="cat-code"
            error={fieldErrors.code}
            hint="A short unique code used in reports and exports."
          >
            <Input
              id="cat-code"
              value={form.code ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Description" htmlFor="cat-desc" className="sm:col-span-2">
            <Textarea
              id="cat-desc"
              value={form.description ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="min-h-20 text-base"
            />
          </Field>

          <Field label="Icon" htmlFor="cat-icon" hint="Lucide icon name, e.g. FileText.">
            <Input
              id="cat-icon"
              value={form.icon ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Image path" htmlFor="cat-image" hint="Path or URL of the category image.">
            <Input
              id="cat-image"
              value={form.image_path ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, image_path: e.target.value }))}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Display order" htmlFor="cat-order">
            <Input
              id="cat-order"
              type="number"
              min={0}
              value={form.sort_order ?? 0}
              onChange={(e) =>
                setForm((f) => ({ ...f, sort_order: Number(e.target.value) || 0 }))
              }
              className="h-11 text-base"
            />
          </Field>

          <div className="flex flex-col gap-3 justify-center">
            <div className="flex items-center gap-3">
              <Switch
                id="cat-active"
                checked={form.is_active ?? true}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_active: checked }))}
              />
              <Label htmlFor="cat-active">Active</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="cat-published"
                checked={form.is_published ?? true}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_published: checked }))}
              />
              <Label htmlFor="cat-published">Published</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="cat-visible"
                checked={form.is_visible ?? true}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_visible: checked }))}
              />
              <Label htmlFor="cat-visible">Show on marketplace</Label>
            </div>
          </div>

          <Field label="SEO title" htmlFor="cat-seo-title">
            <Input
              id="cat-seo-title"
              value={form.seo_title ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))}
              className="h-11 text-base"
            />
          </Field>

          <Field label="SEO description" htmlFor="cat-seo-desc">
            <Input
              id="cat-seo-desc"
              value={form.seo_description ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))}
              className="h-11 text-base"
            />
          </Field>

          <DialogFooter className="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? "Saving…" : "Save category"}
            </Button>
            {!isEditing ? (
              <Button
                type="button"
                onClick={() => void submit(true)}
                disabled={saving || !form.name.trim()}
              >
                {saving ? "Saving…" : "Save & select category"}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
