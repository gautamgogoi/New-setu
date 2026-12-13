"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Save } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatusBadge,
  useQueryParam,
  useResource,
} from "@/components/dashboard/shared";
import { ChargeLine, CommissionSummary } from "@/components/dashboard/service-card";
import { DynamicForm, fieldKey, type FormFiles, type FormValues } from "@/components/dashboard/form-fields";
import type { FormField } from "@/components/dashboard/types";
import type { ApplicationDraft } from "@/components/dashboard/types";
import type {
  MarketplaceCard,
  MarketplaceServiceDetail,
} from "@/components/dashboard/marketplace-types";

const STEPS = ["Service & product", "Application form", "Customer & documents", "Communication"];

const COMMUNICATION_TARGETS = [
  {
    value: "partner",
    title: "Partner",
    description: "Send this request and its updates to the partner centre handling the case.",
  },
  {
    value: "customer",
    title: "Customer",
    description: "Send this request and its updates to the customer who applied.",
  },
] as const;

type CommunicationTarget = (typeof COMMUNICATION_TARGETS)[number]["value"];

/**
 * The sub-fields a bank details field expands into in the renderer. They
 * mirror the suffixes used by the dynamic form component.
 */
const BANK_DETAIL_PARTS = [
  { suffix: "account_holder", label: "Account holder name" },
  { suffix: "account_number", label: "Account number" },
  { suffix: "ifsc", label: "IFSC code" },
  { suffix: "bank_name", label: "Bank name" },
] as const;

type ServiceFormPayload = {
  form: {
    id: number;
    title: string;
    description: string | null;
    instructions: string | null;
    version: number;
  } | null;
  sections: {
    id: number;
    title: string;
    description: string | null;
    fields: FormField[];
  }[];
  fields: FormField[];
};

