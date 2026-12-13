"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";

import { api, type Paginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatusBadge,
  TableSkeleton,
  useResource,
} from "@/components/dashboard/shared";
import type {
  AiGenerateResult,
  FormDefinition,
  FormDetail,
  FormField,
  FormFieldType,
  FormSection,
  Service,
} from "@/components/dashboard/types";

const PALETTE: { type: FormFieldType; label: string }[] = [
  { type: "short_text", label: "Short text" },
  { type: "long_text", label: "Long text" },
  { type: "number", label: "Number" },
  { type: "mobile", label: "Mobile" },
  { type: "email", label: "Email" },
  { type: "date", label: "Date" },
  { type: "dropdown", label: "Dropdown" },
  { type: "multi_select", label: "Multi-select" },
  { type: "radio", label: "Radio" },
  { type: "checkbox", label: "Checkbox" },
  { type: "file_upload", label: "File upload" },
  { type: "pan", label: "PAN" },
  { type: "address", label: "Address" },
  { type: "pincode", label: "PIN code" },
  { type: "bank_details", label: "Bank details" },
  { type: "declaration", label: "Declaration" },
  { type: "signature", label: "Signature" },
];

const OPTION_TYPES: FormFieldType[] = ["dropdown", "multi_select", "radio"];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function newField(type: FormFieldType, index: number): FormField {
  const meta = PALETTE.find((p) => p.type === type);
  return {
    type,
    label: `${meta?.label ?? "Field"} ${index + 1}`,
    key: `${type}_${index + 1}`,
    required: false,
    is_document: type === "file_upload",
    options: OPTION_TYPES.includes(type) ? ["Option 1", "Option 2"] : [],
  };
}

function normalizeSections(sections: FormSection[] | undefined | null): FormSection[] {
  if (!sections || sections.length === 0) {
    return [
      {
        id: "new",
        title: "Section 1",
        fields: [],
      },
    ];
  }
  return sections.map((section, sIndex) => ({
    ...section,
    id: section.id ?? `s-${sIndex}`,
    title: section.title ?? `Section ${sIndex + 1}`,
    fields: (section.fields ?? []).map((field, fIndex) => ({
      ...field,
      type: (field.type ?? "short_text") as FormFieldType,
      label: field.label ?? `Field ${fIndex + 1}`,
      key: field.key ?? slugify(field.label ?? `field_${fIndex + 1}`),
      required: Boolean(field.required ?? field.is_required),
      is_document: Boolean(field.is_document ?? field.is_document_upload),
      options: field.options ?? [],
    })),
  }));
}

/**
 * Map an AI proposal field onto the canonical frontend field shape.
 */
function normalizeProposalField(
  field: Record<string, unknown>,
  index: number,
): FormField {
  const label = String(field.label ?? `Field ${index + 1}`);
  const type = String(field.type ?? field.field_type ?? "short_text") as FormFieldType;

  return {
    ...(field as FormField),
    type,
    label,
    key: String(field.key ?? field.name ?? slugify(label)),
    required: Boolean(field.required ?? field.is_required),
    is_document: Boolean(field.is_document ?? field.is_document_upload),
    options: Array.isArray(field.options) ? (field.options as string[]) : [],
  };
}

function normalizeProposalSections(sections: FormSection[] | undefined | null): FormSection[] {
  return (sections ?? []).map((section, sIndex) => ({
    ...section,
    id: section.id ?? `ai-${sIndex}`,
    title: section.title ?? `Section ${sIndex + 1}`,
    fields: (section.fields ?? []).map((field, fIndex) =>
      normalizeProposalField(field as unknown as Record<string, unknown>, fIndex),
    ),
  }));
}

