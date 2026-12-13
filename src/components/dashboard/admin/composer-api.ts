import { api } from "@/lib/api";
import type {
  ComposerCategory,
  ComposerOptions,
  ComposerPreview,
  ComposerService,
  ComposerServiceType,
} from "@/components/dashboard/admin/composer-types";

/**
 * API client for the Admin service composer.
 *
 * Every option the composer shows — categories, tags, providers, forms and
 * service types — is read from the server. Nothing is hardcoded in the
 * frontend, so the catalogue always reflects what the backend holds.
 */

export type ComposerCategoryPayload = {
  name: string;
  code?: string | null;
  parent_id?: number | null;
  description?: string | null;
  icon?: string | null;
  image_path?: string | null;
  sort_order?: number | null;
  is_active?: boolean;
  is_published?: boolean;
  is_visible?: boolean;
  seo_title?: string | null;
  seo_description?: string | null;
};

export function composerOptions() {
  return api<{ data: ComposerOptions }>("/admin/service-composer/options");
}

export function composerCategories() {
  return api<{ data: ComposerCategory[] }>("/admin/service-composer/categories");
}

export function createComposerCategory(body: ComposerCategoryPayload) {
  return api<{ data: ComposerCategory }>("/admin/service-composer/categories", {
    method: "POST",
    body,
  });
}

export function updateComposerCategory(id: number, body: ComposerCategoryPayload) {
  return api<{ data: ComposerCategory }>(`/admin/service-composer/categories/${id}`, {
    method: "PATCH",
    body,
  });
}

export function archiveComposerCategory(id: number, isArchived: boolean) {
  return api<{ data: ComposerCategory }>(`/admin/service-composer/categories/${id}/archive`, {
    method: "POST",
    body: { is_archived: isArchived },
  });
}

export function deleteComposerCategory(id: number) {
  return api<{ data: { deleted: boolean; id: number } }>(
    `/admin/service-composer/categories/${id}`,
    { method: "DELETE" },
  );
}

export function reorderComposerCategories(order: { id: number; sort_order: number }[]) {
  return api<{ data: { reordered: boolean } }>("/admin/service-composer/categories/reorder", {
    method: "POST",
    body: { order },
  });
}

export function composerService(id: number) {
  return api<{ data: ComposerService }>(`/admin/service-composer/services/${id}`);
}

export function createComposerService(body: Record<string, unknown>) {
  return api<{ data: ComposerService }>("/admin/service-composer/services", {
    method: "POST",
    body,
  });
}

export function updateComposerService(id: number, body: Record<string, unknown>) {
  return api<{ data: ComposerService }>(`/admin/service-composer/services/${id}`, {
    method: "PATCH",
    body,
  });
}

export function publishComposerService(id: number) {
  return api<{ data: ComposerService }>(`/admin/service-composer/services/${id}/publish`, {
    method: "POST",
  });
}

export function unpublishComposerService(id: number) {
  return api<{ data: ComposerService }>(`/admin/service-composer/services/${id}/unpublish`, {
    method: "POST",
  });
}

export function composerPreview(body: Record<string, unknown>) {
  return api<{ data: ComposerPreview }>("/admin/service-composer/preview", {
    method: "POST",
    body,
  });
}

export function composerServiceTypes() {
  return api<{ data: ComposerServiceType[] }>("/admin/service-composer/service-types");
}
