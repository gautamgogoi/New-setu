"use client";

import * as React from "react";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { api, type Paginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SearchInput,
  StatusBadge,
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
import type { BlogPost } from "@/components/dashboard/types";

type BlogForm = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  featured_image: File | null;
};

const EMPTY: BlogForm = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "",
  seo_title: "",
  meta_description: "",
  focus_keyword: "",
  featured_image: null,
};

export default function BlogAdminPage() {
  const [search, setSearch] = React.useState("");
  const posts = useResource<Paginated<BlogPost>>(`/blog?search=${encodeURIComponent(search.trim())}`);
  const categories = useResource<Paginated<{ id: number; name?: string; title?: string }>>("/blog/categories");

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BlogPost | null>(null);
  const [form, setForm] = React.useState<BlogForm>(EMPTY);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [publishing, setPublishing] = React.useState<BlogPost | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
    setFieldErrors({});
    setOpen(true);
  };

  const openEdit = (post: BlogPost) => {
    setEditing(post);
    setForm({
      title: post.title ?? "",
      slug: post.slug ?? "",
      excerpt: post.excerpt ?? "",
      content: post.content ?? "",
      category: post.category ?? (post.category_id ? String(post.category_id) : ""),
      seo_title: post.seo_title ?? "",
      meta_description: post.meta_description ?? "",
      focus_keyword: post.focus_keyword ?? "",
      featured_image: null,
    });
    setError(null);
    setFieldErrors({});
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      const payload = new FormData();
      payload.append("title", form.title);
      payload.append("slug", form.slug);
      payload.append("excerpt", form.excerpt);
      payload.append("content", form.content);
      if (form.category) payload.append("category", form.category);
      payload.append("seo_title", form.seo_title);
      payload.append("meta_description", form.meta_description);
      payload.append("focus_keyword", form.focus_keyword);
      if (form.featured_image) payload.append("featured_image", form.featured_image);
      if (editing) payload.append("id", String(editing.id));

      if (editing) {
        await api("/blog", { method: "PATCH", formData: payload });
        toast.success("Post updated");
      } else {
        await api("/blog", { method: "POST", formData: payload });
        toast.success("Post created as draft");
      }
      setOpen(false);
      await posts.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the post";
      setError(message);
      if (err && typeof err === "object" && "fieldErrors" in err) {
        const fe = (err as { fieldErrors?: Record<string, string[]> }).fieldErrors ?? {};
        const mapped: Record<string, string> = {};
        Object.entries(fe).forEach(([k, v]) => {
          if (v && v.length) mapped[k] = v[0];
        });
        setFieldErrors(mapped);
      }
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async () => {
    if (!publishing) return;
    setSaving(true);
    try {
      const publish = (publishing.status ?? "DRAFT").toUpperCase() === "PUBLISHED";
      await api(`/blog/${publishing.id}/${publish ? "unpublish" : "publish"}`, {
        method: "POST",
        body: {},
      });
      toast.success(publish ? "Post unpublished" : "Post published");
      setPublishing(null);
      await posts.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the post");
    } finally {
      setSaving(false);
    }
  };

  const rows = posts.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog"
        description="Publish articles that build trust with partners and customers."
        actions={
          <>
            <RefreshButton onClick={() => void posts.reload()} pending={posts.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden />
              New post
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="max-w-sm">
            <Label htmlFor="blog-search" className="sr-only">
              Search posts
            </Label>
            <SearchInput id="blog-search" value={search} onChange={setSearch} placeholder="Search posts…" />
          </div>

          {posts.error ? (
            <ErrorBanner message={posts.error} onRetry={() => void posts.reload()} />
          ) : posts.loading && rows.length === 0 ? (
            <TableSkeleton cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState title="No posts yet" description="Write your first article to get started." />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((post) => {
                    const published = (post.status ?? "").toUpperCase() === "PUBLISHED";
                    return (
                      <TableRow key={post.id}>
                        <TableCell>
                          <p className="font-medium">{post.title ?? "Untitled"}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            /{post.slug ?? "—"}
                          </p>
                        </TableCell>
                        <TableCell className="text-sm">{post.category ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(post.updated_at ?? post.published_at ?? post.created_at)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={post.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEdit(post)}
                              aria-label={`Edit ${post.title ?? "post"}`}
                            >
                              <Pencil className="size-4" aria-hidden />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant={published ? "outline" : "default"}
                              onClick={() => setPublishing(post)}
                            >
                              {published ? (
                                <>
                                  <EyeOff className="size-4" aria-hidden />
                                  Unpublish
                                </>
                              ) : (
                                <>
                                  <Eye className="size-4" aria-hidden />
                                  Publish
                                </>
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit post" : "New post"}</DialogTitle>
            <DialogDescription>
              Posts are saved as drafts until you publish them.
            </DialogDescription>
          </DialogHeader>
          {error ? <InlineError message={error} /> : null}
          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Field label="Title" htmlFor="post-title" required error={fieldErrors.title} className="sm:col-span-2">
              <Input
                id="post-title"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    title: e.target.value,
                    slug:
                      f.slug ||
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                  }))
                }
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Slug" htmlFor="post-slug" error={fieldErrors.slug}>
              <Input
                id="post-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Category" htmlFor="post-category">
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger id="post-category" className="h-11 w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {(categories.data?.data ?? []).map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name ?? cat.title ?? `Category ${cat.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Excerpt" htmlFor="post-excerpt" className="sm:col-span-2">
              <Textarea
                id="post-excerpt"
                value={form.excerpt}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Content" htmlFor="post-content" className="sm:col-span-2">
              <Textarea
                id="post-content"
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                className="min-h-48 text-base"
              />
            </Field>
            <Field label="SEO title" htmlFor="post-seo" className="sm:col-span-2">
              <Input
                id="post-seo"
                value={form.seo_title}
                onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Meta description" htmlFor="post-meta" className="sm:col-span-2">
              <Textarea
                id="post-meta"
                value={form.meta_description}
                onChange={(e) => setForm((f) => ({ ...f, meta_description: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Focus keyword" htmlFor="post-keyword">
              <Input
                id="post-keyword"
                value={form.focus_keyword}
                onChange={(e) => setForm((f) => ({ ...f, focus_keyword: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Featured image" htmlFor="post-image" hint="PNG or JPG, up to 2MB.">
              <Input
                id="post-image"
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) =>
                  setForm((f) => ({ ...f, featured_image: e.target.files?.[0] ?? null }))
                }
                className="h-11 text-base"
              />
            </Field>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create draft"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={publishing !== null}
        onOpenChange={(o) => !o && setPublishing(null)}
        title={
          (publishing?.status ?? "").toUpperCase() === "PUBLISHED" ? "Unpublish post" : "Publish post"
        }
        description={
          publishing
            ? `You are about to ${
                (publishing.status ?? "").toUpperCase() === "PUBLISHED" ? "unpublish" : "publish"
              } “${publishing.title ?? "this post"}”.`
            : ""
        }
        confirmLabel={
          (publishing?.status ?? "").toUpperCase() === "PUBLISHED" ? "Unpublish" : "Publish"
        }
        destructive={false}
        pending={saving}
        onConfirm={() => void togglePublish()}
      />
    </div>
  );
}