export default function FormBuilderPage() {
  const forms = useResource<Paginated<FormDefinition>>("/forms?per_page=50");
  const services = useResource<Paginated<Service>>("/services?per_page=100");
  const [formId, setFormId] = React.useState<number | null>(null);
  // The builder always edits the draft version, never the live published one.
  const detail = useResource<FormDetail>(formId ? `/forms/${formId}?version=draft` : null);
  const [sections, setSections] = React.useState<FormSection[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);

  const [aiOpen, setAiOpen] = React.useState(false);
  const [aiPrompt, setAiPrompt] = React.useState("");
  const [aiServiceId, setAiServiceId] = React.useState("");
  const [aiProposal, setAiProposal] = React.useState<FormSection[] | null>(null);
  const [aiProvider, setAiProvider] = React.useState<string | null>(null);
  const [aiDraftId, setAiDraftId] = React.useState<number | null>(null);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);

  const [newOpen, setNewOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newServiceId, setNewServiceId] = React.useState("");
  const [newError, setNewError] = React.useState<string | null>(null);

  const [publishOpen, setPublishOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<{ id: number; name?: string } | null>(null);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!formId && forms.data?.data?.length) {
        setFormId(forms.data.data[0].id);
      }
    });
  }, [forms.data, formId]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (detail.data?.data?.sections) {
        setSections(normalizeSections(detail.data.data.sections));
        setDirty(false);
      }
    });
  }, [detail.data]);

  const updateSection = (sIndex: number, patch: Partial<FormSection>) => {
    setSections((prev) => prev.map((s, i) => (i === sIndex ? { ...s, ...patch } : s)));
    setDirty(true);
  };

  const addField = (sectionIndex: number, type: FormFieldType) => {
    setSections((prev) =>
      prev.map((section, i) => {
        if (i !== sectionIndex) return section;
        const field = newField(type, section.fields.length);
        return { ...section, fields: [...section.fields, field] };
      }),
    );
    setDirty(true);
  };

  const updateField = (sectionIndex: number, fieldIndex: number, patch: Partial<FormField>) => {
    setSections((prev) =>
      prev.map((section, i) => {
        if (i !== sectionIndex) return section;
        return {
          ...section,
          fields: section.fields.map((field, j) =>
            j === fieldIndex ? { ...field, ...patch } : field,
          ),
        };
      }),
    );
    setDirty(true);
  };

  const moveField = (sectionIndex: number, fieldIndex: number, direction: -1 | 1) => {
    setSections((prev) =>
      prev.map((section, i) => {
        if (i !== sectionIndex) return section;
        const fields = [...section.fields];
        const target = fieldIndex + direction;
        if (target < 0 || target >= fields.length) return section;
        const [item] = fields.splice(fieldIndex, 1);
        fields.splice(target, 0, item);
        return { ...section, fields };
      }),
    );
    setDirty(true);
  };

  const removeField = (sectionIndex: number, fieldIndex: number) => {
    setSections((prev) =>
      prev.map((section, i) =>
        i === sectionIndex
          ? { ...section, fields: section.fields.filter((_, j) => j !== fieldIndex) }
          : section,
      ),
    );
    setDirty(true);
  };

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      { id: `new-${prev.length}-${Date.now()}`, title: `Section ${prev.length + 1}`, fields: [] },
    ]);
    setDirty(true);
  };

  const saveSections = async () => {
    if (!formId) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/forms/${formId}/sections`, {
        method: "PUT",
        body: {
          sections: sections.map((section, index) => ({
            title: section.title,
            order: index + 1,
            fields: section.fields.map((field, fIndex) => ({
              type: field.type,
              label: field.label,
              key: field.key ?? slugify(field.label),
              required: Boolean(field.required),
              is_document: Boolean(field.is_document),
              options: field.options ?? [],
              order: fIndex + 1,
            })),
          })),
        },
      });
      toast.success("Form saved as draft");
      setDirty(false);
      await detail.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the form";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!formId) return;
    setSaving(true);
    try {
      await api(`/forms/${formId}/publish`, { method: "POST", body: {} });
      toast.success("Form published");
      setPublishOpen(false);
      await Promise.all([detail.reload(), forms.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish the form");
    } finally {
      setSaving(false);
    }
  };

  const duplicate = async () => {
    if (!formId) return;
    setSaving(true);
    try {
      const created = await api<{ data: FormDefinition }>(`/forms/${formId}/duplicate`, {
        method: "POST",
        body: {},
      });
      toast.success("Form duplicated as draft");
      await forms.reload();
      if (created?.data?.id) setFormId(created.data.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not duplicate the form");
    } finally {
      setSaving(false);
    }
  };

  const removeForm = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await api(`/forms/${deleting.id}`, { method: "DELETE" });
      toast.success("Form deleted");
      setDeleting(null);
      if (formId === deleting.id) setFormId(null);
      await forms.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the form");
    } finally {
      setSaving(false);
    }
  };

  const createForm = async () => {
    setSaving(true);
    setNewError(null);
    try {
      const created = await api<{ data: FormDefinition }>("/forms", {
        method: "POST",
        body: {
          title: newName,
          service_id: newServiceId ? Number(newServiceId) : null,
        },
      });
      toast.success("Form created as draft");
      setNewOpen(false);
      setNewName("");
      await forms.reload();
      if (created?.data?.id) setFormId(created.data.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not create the form";
      setNewError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const generateWithAi = async () => {
    if (!aiPrompt.trim()) {
      setAiError("Describe the form you need.");
      return;
    }

    // Generating replaces the content of the draft version, so unsaved edits
    // would be lost silently.
    if (dirty) {
      setAiError("Save or discard your unsaved changes before generating a proposal.");
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const response = await api<AiGenerateResult>("/forms/ai-generate", {
        method: "POST",
        body: {
          prompt: aiPrompt,
          service_id: aiServiceId ? Number(aiServiceId) : undefined,
          // Target the open draft so no orphan form is created.
          form_id: formId ?? undefined,
        },
      });

      const payload = response?.data;
      const proposed = normalizeProposalSections(
        payload?.sections ?? payload?.proposal?.sections ?? [],
      );

      if (proposed.length === 0) {
        setAiError("The AI proposal did not contain any sections.");
        return;
      }

      setAiProvider(payload?.provider ?? "local");
      setAiDraftId(payload?.draft_id ?? null);
      setAiProposal(proposed);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not generate a proposal";
      setAiError(message);
      toast.error(message);
    } finally {
      setAiLoading(false);
    }
  };

  const applyProposal = async () => {
    if (!aiProposal) return;
    setSections(aiProposal);
    setDirty(false);
    setAiProposal(null);
    setAiOpen(false);
    setAiPrompt("");

    await forms.reload();

    if (aiDraftId && aiDraftId !== formId) {
      // A new draft was created for the proposal: open it instead of leaving
      // an orphan form behind.
      setFormId(aiDraftId);
    } else {
      await detail.reload();
    }

    toast.success("Proposal written to the draft. Review it, then publish when ready.");
  };

  const formRows = forms.data?.data ?? [];
  const current = detail.data?.data?.form;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Form Builder"
        description="Design application forms. Nothing is published until you explicitly publish it."
        actions={
          <>
            <RefreshButton onClick={() => void forms.reload()} pending={forms.loading} />
            <Button variant="outline" onClick={() => setAiOpen(true)}>
              <Sparkles className="size-4" aria-hidden />
              Generate with AI
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="size-4" aria-hidden />
              New form
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <SectionCard
          className="xl:col-span-1"
          title="Forms"
          description="Select a form to edit."
        >
          {forms.loading && formRows.length === 0 ? (
            <TableSkeleton rows={4} cols={1} />
          ) : forms.error ? (
            <ErrorBanner message={forms.error} onRetry={() => void forms.reload()} />
          ) : formRows.length === 0 ? (
            <EmptyState title="No forms yet" description="Create your first form." />
          ) : (
            <ul className="flex flex-col gap-1">
              {formRows.map((form) => (
                <li key={form.id}>
                  <div
                    className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                      formId === form.id ? "bg-brand-surface" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="min-h-11 min-w-0 flex-1 text-left text-sm"
                      onClick={() => setFormId(form.id)}
                    >
                      <span className="block truncate font-medium">
                        {form.title ?? form.name ?? `Form ${form.id}`}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {form.service?.name ?? "No service"} · v{form.current_version ?? form.version ?? 1}
                      </span>
                    </button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${form.title ?? form.name ?? "form"}`}
                      onClick={() => setDeleting({ id: form.id, name: form.title ?? form.name })}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="space-y-4 xl:col-span-3">
          {!formId ? (
            <Card>
              <CardContent className="pt-6">
                <EmptyState
                  title="Select a form"
                  description="Pick a form from the list, or create a new one to start building."
                />
              </CardContent>
            </Card>
          ) : (
            <>
              <SectionCard
                title={current?.title ?? current?.name ?? `Form ${formId}`}
                description={
                  current
                    ? `Service: ${current.service?.name ?? "—"} · Updated ${formatDateTime(current.updated_at ?? current.created_at)}`
                    : "Loading form…"
                }
                actions={
                  <>
                    <StatusBadge status={current?.status ?? "DRAFT"} />
                    <Button variant="outline" size="sm" onClick={() => void duplicate()} disabled={saving}>
                      <Copy className="size-4" aria-hidden />
                      Duplicate
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void saveSections()} disabled={saving || !dirty}>
                      <Save className="size-4" aria-hidden />
                      {saving ? "Saving…" : "Save draft"}
                    </Button>
                    <Button size="sm" onClick={() => setPublishOpen(true)} disabled={saving}>
                      Publish
                    </Button>
                  </>
                }
              >
                {saveError ? <InlineError message={saveError} /> : null}
                {detail.loading ? (
                  <TableSkeleton rows={4} cols={2} />
                ) : detail.error ? (
                  <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
                ) : (
                  <div className="space-y-4">
                    {sections.map((section, sIndex) => (
                      <div key={String(section.id ?? sIndex)} className="rounded-lg border">
                        <div className="flex flex-col gap-2 border-b bg-brand-surface p-3 sm:flex-row sm:items-center">
                          <Input
                            aria-label={`Section ${sIndex + 1} title`}
                            value={section.title}
                            onChange={(e) => updateSection(sIndex, { title: e.target.value })}
                            className="h-11 flex-1 text-base font-medium"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setSections((prev) => prev.filter((_, i) => i !== sIndex))
                              }
                              aria-label={`Remove section ${sIndex + 1}`}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-3 p-3">
                          {section.fields.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              No fields yet. Add one from the palette.
                            </p>
                          ) : (
                            section.fields.map((field, fIndex) => (
                              <div
                                key={`${field.key ?? fIndex}-${fIndex}`}
                                className="rounded-lg border p-3"
                              >
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                                  <div className="flex flex-1 flex-col gap-2">
                                    <Label htmlFor={`field-label-${sIndex}-${fIndex}`}>Label</Label>
                                    <Input
                                      id={`field-label-${sIndex}-${fIndex}`}
                                      value={field.label}
                                      onChange={(e) =>
                                        updateField(sIndex, fIndex, {
                                          label: e.target.value,
                                          key: slugify(e.target.value),
                                        })
                                      }
                                      className="h-11 text-base"
                                    />
                                  </div>
                                  <div className="flex flex-col gap-2 sm:w-44">
                                    <Label htmlFor={`field-type-${sIndex}-${fIndex}`}>Type</Label>
                                    <Select
                                      value={field.type}
                                      onValueChange={(v) =>
                                        updateField(sIndex, fIndex, { type: v as FormFieldType })
                                      }
                                    >
                                      <SelectTrigger
                                        id={`field-type-${sIndex}-${fIndex}`}
                                        className="h-11 w-full"
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {PALETTE.map((p) => (
                                          <SelectItem key={p.type} value={p.type}>
                                            {p.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>

                                {OPTION_TYPES.includes(field.type) ? (
                                  <div className="mt-3 flex flex-col gap-2">
                                    <Label htmlFor={`field-options-${sIndex}-${fIndex}`}>
                                      Options (comma separated)
                                    </Label>
                                    <Input
                                      id={`field-options-${sIndex}-${fIndex}`}
                                      value={(field.options ?? []).join(", ")}
                                      onChange={(e) =>
                                        updateField(sIndex, fIndex, {
                                          options: e.target.value
                                            .split(",")
                                            .map((o) => o.trim())
                                            .filter(Boolean),
                                        })
                                      }
                                      className="h-11 text-base"
                                    />
                                  </div>
                                ) : null}

                                <div className="mt-3 flex flex-wrap items-center gap-4">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      id={`field-required-${sIndex}-${fIndex}`}
                                      checked={Boolean(field.required)}
                                      onCheckedChange={(checked) =>
                                        updateField(sIndex, fIndex, { required: checked })
                                      }
                                    />
                                    <Label
                                      htmlFor={`field-required-${sIndex}-${fIndex}`}
                                      className="font-normal"
                                    >
                                      Required
                                    </Label>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      id={`field-doc-${sIndex}-${fIndex}`}
                                      checked={Boolean(field.is_document)}
                                      onCheckedChange={(checked) =>
                                        updateField(sIndex, fIndex, { is_document: checked })
                                      }
                                    />
                                    <Label
                                      htmlFor={`field-doc-${sIndex}-${fIndex}`}
                                      className="font-normal"
                                    >
                                      Document upload
                                    </Label>
                                  </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => moveField(sIndex, fIndex, -1)}
                                    disabled={fIndex === 0}
                                    aria-label={`Move ${field.label} up`}
                                  >
                                    <ChevronUp className="size-4" aria-hidden />
                                    Up
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => moveField(sIndex, fIndex, 1)}
                                    disabled={fIndex === section.fields.length - 1}
                                    aria-label={`Move ${field.label} down`}
                                  >
                                    <ChevronDown className="size-4" aria-hidden />
                                    Down
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => removeField(sIndex, fIndex)}
                                    aria-label={`Remove ${field.label}`}
                                  >
                                    <Trash2 className="size-4" aria-hidden />
                                    Remove
                                  </Button>
                                </div>
                              </div>
                            ))
                          )}

                          <div className="flex flex-wrap gap-2 border-t pt-3">
                            {PALETTE.map((p) => (
                              <Button
                                key={p.type}
                                size="sm"
                                variant="secondary"
                                className="min-h-11"
                                onClick={() => addField(sIndex, p.type)}
                              >
                                <Plus className="size-4" aria-hidden />
                                {p.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}

                    <Button variant="outline" onClick={addSection} className="min-h-11">
                      <Plus className="size-4" aria-hidden />
                      Add section
                    </Button>
                  </div>
                )}
              </SectionCard>
            </>
          )}
        </div>
      </div>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate a form with AI</DialogTitle>
            <DialogDescription>
              Describe the application form you need. The proposal is written to the draft version
              only — it is never published automatically and you must review it before publishing.
            </DialogDescription>
          </DialogHeader>
          {aiError ? <InlineError message={aiError} /> : null}
          <div className="flex flex-col gap-4">
            <Field label="What should the form collect?" htmlFor="ai-prompt" required>
              <Textarea
                id="ai-prompt"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Personal details, income proof, PAN and Aadhaar upload for a business loan"
                className="min-h-24 text-base"
              />
            </Field>
            <Field label="Link to service" htmlFor="ai-service">
              <Select value={aiServiceId} onValueChange={setAiServiceId}>
                <SelectTrigger id="ai-service" className="h-11 w-full">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  {(services.data?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name ?? `Service ${s.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {aiProposal ? (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">Proposed draft</p>
                  <span className="rounded-full border px-2 py-0.5 text-xs font-medium">
                    {aiProvider === "openrouter" ? "OpenRouter" : "Local generator"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {aiProvider === "openrouter"
                    ? "Generated by the configured OpenRouter model."
                    : "Generated by the local offline generator. No external AI model was used."}
                </p>
                {aiProposal.map((section, i) => (
                  <div key={i} className="rounded-lg border p-3">
                    <p className="text-sm font-medium">{section.title}</p>
                    <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">
                      {section.fields.map((f, j) => (
                        <li key={j}>
                          {f.label} ({f.type.replace(/_/g, " ")})
                          {f.required ? " — required" : ""}
                          {f.is_document ? " — document upload" : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}

            <DialogFooter>
              <Button variant="outline" onClick={() => setAiOpen(false)}>
                Close
              </Button>
              <Button variant="secondary" onClick={() => void generateWithAi()} disabled={aiLoading}>
                <Sparkles className="size-4" aria-hidden />
                {aiLoading ? "Generating…" : "Generate proposal"}
              </Button>
              <Button onClick={() => void applyProposal()} disabled={!aiProposal}>
                Review in builder
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New form</DialogTitle>
            <DialogDescription>New forms are created as drafts.</DialogDescription>
          </DialogHeader>
          {newError ? <InlineError message={newError} /> : null}
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void createForm();
            }}
          >
            <Field label="Form name" htmlFor="form-name" required>
              <Input
                id="form-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Service" htmlFor="form-service">
              <Select value={newServiceId} onValueChange={setNewServiceId}>
                <SelectTrigger id="form-service" className="h-11 w-full">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  {(services.data?.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name ?? `Service ${s.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating…" : "Create draft"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publish this form"
        description={`Publishing makes “${current?.title ?? current?.name ?? "this form"}” available to partners. Partners can apply only after publishing.`}
        confirmLabel="Publish form"
        destructive={false}
        pending={saving}
        onConfirm={() => void publish()}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete form"
        description={
          deleting
            ? `You are about to permanently delete “${deleting.name ?? "this form"}”. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete form"
        pending={saving}
        onConfirm={() => void removeForm()}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Draft safety</CardTitle>
        </CardHeader>
        <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
          <UploadCloud className="mt-0.5 size-4" aria-hidden />
          <p>
            Saving keeps the form as a draft. AI proposals are also drafts until you apply them and press
            Publish.
          </p>
        </CardContent>
      </Card>

    </div>
  );
}