export default function NewApplicationPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [serviceId, setServiceId] = React.useState("");
  const [productId, setProductId] = React.useState("");
  const [values, setValues] = React.useState<FormValues>({});
  const [files, setFiles] = React.useState<FormFiles>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [created, setCreated] = React.useState<{ application_code?: string; id?: number } | null>(null);
  const [consentAccepted, setConsentAccepted] = React.useState(false);
  const [communicationTarget, setCommunicationTarget] = React.useState<CommunicationTarget | "">("");
  const [communicationConfirmed, setCommunicationConfirmed] = React.useState(false);
  const [communicationNotes, setCommunicationNotes] = React.useState("");

  // Draft persistence.
  const [draftId, setDraftId] = React.useState<number | null>(null);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [draftSaved, setDraftSaved] = React.useState(false);
  const [resuming, setResuming] = React.useState(false);

  // A draft can be resumed from the Draft Applications list.
  const draftParam = useQueryParam("draft");
  const serviceParam = useQueryParam("service_id");
  const productParam = useQueryParam("product_id");
  const resumedRef = React.useRef<string | null>(null);
  const prefilledRef = React.useRef<string | null>(null);

  // The catalogue is the only source of selectable services: only admin
  // published services appear here.
  const catalogue = useResource<Paginated<MarketplaceCard>>(
    `/partner/marketplace/catalogue${qs({ per_page: 100, sort: "alphabetical" })}`,
  );

  const serviceDetail = useResource<{ data: MarketplaceServiceDetail }>(
    serviceId ? `/partner/marketplace/services/${serviceId}` : null,
  );

  const serviceForm = useResource<{ data: ServiceFormPayload }>(
    serviceId
      ? `/partner/marketplace/services/${serviceId}/form${qs({ product_id: productId })}`
      : null,
  );

  const catalogueRows = catalogue.data?.data ?? [];
  const service = serviceDetail.data?.data.service ?? null;
  const applicationMetadata = serviceDetail.data?.data.application_metadata;

  // When the partner clicks Apply from a marketplace service/product, restore
  // that selection directly instead of asking them to select it a second time.
  React.useEffect(() => {
    if (!serviceParam || resuming) return;
    const key = `${serviceParam}:${productParam ?? ""}`;
    if (prefilledRef.current === key) return;
    const requestedId = Number(serviceParam);
    if (!Number.isInteger(requestedId) || requestedId <= 0) return;
    prefilledRef.current = key;
    setServiceId(String(requestedId));
    setProductId(productParam ?? "");
    setStep(1);
    setErrors({});
  }, [serviceParam, productParam, resuming]);
  const products = serviceDetail.data?.data.products ?? [];

  // Resume a draft when the page is opened with ?draft={id}. The draft is
  // fetched from the partner-scoped endpoint so only the owner's draft can
  // ever be restored.
  React.useEffect(() => {
    if (!draftParam || resuming) return;
    if (resumedRef.current === draftParam) return;
    resumedRef.current = draftParam;

    let cancelled = false;

    const load = async () => {
      setResuming(true);
      try {
        const result = await api<{ data: ApplicationDraft }>(
          `/partner/portal/drafts/${Number(draftParam)}`,
        );
        if (cancelled) return;
        const draft = result?.data;
        if (!draft) return;

        setDraftId(draft.id);
        setServiceId(draft.service_id ? String(draft.service_id) : "");
        setProductId(draft.product_id ? String(draft.product_id) : "");
        const payload = draft.payload ?? {};
        setValues((payload.values ?? {}) as FormValues);
        setStep(Math.min(Math.max(payload.step ?? 0, 0), STEPS.length - 1));
        setCommunicationTarget(
          (payload.communication_target as CommunicationTarget | "") ?? "",
        );
        setCommunicationNotes(payload.communication_notes ?? "");
        setDraftSaved(true);
        toast.success("Draft loaded");
      } catch (err) {
        if (cancelled) return;
        toast.error(err instanceof Error ? err.message : "Could not load the draft.");
      } finally {
        if (!cancelled) setResuming(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [draftParam, resuming]);

  // The selected product drives the price shown to the partner.
  const selectedProduct = React.useMemo(
    () => products.find((product) => String(product.id) === productId) ?? null,
    [products, productId],
  );

  const activeCard = selectedProduct ?? service;

  const formFields: FormField[] = React.useMemo(
    () => serviceForm.data?.data.fields ?? [],
    [serviceForm.data],
  );

  // Service metadata fields are system values, not questions for the partner.
  // Fill them from the selected catalogue item and render them read-only.
  const systemFieldKeys = React.useMemo(() => {
    const knownValues: Record<string, string> = {
      service_name: applicationMetadata?.service_name ?? service?.name ?? "",
      service_type: applicationMetadata?.service_type ?? service?.service_type_label ?? service?.service_type ?? "",
      category_name: applicationMetadata?.category_name ?? service?.category?.name ?? "",
      service_category: applicationMetadata?.category_name ?? service?.category?.name ?? "",
      product_name: selectedProduct?.name ?? "",
      provider_name: applicationMetadata?.provider_name ?? service?.provider?.name ?? "",
    };
    return formFields
      .filter((field) => {
        const identity = [field.key, field.name, field.label]
          .filter(Boolean)
          .join("_")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_");
        return Object.keys(knownValues).some((name) =>
          identity.split("_").some((part) => part === name) ||
          identity.includes(name),
        );
      })
      .map((field) =>
        [field.key, field.name, field.label]
          .filter(Boolean)
          .join("_")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_"),
      );
  }, [formFields, service, selectedProduct, applicationMetadata]);

  React.useEffect(() => {
    if (!service || !formFields.length) return;
    setValues((previous) => {
      const next = { ...previous };
      formFields.forEach((field, index) => {
        const identity = [field.key, field.name, field.label]
          .filter(Boolean)
          .join("_")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_");
        const key = fieldKey(field, index);
        const has = (name: string) => identity.includes(name);
        let value = "";
        if (has("service_name")) value = applicationMetadata?.service_name ?? service.name;
        else if (has("service_type")) value = applicationMetadata?.service_type ?? service.service_type_label ?? service.service_type ?? "";
        else if (has("category_name") || has("service_category")) value = applicationMetadata?.category_name ?? service.category?.name ?? "";
        else if (has("product_name")) value = selectedProduct?.name ?? "";
        else if (has("provider_name")) value = applicationMetadata?.provider_name ?? service.provider?.name ?? "";
        if (value && (next[key] === undefined || next[key] === "")) next[key] = value;
      });
      return next;
    });
  }, [service, selectedProduct, formFields, applicationMetadata]);

  const stepValid = () => {
    if (step === 0) return Boolean(serviceId);
    if (step === 1) {
      const required = formFields.filter((f) => f.required);
      return required.every((field, index) => {
        const key = fieldKey(field, index);
        const value = values[key];
        if (field.type === "file_upload") return Boolean(files[key]);
        if (field.type === "declaration" || field.type === "checkbox") return value === true;
        if (Array.isArray(value)) return value.length > 0;
        return value !== undefined && value !== "";
      });
    }
    return true;
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 1) {
      formFields.forEach((field, index) => {
        if (!field.required) return;
        const key = fieldKey(field, index);
        const value = values[key];
        const missing =
          field.type === "file_upload"
            ? !files[key]
            : field.type === "declaration" || field.type === "checkbox"
              ? value !== true
              : value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
        if (missing) next[key] = `${field.label} is required`;
      });
    }
    if (step === 2) {
      if (!values.customer_name) next.customer_name = "Customer name is required";
      if (!values.customer_mobile) next.customer_mobile = "Mobile number is required";
    }
    if (step === 3) {
      if (!consentAccepted) next.consent = "Please accept the service request consent";
      if (!communicationTarget) {
        next.communication_target = "Select Partner or Customer as the communication target";
      }
      if (!communicationConfirmed) {
        next.communication_confirmed = "Please confirm the communication to the selected target";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const next = () => {
    if (!validateStep()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const back = () => setStep((s) => Math.max(s - 1, 0));

  /**
   * Save the current progress as a draft so it can be resumed later.
   */
  const saveDraft = async () => {
    if (!serviceId) {
      toast.error("Choose a service before saving a draft.");
      return;
    }

    setSavingDraft(true);
    try {
      const body = {
        service_id: Number(serviceId),
        product_id: productId ? Number(productId) : null,
        form_id: serviceForm.data?.data.form?.id ?? null,
        title: activeCard?.name ?? "Draft application",
        payload: {
          step,
          values,
          customer_name: values.customer_name ?? "",
          customer_mobile: values.customer_mobile ?? "",
          communication_target: communicationTarget,
          communication_notes: communicationNotes,
        },
      };

      const result = await api<{ id: number }>(
        draftId ? `/partner/portal/drafts/${draftId}` : "/partner/portal/drafts",
        {
          method: draftId ? "PATCH" : "POST",
          body,
        },
      );

      setDraftId(result.id);
      setDraftSaved(true);
      toast.success("Draft saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the draft.");
    } finally {
      setSavingDraft(false);
    }
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = new FormData();
      payload.append("service_id", serviceId);
      if (productId) payload.append("product_id", productId);
      if (serviceForm.data?.data.form?.id) {
        payload.append("form_id", String(serviceForm.data.data.form.id));
      }

      // Nested multipart keys so Laravel receives real arrays.
      payload.append("customer[name]", String(values.customer_name ?? ""));
      payload.append("customer[mobile]", String(values.customer_mobile ?? ""));
      const customerEmail = String(values.customer_email ?? "").trim();
      if (customerEmail) payload.append("customer[email]", customerEmail);

      formFields.forEach((field, index) => {
        const key = fieldKey(field, index);
        const value = values[key];
        if (value === undefined || value === "") return;
        if (field.type === "file_upload") return;
        if (typeof value === "boolean") {
          if (value) payload.append(`responses[${key}]`, "1");
          return;
        }
        if (Array.isArray(value)) {
          value.forEach((entry) => payload.append(`responses[${key}][]`, String(entry)));
          return;
        }
        payload.append(`responses[${key}]`, String(value));
      });

      // A bank details field expands into its sub-fields in the renderer, so
      // the values are submitted as a nested object the server can read.
      formFields.forEach((field, index) => {
        if (field.type !== "bank_details") return;
        const key = fieldKey(field, index);
        const parts = BANK_DETAIL_PARTS.filter((part) => {
          const partValue = values[`${key}_${part.suffix}`];
          return partValue !== undefined && partValue !== "";
        });
        if (parts.length === 0) return;
        parts.forEach((part) => {
          payload.append(
            `responses[${key}][${part.suffix}]`,
            String(values[`${key}_${part.suffix}`]),
          );
        });
      });

      const uploadFields = formFields.filter((field) => field.type === "file_upload");
      uploadFields.forEach((field, index) => {
        const key = fieldKey(field, index);
        const file = files[key];
        if (!file) return;
        payload.append(`documents[${index}][doc_type]`, field.label || key);
        payload.append(`documents[${index}][label]`, field.label);
        payload.append(`documents[${index}][file]`, file);
      });

      // Service request consent and the communication confirmation are
      // mandatory and enforced server-side.
      payload.append("consent", "1");
      payload.append("communication_target", communicationTarget);
      payload.append("communication_confirmed", "1");
      const notes = communicationNotes.trim();
      if (notes) payload.append("communication_notes", notes);

      const result = await api<{
        application?: { application_code?: string; id?: number };
        message?: string;
      }>("/applications", { method: "POST", formData: payload });
      const code = result?.application?.application_code;
      setCreated({ application_code: code, id: result?.application?.id });
      toast.success(result?.message ?? "Application submitted");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit the application";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
              Application submitted
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your application has been received and is now in review. Save the application code for
              any future reference.
            </p>
            <div className="rounded-lg border bg-brand-surface p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Application code</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {created.application_code ?? (created.id ? `#${created.id}` : "Assigned by admin")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => router.push("/dashboard/partner")}>Back to overview</Button>
              <Button
                variant="outline"
                onClick={() => {
                  setCreated(null);
                  setStep(0);
                  setValues({});
                  setFiles({});
                  setDraftId(null);
                  setDraftSaved(false);
                }}
              >
                Start another application
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New application"
        description="Choose a service from the marketplace, complete the form and upload the required documents."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => void saveDraft()}
              disabled={savingDraft || !serviceId}
            >
              <Save className="size-4" aria-hidden />
              {savingDraft ? "Saving…" : "Save draft"}
            </Button>
            <RefreshButton
              onClick={() => {
                void catalogue.reload();
                if (serviceId) void serviceDetail.reload();
              }}
              pending={catalogue.loading}
            />
          </>
        }
      />

      {resuming ? <LoadingBlock label="Loading draft…" /> : null}

      {draftSaved && !resuming ? (
        <p className="text-sm text-muted-foreground">
          Draft saved. You can resume this application from Draft Applications at any time.
        </p>
      ) : null}

      <ol className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                index <= step ? "bg-brand-navy text-white" : "bg-muted text-muted-foreground"
              }`}
              aria-current={index === step ? "step" : undefined}
            >
              {index + 1}
            </span>
            <span className={`text-sm ${index === step ? "font-medium" : "text-muted-foreground"}`}>
              {label}
            </span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="space-y-4">
          <SectionCard
            title="Service & product"
            description="Only services published in the marketplace can be applied for."
          >
            {catalogue.loading ? (
              <LoadingBlock label="Loading services…" />
            ) : catalogue.error ? (
              <ErrorBanner message={catalogue.error} onRetry={() => void catalogue.reload()} />
            ) : catalogueRows.length === 0 ? (
              <EmptyState
                title="No services available"
                description="Services are configured by the admin team."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Service" htmlFor="wa-service" required error={errors.service_id}>
                  <Select
                    value={serviceId}
                    onValueChange={(v) => {
                      setServiceId(v);
                      setProductId("");
                      setValues({});
                      setFiles({});
                    }}
                  >
                    <SelectTrigger id="wa-service" className="h-11 w-full">
                      <SelectValue placeholder="Select a service" />
                    </SelectTrigger>
                    <SelectContent>
                      {catalogueRows.map((row) => (
                        <SelectItem key={row.service_id} value={String(row.service_id)}>
                          {row.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label="Product"
                  htmlFor="wa-product"
                  hint="Leave blank when the service has no variants."
                  error={errors.product_id}
                >
                  <Select
                    value={productId}
                    onValueChange={setProductId}
                    disabled={!serviceId || products.length === 0}
                  >
                    <SelectTrigger id="wa-product" className="h-11 w-full">
                      <SelectValue
                        placeholder={!serviceId ? "Select a service first" : "Select a product"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={String(product.id)}>
                          {product.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}
          </SectionCard>

          {serviceDetail.error ? (
            <ErrorBanner message={serviceDetail.error} onRetry={() => void serviceDetail.reload()} />
          ) : null}

          {activeCard ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard
                title="Charges"
                description="Amounts are set by the admin team and are shown exactly as configured."
              >
                <div className="space-y-2">
                  <ChargeLine charge={activeCard.charges.customer} />
                  <ChargeLine charge={activeCard.charges.partner} />
                </div>
                {activeCard.charges.customer.tax ? (
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                    <div>
                      <dt>Tax</dt>
                      <dd>{activeCard.charges.customer.tax.amount}</dd>
                    </div>
                    <div>
                      <dt>Tax %</dt>
                      <dd>{activeCard.charges.customer.tax.percentage}</dd>
                    </div>
                    <div>
                      <dt>Platform fee</dt>
                      <dd>{activeCard.charges.customer.tax.platform_fee}</dd>
                    </div>
                    <div>
                      <dt>Provider fee</dt>
                      <dd>{activeCard.charges.customer.tax.provider_fee}</dd>
                    </div>
                  </dl>
                ) : null}
              </SectionCard>

              <SectionCard
                title="Commission"
                description="Potential commission becomes payable only after verification."
              >
                <CommissionSummary commission={activeCard.commission} />
              </SectionCard>
            </div>
          ) : null}

          {service?.document_rules?.length ? (
            <SectionCard
              title="Documents required"
              description="Collect these from the customer before applying."
            >
              <ul className="space-y-2">
                {service.document_rules.map((rule) => (
                  <li
                    key={`${rule.doc_type}-${rule.label}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <span className="text-sm">{rule.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {rule.max_size_kb} KB max
                      </span>
                      {rule.is_mandatory ? (
                        <StatusBadge status="REQUIRED" />
                      ) : (
                        <StatusBadge status="OPTIONAL" />
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {step === 1 ? (
        <SectionCard
          title="Application form"
          description={
            serviceForm.data?.data.form?.title
              ? `${serviceForm.data.data.form.title} · version ${serviceForm.data.data.form.version}`
              : "Complete the form published for this service."
          }
        >
          {serviceForm.loading ? (
            <LoadingBlock label="Loading form…" />
          ) : serviceForm.error ? (
            <ErrorBanner message={serviceForm.error} onRetry={() => void serviceForm.reload()} />
          ) : formFields.length === 0 ? (
            <EmptyState
              title="No form published for this service"
              description="The admin team has not published an application form yet. Contact them to enable applications for this service."
            />
          ) : (
            <div className="space-y-6">
              {serviceForm.data?.data.form?.instructions ? (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {serviceForm.data.data.form.instructions}
                </p>
              ) : null}

              {serviceForm.data?.data.sections.map((section) => (
                <div key={section.id} className="space-y-4">
                  <div>
                    <h3 className="text-sm font-medium text-foreground">{section.title}</h3>
                    {section.description ? (
                      <p className="text-xs text-muted-foreground">{section.description}</p>
                    ) : null}
                  </div>
                  <DynamicForm
                    fields={section.fields}
                    values={values}
                    setValues={setValues}
                    files={files}
                    setFiles={setFiles}
                    errors={errors}
                    readOnlyKeys={systemFieldKeys}
                  />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}

      {step === 2 ? (
        <SectionCard
          title="Customer & documents"
          description="The customer whose request this application is filed for."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Customer name"
              htmlFor="wa-customer-name"
              required
              error={errors.customer_name}
            >
              <Input
                id="wa-customer-name"
                value={String(values.customer_name ?? "")}
                onChange={(e) => setValues((prev) => ({ ...prev, customer_name: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Customer mobile"
              htmlFor="wa-customer-mobile"
              required
              error={errors.customer_mobile}
            >
              <Input
                id="wa-customer-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={String(values.customer_mobile ?? "")}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, customer_mobile: e.target.value }))
                }
                className="h-11 text-base"
              />
            </Field>
            <Field label="Customer email" htmlFor="wa-customer-email">
              <Input
                id="wa-customer-email"
                type="email"
                value={String(values.customer_email ?? "")}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, customer_email: e.target.value }))
                }
                className="h-11 text-base"
              />
            </Field>
          </div>

          {formFields.some((field) => field.type === "file_upload") ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Document uploads for this service are collected in the application form step.
            </p>
          ) : null}
        </SectionCard>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <SectionCard
            title="Consent"
            description="The customer consents to the processing of their data for this request."
          >
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox
                id="wa-consent"
                checked={consentAccepted}
                onCheckedChange={(checked) => setConsentAccepted(checked === true)}
              />
              <span>
                The customer has consented to their personal data being processed for this service
                request.
              </span>
            </label>
            {errors.consent ? <InlineError message={errors.consent} /> : null}
          </SectionCard>

          <SectionCard
            title="Communication"
            description="Confirm who receives the request details and its updates."
          >
            <div className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Communication target</legend>
                {COMMUNICATION_TARGETS.map((target) => (
                  <label
                    key={target.value}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
                  >
                    <input
                      type="radio"
                      name="communication-target"
                      value={target.value}
                      checked={communicationTarget === target.value}
                      onChange={() => setCommunicationTarget(target.value)}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span>
                      <span className="block text-sm font-medium">{target.title}</span>
                      <span className="block text-xs text-muted-foreground">{target.description}</span>
                    </span>
                  </label>
                ))}
                {errors.communication_target ? (
                  <InlineError message={errors.communication_target} />
                ) : null}
              </fieldset>

              <Field label="Communication notes" htmlFor="wa-communication-notes">
                <Textarea
                  id="wa-communication-notes"
                  value={communicationNotes}
                  onChange={(e) => setCommunicationNotes(e.target.value)}
                  className="min-h-24 text-base"
                />
              </Field>

              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <Checkbox
                  id="wa-communication-confirmed"
                  checked={communicationConfirmed}
                  onCheckedChange={(checked) => setCommunicationConfirmed(checked === true)}
                />
                <span>I confirm this request may be communicated to the selected target.</span>
              </label>
              {errors.communication_confirmed ? (
                <InlineError message={errors.communication_confirmed} />
              ) : null}
            </div>
          </SectionCard>

          {activeCard ? (
            <SectionCard
              title="Summary"
              description="The amount debited from your Main Wallet when you submit."
            >
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Service</dt>
                  <dd className="font-medium">{activeCard.name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Customer charge</dt>
                  <dd className="font-medium">
                    {activeCard.charges.customer.text ??
                      formatINR(activeCard.charges.customer.amount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Your service charge</dt>
                  <dd className="font-medium">
                    {activeCard.charges.partner.text ??
                      formatINR(activeCard.charges.partner.amount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Commission</dt>
                  <dd className="font-medium">{activeCard.commission.text ?? "Not configured"}</dd>
                </div>
              </dl>
              {submitError ? <InlineError message={submitError} /> : null}
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={back} disabled={step === 0 || submitting}>
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => void saveDraft()}
            disabled={savingDraft || !serviceId}
          >
            <Save className="size-4" aria-hidden />
            {savingDraft ? "Saving…" : "Save draft"}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>
              Continue
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button onClick={() => void submit()} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit application"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
