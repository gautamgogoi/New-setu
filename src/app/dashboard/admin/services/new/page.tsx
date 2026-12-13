"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Eye,
  Loader2,
  Monitor,
  Plus,
  Save,
  Send,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ApiRequestError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  ErrorBanner,
  Field,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";
import { ComposerCategoryDialog } from "@/components/dashboard/admin/composer-category-dialog";
import { ComposerPreviewCard } from "@/components/dashboard/admin/composer-preview";
import {
  composerPreview,
  createComposerService,
  publishComposerService,
  unpublishComposerService,
  updateComposerService,
} from "@/components/dashboard/admin/composer-api";
import type {
  ComposerCategory,
  ComposerCommission,
  ComposerDocumentRule,
  ComposerOptions,
  ComposerPreview,
  ComposerPricing,
  ComposerReferral,
  ComposerService,
  ComposerServiceType,
} from "@/components/dashboard/admin/composer-types";

const ALL = "__all__";

/**
 * The sections of the composer, in the order they appear in the tab strip.
 */
const COMPOSER_TABS = [
  { value: "basics", label: "Basics" },
  { value: "category", label: "Category" },
  { value: "type", label: "Service type" },
  { value: "pricing", label: "Pricing" },
  { value: "commission", label: "Commission" },
  { value: "tags", label: "Tags" },
  { value: "visibility", label: "Visibility" },
  { value: "referral", label: "Referral" },
  { value: "form", label: "Application form" },
  { value: "documents", label: "Documents" },
  { value: "content", label: "Instructions & terms" },
] as const;

type FormState = {
  name: string;
  service_code: string;
  short_description: string;
  description: string;
  eligibility: string;
  instructions: string;
  partner_instructions: string;
  customer_instructions: string;
  processing_info: string;
  important_notes: string;
  terms_conditions: string;
  refund_policy: string;
  disclaimer: string;
  service_category_id: number | null;
  service_type: string;
  service_provider_id: number | null;
  service_icon: string;
  service_image: string;
  cta_label: string;
  default_duration_days: string;
  sort_order: string;
  is_loan_service: boolean;
  is_visible: boolean;
  is_active: boolean;
  publish_on: string;
  expire_on: string;
  customer_charge_label: string;
  partner_charge_label: string;
  partner_commission_label: string;
  commission_display_note: string;
  commission_requires_verification: boolean;
  show_customer_charge: boolean;
  show_partner_charge: boolean;
  show_partner_commission: boolean;
  show_commission_percentage: boolean;
  show_commission_basis: boolean;
  show_provider_name: boolean;
  show_referral_code: boolean;
  show_promotional_price: boolean;
  show_service_type: boolean;
  show_tags: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  service_code: "",
  short_description: "",
  description: "",
  eligibility: "",
  instructions: "",
  partner_instructions: "",
  customer_instructions: "",
  processing_info: "",
  important_notes: "",
  terms_conditions: "",
  refund_policy: "",
  disclaimer: "",
  service_category_id: null,
  service_type: "",
  service_provider_id: null,
  service_icon: "",
  service_image: "",
  cta_label: "",
  default_duration_days: "",
  sort_order: "0",
  is_loan_service: false,
  is_visible: true,
  is_active: true,
  publish_on: "",
  expire_on: "",
  customer_charge_label: "Customer Charge",
  partner_charge_label: "Partner Charge",
  partner_commission_label: "Partner Commission",
  commission_display_note: "",
  commission_requires_verification: true,
  show_customer_charge: true,
  show_partner_charge: true,
  show_partner_commission: true,
  show_commission_percentage: true,
  show_commission_basis: true,
  show_provider_name: true,
  show_referral_code: true,
  show_promotional_price: true,
  show_service_type: true,
  show_tags: true,
};

const EMPTY_PRICING: ComposerPricing = {
  pricing_type: "fixed",
  partner_pricing_type: "fixed",
  customer_amount: "0.00",
  partner_amount: "0.00",
  promotional_price: null,
  platform_fee: "0.00",
  tax_percentage: "0.00",
  tax_amount: "0.00",
  provider_fee: "0.00",
  other_charge_amount: "0.00",
  charge_description: null,
  minimum_amount: null,
  maximum_amount: null,
  quote_required: false,
  contact_for_price: false,
  charged_to: "customer",
  display_label: null,
  effective_from: null,
  effective_to: null,
  is_active: true,
};

const EMPTY_COMMISSION: ComposerCommission = {
  name: "",
  commission_type: "none",
  basis: "fixed",
  amount: "0.00",
  rate: "0.00",
  cap_amount: null,
  calculation_basis: null,
  eligible_amount_basis: "customer_charge",
  minimum_eligible_amount: "0.00",
  maximum_eligible_amount: null,
  commission_trigger: null,
  commission_description: null,
  requires_approval: true,
  effective_from: null,
  effective_to: null,
  is_active: true,
};

const EMPTY_REFERRAL: ComposerReferral = {
  service_provider_id: null,
  provider_name: "",
  provider_website: null,
  common_url: null,
  partner_url_template: null,
  referral_code: null,
  coupon_code: null,
  affiliate_id: null,
  campaign_id: null,
  tracking_id: null,
  link_type: "common_url",
  instructions: null,
  provider_terms: null,
  expiry_date: null,
  supports_conversion_api: false,
  is_active: true,
};

function money(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  return String(value);
}

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export default function AdminNewServicePage() {
  const router = useRouter();
  const params = useSearchParams();
  const serviceId = params.get("id");

  const options = useResource<{ data: ComposerOptions }>("/admin/service-composer/options");
  const existing = useResource<{ data: ComposerService }>(
    serviceId ? `/admin/service-composer/services/${serviceId}` : null,
  );

  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [pricing, setPricing] = React.useState<ComposerPricing>(EMPTY_PRICING);
  const [commission, setCommission] = React.useState<ComposerCommission>(EMPTY_COMMISSION);
  const [referral, setReferral] = React.useState<ComposerReferral>(EMPTY_REFERRAL);
  const [tagIds, setTagIds] = React.useState<number[]>([]);
  const [visibilityContexts, setVisibilityContexts] = React.useState<string[]>([]);
  const [visibilityVisible, setVisibilityVisible] = React.useState<Record<string, boolean>>({});
  const [visibilityOrder, setVisibilityOrder] = React.useState<Record<string, number>>({});
  const [documentRules, setDocumentRules] = React.useState<ComposerDocumentRule[]>([]);
  const [applicationFormId, setApplicationFormId] = React.useState<number | null>(null);

  const [categories, setCategories] = React.useState<ComposerCategory[]>([]);
  const [categorySearch, setCategorySearch] = React.useState("");
  const [categoryPickerOpen, setCategoryPickerOpen] = React.useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = React.useState(false);
  const [categoryParentId, setCategoryParentId] = React.useState<number | null>(null);
  const [categoryParentName, setCategoryParentName] = React.useState<string | null>(null);

  const [preview, setPreview] = React.useState<ComposerPreview | null>(null);
  const [previewMode, setPreviewMode] = React.useState<"desktop" | "mobile">("desktop");
  const [previewLoading, setPreviewLoading] = React.useState(false);

  const [saving, setSaving] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [loaded, setLoaded] = React.useState(false);

  const catalogue = options.data?.data ?? null;
  const serviceTypes = catalogue?.service_types ?? [];
  const tags = catalogue?.tags ?? [];
  const providers = catalogue?.providers ?? [];
  const forms = catalogue?.forms ?? [];

  /* ------------------------------------------------------------------ */
  /* Loading                                                             */
  /* ------------------------------------------------------------------ */

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!options.data) return;
      setCategories(options.data.data.categories ?? []);
    });
  }, [options.data]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (loaded || !catalogue) return;

      // Default the service type to the first active type so the form is
      // never blank, but never override an existing service.
      if (!form.service_type && serviceTypes.length) {
        setForm((f) => ({ ...f, service_type: serviceTypes[0].code }));
      }
    });
  }, [catalogue, loaded, form.service_type, serviceTypes]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (loaded || !existing.data) return;

      const service = existing.data.data;

      setForm({
        name: service.name ?? "",
        service_code: service.service_code ?? "",
        short_description: service.short_description ?? "",
        description: service.description ?? "",
        eligibility: service.eligibility ?? "",
        instructions: service.instructions ?? "",
        partner_instructions: service.partner_instructions ?? "",
        customer_instructions: service.customer_instructions ?? "",
        processing_info: service.processing_info ?? "",
        important_notes: service.important_notes ?? "",
        terms_conditions: service.terms_conditions ?? "",
        refund_policy: service.refund_policy ?? "",
        disclaimer: service.disclaimer ?? "",
        service_category_id: service.service_category_id,
        service_type: service.service_type ?? "",
        service_provider_id: service.service_provider_id,
        service_icon: service.service_icon ?? "",
        service_image: service.service_image ?? "",
        cta_label: service.cta_label ?? "",
        default_duration_days:
          service.default_duration_days != null ? String(service.default_duration_days) : "",
        sort_order: String(service.sort_order ?? 0),
        is_loan_service: Boolean(service.is_loan_service),
        is_visible: Boolean(service.is_visible),
        is_active: Boolean(service.is_active),
        publish_on: service.publish_on ?? "",
        expire_on: service.expire_on ?? "",
        customer_charge_label: service.customer_charge_label ?? "Customer Charge",
        partner_charge_label: service.partner_charge_label ?? "Partner Charge",
        partner_commission_label: service.partner_commission_label ?? "Partner Commission",
        commission_display_note: service.commission_display_note ?? "",
        commission_requires_verification: Boolean(service.commission_requires_verification),
        show_customer_charge: Boolean(service.show_customer_charge),
        show_partner_charge: Boolean(service.show_partner_charge),
        show_partner_commission: Boolean(service.show_partner_commission),
        show_commission_percentage: Boolean(service.show_commission_percentage),
        show_commission_basis: Boolean(service.show_commission_basis),
        show_provider_name: Boolean(service.show_provider_name),
        show_referral_code: Boolean(service.show_referral_code),
        show_promotional_price: Boolean(service.show_promotional_price),
        show_service_type: Boolean(service.show_service_type),
        show_tags: Boolean(service.show_tags),
      });

      if (service.pricing) setPricing({ ...EMPTY_PRICING, ...service.pricing });
      if (service.commission) setCommission({ ...EMPTY_COMMISSION, ...service.commission });
      if (service.referral) setReferral({ ...EMPTY_REFERRAL, ...service.referral });

      setTagIds(service.tag_ids ?? []);
      setVisibilityContexts(service.visibility?.contexts ?? []);
      setVisibilityVisible(service.visibility?.is_visible ?? {});
      setVisibilityOrder(service.visibility?.display_order ?? {});
      setDocumentRules(service.document_rules ?? []);
      setApplicationFormId(service.application_form_id ?? null);
      setLoaded(true);
    });
  }, [existing.data, loaded]);

  /* ------------------------------------------------------------------ */
  /* Derived                                                             */
  /* ------------------------------------------------------------------ */

  const selectedType: ComposerServiceType | undefined = React.useMemo(
    () => serviceTypes.find((type) => type.code === form.service_type),
    [serviceTypes, form.service_type],
  );

  const rootCategories = React.useMemo(
    () => categories.filter((category) => !category.parent_id),
    [categories],
  );

  const childrenOf = React.useCallback(
    (parentId: number) => categories.filter((category) => category.parent_id === parentId),
    [categories],
  );

  const selectedCategory = React.useMemo(
    () => categories.find((category) => category.id === form.service_category_id) ?? null,
    [categories, form.service_category_id],
  );

  const visibleCategories = React.useMemo(() => {
    const needle = categorySearch.trim().toLowerCase();
    if (!needle) return rootCategories;
    return categories.filter(
      (category) =>
        category.name.toLowerCase().includes(needle) ||
        (category.code ?? "").toLowerCase().includes(needle),
    );
  }, [categorySearch, rootCategories, categories]);

  const freeService = form.service_type === "free_information";

  /* ------------------------------------------------------------------ */
  /* Preview                                                              */
  /* ------------------------------------------------------------------ */

  const previewPayload = React.useCallback(() => {
    return {
      name: form.name,
      service_type: form.service_type,
      service_category_id: form.service_category_id,
      short_description: form.short_description,
      description: form.description,
      service_image: form.service_image,
      service_icon: form.service_icon,
      cta_label: form.cta_label,
      tag_ids: tagIds,
      customer_charge_label: form.customer_charge_label,
      partner_charge_label: form.partner_charge_label,
      partner_commission_label: form.partner_commission_label,
      commission_display_note: form.commission_display_note || null,
      commission_requires_verification: form.commission_requires_verification,
      show_customer_charge: form.show_customer_charge,
      show_partner_charge: form.show_partner_charge,
      show_partner_commission: form.show_partner_commission,
      show_commission_percentage: form.show_commission_percentage,
      show_commission_basis: form.show_commission_basis,
      pricing: {
        pricing_type: pricing.pricing_type,
        customer_amount: pricing.customer_amount || "0.00",
        partner_amount: pricing.partner_amount || "0.00",
        promotional_price: pricing.promotional_price,
        platform_fee: pricing.platform_fee || "0.00",
        tax_percentage: pricing.tax_percentage || "0.00",
        tax_amount: pricing.tax_amount || "0.00",
        provider_fee: pricing.provider_fee || "0.00",
        quote_required: pricing.quote_required,
        contact_for_price: pricing.contact_for_price,
      },
      commission: {
        commission_type: commission.commission_type,
        basis: commission.basis,
        amount: commission.amount || "0.00",
        rate: commission.rate || "0.00",
        cap_amount: commission.cap_amount,
        calculation_basis: commission.calculation_basis,
        eligible_amount_basis: commission.eligible_amount_basis,
        requires_approval: commission.requires_approval,
      },
    };
  }, [form, pricing, commission, tagIds]);

  const refreshPreview = React.useCallback(async () => {
    setPreviewLoading(true);
    try {
      const { data } = await composerPreview(previewPayload());
      setPreview(data);
    } catch {
      // A preview failure must never block editing — the form stays usable.
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [previewPayload]);

  React.useEffect(() => {
    if (!catalogue) return;

    const timer = window.setTimeout(() => {
      void refreshPreview();
    }, 600);

    return () => window.clearTimeout(timer);
  }, [catalogue, refreshPreview]);

  /* ------------------------------------------------------------------ */
  /* Actions                                                             */
  /* ------------------------------------------------------------------ */

  const buildPayload = React.useCallback(
    (published: boolean) => {
      return {
        name: form.name.trim(),
        service_code: nullable(form.service_code),
        short_description: nullable(form.short_description),
        description: nullable(form.description),
        eligibility: nullable(form.eligibility),
        instructions: nullable(form.instructions),
        partner_instructions: nullable(form.partner_instructions),
        customer_instructions: nullable(form.customer_instructions),
        processing_info: nullable(form.processing_info),
        important_notes: nullable(form.important_notes),
        terms_conditions: nullable(form.terms_conditions),
        refund_policy: nullable(form.refund_policy),
        disclaimer: nullable(form.disclaimer),
        service_category_id: form.service_category_id,
        service_type: form.service_type,
        service_provider_id: form.service_provider_id,
        service_icon: nullable(form.service_icon),
        service_image: nullable(form.service_image),
        cta_label: nullable(form.cta_label),
        default_duration_days: form.default_duration_days
          ? Number(form.default_duration_days)
          : null,
        sort_order: Number(form.sort_order || 0),
        is_loan_service: form.is_loan_service,
        is_visible: form.is_visible,
        is_active: form.is_active,
        is_published: published,
        publish_on: nullable(form.publish_on),
        expire_on: nullable(form.expire_on),
        customer_charge_label: form.customer_charge_label,
        partner_charge_label: form.partner_charge_label,
        partner_commission_label: form.partner_commission_label,
        commission_display_note: nullable(form.commission_display_note),
        commission_requires_verification: form.commission_requires_verification,
        show_customer_charge: form.show_customer_charge,
        show_partner_charge: form.show_partner_charge,
        show_partner_commission: form.show_partner_commission,
        show_commission_percentage: form.show_commission_percentage,
        show_commission_basis: form.show_commission_basis,
        show_provider_name: form.show_provider_name,
        show_referral_code: form.show_referral_code,
        show_promotional_price: form.show_promotional_price,
        show_service_type: form.show_service_type,
        show_tags: form.show_tags,
        pricing: {
          pricing_type: pricing.pricing_type,
          partner_pricing_type: pricing.partner_pricing_type,
          customer_amount: pricing.customer_amount || "0.00",
          partner_amount: pricing.partner_amount || "0.00",
          promotional_price: nullable(money(pricing.promotional_price)),
          platform_fee: pricing.platform_fee || "0.00",
          tax_percentage: pricing.tax_percentage || "0.00",
          tax_amount: pricing.tax_amount || "0.00",
          provider_fee: pricing.provider_fee || "0.00",
          other_charge_amount: pricing.other_charge_amount || "0.00",
          charge_description: nullable(money(pricing.charge_description)),
          minimum_amount: nullable(money(pricing.minimum_amount)),
          maximum_amount: nullable(money(pricing.maximum_amount)),
          quote_required: pricing.quote_required,
          contact_for_price: pricing.contact_for_price,
          charged_to: pricing.charged_to,
          display_label: nullable(money(pricing.display_label)),
          effective_from: nullable(money(pricing.effective_from)),
          effective_to: nullable(money(pricing.effective_to)),
          is_active: pricing.is_active,
        },
        commission: {
          commission_type: commission.commission_type,
          basis: commission.basis,
          amount: commission.amount || "0.00",
          rate: commission.rate || "0.00",
          cap_amount: nullable(money(commission.cap_amount)),
          calculation_basis: nullable(money(commission.calculation_basis)),
          eligible_amount_basis: commission.eligible_amount_basis,
          minimum_eligible_amount: commission.minimum_eligible_amount || "0.00",
          maximum_eligible_amount: nullable(money(commission.maximum_eligible_amount)),
          commission_trigger: nullable(money(commission.commission_trigger)),
          commission_description: nullable(money(commission.commission_description)),
          requires_approval: commission.requires_approval,
          effective_from: nullable(money(commission.effective_from)),
          effective_to: nullable(money(commission.effective_to)),
          is_active: commission.is_active,
        },
        referral: {
          service_provider_id: referral.service_provider_id,
          provider_name: referral.provider_name.trim(),
          provider_website: nullable(money(referral.provider_website)),
          common_url: nullable(money(referral.common_url)),
          partner_url_template: nullable(money(referral.partner_url_template)),
          referral_code: nullable(money(referral.referral_code)),
          coupon_code: nullable(money(referral.coupon_code)),
          affiliate_id: nullable(money(referral.affiliate_id)),
          campaign_id: nullable(money(referral.campaign_id)),
          tracking_id: nullable(money(referral.tracking_id)),
          link_type: referral.link_type,
          instructions: nullable(money(referral.instructions)),
          provider_terms: nullable(money(referral.provider_terms)),
          expiry_date: nullable(money(referral.expiry_date)),
          supports_conversion_api: referral.supports_conversion_api,
          is_active: referral.is_active,
        },
        tag_ids: tagIds,
        visibility: {
          contexts: visibilityContexts,
          is_visible: visibilityVisible,
          display_order: visibilityOrder,
        },
        document_rules: documentRules.map((rule) => ({
          doc_type: rule.doc_type || null,
          label: rule.label,
          is_mandatory: rule.is_mandatory,
          allowed_mime_types: rule.allowed_mime_types,
          max_size_kb: rule.max_size_kb,
        })),
        application_form_id: applicationFormId,
      };
    },
    [
      form,
      pricing,
      commission,
      referral,
      tagIds,
      visibilityContexts,
      visibilityVisible,
      visibilityOrder,
      documentRules,
      applicationFormId,
    ],
  );

  const handleError = (err: unknown) => {
    const message = err instanceof Error ? err.message : "Could not save the service";
    setError(message);

    if (err instanceof ApiRequestError) {
      const mapped: Record<string, string> = {};
      Object.entries(err.fieldErrors).forEach(([key, list]) => {
        if (list && list.length) mapped[key] = list[0];
      });
      setFieldErrors(mapped);
    }

    toast.error(message);
  };

  const save = async (published: boolean) => {
    setSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      if (!form.name.trim()) {
        setFieldErrors({ name: "Enter a service name." });
        setError("A service name is required.");
        return;
      }

      if (!form.service_category_id) {
        setFieldErrors({ service_category_id: "Choose a service category." });
        setError("Choose a service category before saving.");
        return;
      }

      if (!form.service_type) {
        setError("No service type is available. Refresh the catalogue and try again.");
        return;
      }

      // Always persist first as a draft. Publishing is a separate server
      // action, so a failed publish never loses the saved configuration.
      const payload = buildPayload(false);

      const { data } = serviceId
        ? await updateComposerService(Number(serviceId), payload)
        : await createComposerService(payload);

      if (published) {
        await publishComposerService(data.id);
      }

      toast.success(published ? "Service saved and published" : "Service saved as draft");

      if (!serviceId) {
        router.replace(`/dashboard/admin/services/new?id=${data.id}`);
        router.refresh();
      } else {
        await existing.reload();
      }

      await options.reload();
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async () => {
    if (!serviceId) {
      await save(true);
      return;
    }

    setPublishing(true);
    setError(null);

    try {
      const isPublished = existing.data?.data.is_published;

      if (isPublished) {
        await unpublishComposerService(Number(serviceId));
        toast.success("Service unpublished");
      } else {
        await publishComposerService(Number(serviceId));
        toast.success("Service published");
      }

      await existing.reload();
    } catch (err) {
      handleError(err);
    } finally {
      setPublishing(false);
    }
  };

  const selectCategory = (category: ComposerCategory) => {
    setForm((f) => ({ ...f, service_category_id: category.id }));
    setCategoryPickerOpen(false);
    setCategorySearch("");
  };

  const handleCategoryCreated = (category: ComposerCategory) => {
    setCategories((current) => {
      const exists = current.some((row) => row.id === category.id);
      return exists
        ? current.map((row) => (row.id === category.id ? category : row))
        : [...current, category];
    });
    setForm((f) => ({ ...f, service_category_id: category.id }));
  };

  const toggleVisibilityContext = (context: string, enabled: boolean) => {
    setVisibilityContexts((current) => {
      if (enabled) return current.includes(context) ? current : [...current, context];
      return current.filter((row) => row !== context);
    });

    setVisibilityVisible((current) => ({ ...current, [context]: enabled }));
    setVisibilityOrder((current) =>
      current[context] === undefined ? { ...current, [context]: 0 } : current,
    );
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  if (options.loading) {
    return <LoadingBlock label="Loading catalogue…" />;
  }

  if (options.error) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={options.error} onRetry={() => void options.reload()} />
      </div>
    );
  }

  if (serviceId && existing.loading && !existing.data) {
    return <LoadingBlock label="Loading service…" />;
  }

  const isPublished = Boolean(existing.data?.data.is_published);

  return (
    <div className="space-y-6">
      <PageHeader
        title={serviceId ? "Edit service" : "Add new service"}
        description="Configure a marketplace service and publish it to the Partner marketplace."
        actions={
          <>
            <Button variant="outline" onClick={() => void save(false)} disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Save className="size-4" aria-hidden />
              )}
              Save draft
            </Button>
            {serviceId ? (
              <Button variant="outline" onClick={() => void togglePublish()} disabled={publishing}>
                {publishing ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Send className="size-4" aria-hidden />
                )}
                {isPublished ? "Unpublish" : "Publish"}
              </Button>
            ) : null}
            <Button onClick={() => void save(true)} disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
              Save & publish
            </Button>
          </>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Tabs defaultValue="basics" className="min-w-0 w-full">
          <div
            className="-mx-1 w-full max-w-full touch-pan-x overflow-x-auto overscroll-x-contain px-1 pb-2"
            aria-label="Service configuration sections"
          >
            <TabsList variant="line" className="inline-flex w-max min-w-max justify-start gap-1">
              {COMPOSER_TABS.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="min-h-11 flex-none whitespace-nowrap px-3"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {/* ---------------- Basics ---------------- */}
          <TabsContent value="basics" className="mt-4 space-y-4">
            <SectionCard title="Basic information" description="What partners see on the card.">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Service name" htmlFor="svc-name" required error={fieldErrors.name}>
                  <Input
                    id="svc-name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="h-11 text-base"
                    required
                  />
                </Field>

                <Field label="Service code" htmlFor="svc-code" error={fieldErrors.service_code}>
                  <Input
                    id="svc-code"
                    value={form.service_code}
                    onChange={(e) => setForm((f) => ({ ...f, service_code: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field
                  label="Short description"
                  htmlFor="svc-short"
                  className="sm:col-span-2"
                  error={fieldErrors.short_description}
                >
                  <Textarea
                    id="svc-short"
                    value={form.short_description}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, short_description: e.target.value }))
                    }
                    className="min-h-20 text-base"
                  />
                </Field>

                <Field label="Full description" htmlFor="svc-desc" className="sm:col-span-2">
                  <Textarea
                    id="svc-desc"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="min-h-28 text-base"
                  />
                </Field>

                <Field label="Eligibility" htmlFor="svc-elig" className="sm:col-span-2">
                  <Textarea
                    id="svc-elig"
                    value={form.eligibility}
                    onChange={(e) => setForm((f) => ({ ...f, eligibility: e.target.value }))}
                    className="min-h-20 text-base"
                  />
                </Field>

                <Field label="Icon name" htmlFor="svc-icon" hint="Lucide icon name.">
                  <Input
                    id="svc-icon"
                    value={form.service_icon}
                    onChange={(e) => setForm((f) => ({ ...f, service_icon: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Image path" htmlFor="svc-image">
                  <Input
                    id="svc-image"
                    value={form.service_image}
                    onChange={(e) => setForm((f) => ({ ...f, service_image: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Provider" htmlFor="svc-provider">
                  <Select
                    value={form.service_provider_id ? String(form.service_provider_id) : ALL}
                    onValueChange={(value) =>
                      setForm((f) => ({
                        ...f,
                        service_provider_id: value === ALL ? null : Number(value),
                      }))
                    }
                  >
                    <SelectTrigger id="svc-provider" className="h-11 w-full">
                      <SelectValue placeholder="No provider" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>No provider</SelectItem>
                      {providers.map((provider) => (
                        <SelectItem key={provider.id} value={String(provider.id)}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Processing time (days)" htmlFor="svc-duration">
                  <Input
                    id="svc-duration"
                    type="number"
                    min={1}
                    value={form.default_duration_days}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, default_duration_days: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Display order" htmlFor="svc-order">
                  <Input
                    id="svc-order"
                    type="number"
                    min={0}
                    value={form.sort_order}
                    onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Custom CTA label" htmlFor="svc-cta" hint="Leave blank to use the default.">
                  <Input
                    id="svc-cta"
                    value={form.cta_label}
                    onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="Card labels" description="Wording shown next to each figure.">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Customer charge label" htmlFor="lbl-customer">
                  <Input
                    id="lbl-customer"
                    value={form.customer_charge_label}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, customer_charge_label: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Partner charge label" htmlFor="lbl-partner">
                  <Input
                    id="lbl-partner"
                    value={form.partner_charge_label}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, partner_charge_label: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Commission label" htmlFor="lbl-commission">
                  <Input
                    id="lbl-commission"
                    value={form.partner_commission_label}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, partner_commission_label: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
                <Field
                  label="Commission note"
                  htmlFor="lbl-note"
                  className="sm:col-span-3"
                  hint="Never promise guaranteed earnings."
                >
                  <Input
                    id="lbl-note"
                    value={form.commission_display_note}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, commission_display_note: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="What the card shows" description="Toggle each figure on or off.">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {(
                  [
                    ["show_customer_charge", "Customer charge"],
                    ["show_partner_charge", "Partner charge"],
                    ["show_partner_commission", "Partner commission"],
                    ["show_commission_percentage", "Commission percentage"],
                    ["show_commission_basis", "Commission basis"],
                    ["show_provider_name", "Provider name"],
                    ["show_referral_code", "Referral code"],
                    ["show_promotional_price", "Promotional price"],
                    ["show_service_type", "Service type"],
                    ["show_tags", "Promotional tags"],
                    ["commission_requires_verification", "Commission needs verification"],
                    ["is_visible", "Visible"],
                    ["is_active", "Active"],
                    ["is_loan_service", "Loan service"],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className="flex min-h-11 items-center gap-3 rounded-lg border px-3"
                  >
                    <Switch
                      id={key}
                      checked={form[key]}
                      onCheckedChange={(checked) => setForm((f) => ({ ...f, [key]: checked }))}
                    />
                    <Label htmlFor={key} className="min-w-0 truncate">
                      {label}
                    </Label>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Publish on" htmlFor="publish-on">
                  <Input
                    id="publish-on"
                    type="date"
                    value={form.publish_on}
                    onChange={(e) => setForm((f) => ({ ...f, publish_on: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
                <Field label="Expire on" htmlFor="expire-on">
                  <Input
                    id="expire-on"
                    type="date"
                    value={form.expire_on}
                    onChange={(e) => setForm((f) => ({ ...f, expire_on: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>
              </div>
            </SectionCard>
          </TabsContent>

          {/* ---------------- Category ---------------- */}
          <TabsContent value="category" className="mt-4 space-y-4">
            <SectionCard
              title="Category & subcategory"
              description="Services are grouped by category. Create one without leaving this page."
              actions={
                <Button
                  size="sm"
                  onClick={() => {
                    setCategoryParentId(null);
                    setCategoryParentName(null);
                    setCategoryDialogOpen(true);
                  }}
                >
                  <Plus className="size-4" aria-hidden />
                  Create new category
                </Button>
              }
            >
              <Field label="Selected category" htmlFor="cat-selected" required error={fieldErrors.service_category_id}>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Input
                      id="cat-selected"
                      value={selectedCategory ? selectedCategory.name : ""}
                      readOnly
                      placeholder="No category selected"
                      className="h-11 text-base"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCategoryPickerOpen((open) => !open)}
                      aria-expanded={categoryPickerOpen}
                      className="min-h-11 shrink-0"
                    >
                      {categoryPickerOpen ? "Close" : "Choose"}
                    </Button>
                  </div>

                  {categoryPickerOpen ? (
                    <div className="rounded-lg border p-3">
                      <Input
                        type="search"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Search categories…"
                        aria-label="Search categories"
                        className="h-11 text-base"
                      />

                      {visibleCategories.length === 0 ? (
                        <p className="mt-3 text-sm text-muted-foreground">
                          No category matches. Create one with the button above.
                        </p>
                      ) : (
                        <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
                          {visibleCategories.map((category) => (
                            <li key={category.id}>
                              <button
                                type="button"
                                onClick={() => selectCategory(category)}
                                className={cn(
                                  "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm hover:bg-brand-surface",
                                  form.service_category_id === category.id
                                    ? "bg-brand-surface font-medium"
                                    : "",
                                )}
                              >
                                <span className="truncate">{category.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  {category.services_count} services
                                </span>
                              </button>

                              {childrenOf(category.id).length ? (
                                <ul className="ml-4 border-l pl-2">
                                  {childrenOf(category.id).map((child) => (
                                    <li key={child.id}>
                                      <button
                                        type="button"
                                        onClick={() => selectCategory(child)}
                                        className={cn(
                                          "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm hover:bg-brand-surface",
                                          form.service_category_id === child.id
                                            ? "bg-brand-surface font-medium"
                                            : "",
                                        )}
                                      >
                                        <span className="truncate">{child.name}</span>
                                        <span className="text-xs text-muted-foreground">
                                          {child.services_count}
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>
              </Field>

              {selectedCategory ? (
                <div className="mt-4 rounded-lg border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{selectedCategory.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedCategory.code ?? "No code"} ·{" "}
                        {selectedCategory.services_count} services ·{" "}
                        {selectedCategory.children_count} subcategories
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">
                        {selectedCategory.is_published ? "Published" : "Unpublished"}
                      </Badge>
                      <Badge variant="outline">
                        {selectedCategory.is_active ? "Active" : "Inactive"}
                      </Badge>
                      <Badge variant="outline">
                        {selectedCategory.is_visible ? "On marketplace" : "Hidden"}
                      </Badge>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setCategoryParentId(selectedCategory.id);
                      setCategoryParentName(selectedCategory.name);
                      setCategoryDialogOpen(true);
                    }}
                  >
                    <Plus className="size-4" aria-hidden />
                    Create subcategory
                  </Button>
                </div>
              ) : null}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Service type ---------------- */}
          <TabsContent value="type" className="mt-4 space-y-4">
            <SectionCard
              title="Service type"
              description="The type decides the call to action and which parts of the form apply."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {serviceTypes.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, service_type: type.code }))}
                    aria-pressed={form.service_type === type.code}
                    className={cn(
                      "flex min-h-11 flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors hover:bg-brand-surface",
                      form.service_type === type.code ? "border-primary bg-brand-surface" : "",
                    )}
                  >
                    <span className="text-sm font-medium">{type.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {type.code}
                    </span>
                  </button>
                ))}
              </div>

              {selectedType ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedType.supports_application_form ? (
                    <Badge variant="outline">Application form</Badge>
                  ) : null}
                  {selectedType.supports_document_requirements ? (
                    <Badge variant="outline">Document requirements</Badge>
                  ) : null}
                  {selectedType.supports_referral ? (
                    <Badge variant="outline">External referral</Badge>
                  ) : null}
                  {selectedType.supports_lead_form ? <Badge variant="outline">Lead form</Badge> : null}
                  {selectedType.supports_pricing ? <Badge variant="outline">Pricing</Badge> : null}
                  {selectedType.supports_commission ? (
                    <Badge variant="outline">Commission</Badge>
                  ) : null}
                </div>
              ) : null}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Pricing ---------------- */}
          <TabsContent value="pricing" className="mt-4 space-y-4">
            <SectionCard
              title="Pricing & charges"
              description="What the customer pays and what the partner pays."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Pricing model" htmlFor="pricing-model">
                  <Select
                    value={pricing.pricing_type}
                    onValueChange={(value) => setPricing((p) => ({ ...p, pricing_type: value }))}
                  >
                    <SelectTrigger id="pricing-model" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(catalogue?.pricing_models ?? []).map((model) => (
                        <SelectItem key={model} value={model}>
                          {model.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Partner pricing model" htmlFor="partner-pricing-model">
                  <Select
                    value={pricing.partner_pricing_type}
                    onValueChange={(value) =>
                      setPricing((p) => ({ ...p, partner_pricing_type: value }))
                    }
                  >
                    <SelectTrigger id="partner-pricing-model" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(catalogue?.pricing_models ?? []).map((model) => (
                        <SelectItem key={model} value={model}>
                          {model.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Customer amount (INR)" htmlFor="pricing-customer">
                  <Input
                    id="pricing-customer"
                    inputMode="decimal"
                    value={pricing.customer_amount}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, customer_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Partner amount (INR)" htmlFor="pricing-partner">
                  <Input
                    id="pricing-partner"
                    inputMode="decimal"
                    value={pricing.partner_amount}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, partner_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Promotional price (INR)" htmlFor="pricing-promo">
                  <Input
                    id="pricing-promo"
                    inputMode="decimal"
                    value={pricing.promotional_price ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, promotional_price: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Additional charge (INR)" htmlFor="pricing-other">
                  <Input
                    id="pricing-other"
                    inputMode="decimal"
                    value={pricing.other_charge_amount}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, other_charge_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Additional charge description" htmlFor="pricing-other-desc">
                  <Input
                    id="pricing-other-desc"
                    value={pricing.charge_description ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, charge_description: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Charge is borne by" htmlFor="pricing-charged-to">
                  <Select
                    value={pricing.charged_to}
                    onValueChange={(value) => setPricing((p) => ({ ...p, charged_to: value }))}
                  >
                    <SelectTrigger id="pricing-charged-to" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="customer">Customer</SelectItem>
                      <SelectItem value="partner">Partner</SelectItem>
                      <SelectItem value="provider">Provider</SelectItem>
                      <SelectItem value="platform">Platform</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Platform fee (INR)" htmlFor="pricing-platform-fee">
                  <Input
                    id="pricing-platform-fee"
                    inputMode="decimal"
                    value={pricing.platform_fee}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, platform_fee: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Provider fee (INR)" htmlFor="pricing-provider-fee">
                  <Input
                    id="pricing-provider-fee"
                    inputMode="decimal"
                    value={pricing.provider_fee}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, provider_fee: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Tax percentage" htmlFor="pricing-tax-pct">
                  <Input
                    id="pricing-tax-pct"
                    inputMode="decimal"
                    value={pricing.tax_percentage}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, tax_percentage: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Tax amount (INR)" htmlFor="pricing-tax-amount">
                  <Input
                    id="pricing-tax-amount"
                    inputMode="decimal"
                    value={pricing.tax_amount}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, tax_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Minimum amount (INR)" htmlFor="pricing-min">
                  <Input
                    id="pricing-min"
                    inputMode="decimal"
                    value={pricing.minimum_amount ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, minimum_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Maximum amount (INR)" htmlFor="pricing-max">
                  <Input
                    id="pricing-max"
                    inputMode="decimal"
                    value={pricing.maximum_amount ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, maximum_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Effective from" htmlFor="pricing-from">
                  <Input
                    id="pricing-from"
                    type="date"
                    value={pricing.effective_from ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, effective_from: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Effective to" htmlFor="pricing-to">
                  <Input
                    id="pricing-to"
                    type="date"
                    value={pricing.effective_to ?? ""}
                    onChange={(e) =>
                      setPricing((p) => ({ ...p, effective_to: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="pricing-quote"
                    checked={pricing.quote_required}
                    onCheckedChange={(checked) =>
                      setPricing((p) => ({ ...p, quote_required: checked }))
                    }
                  />
                  <Label htmlFor="pricing-quote">Quote required</Label>
                </div>
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="pricing-contact"
                    checked={pricing.contact_for_price}
                    onCheckedChange={(checked) =>
                      setPricing((p) => ({ ...p, contact_for_price: checked }))
                    }
                  />
                  <Label htmlFor="pricing-contact">Contact for price</Label>
                </div>
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="pricing-active"
                    checked={pricing.is_active}
                    onCheckedChange={(checked) => setPricing((p) => ({ ...p, is_active: checked }))}
                  />
                  <Label htmlFor="pricing-active">Pricing active</Label>
                </div>
              </div>

              {freeService ? (
                <p className="mt-4 rounded-lg bg-brand-surface p-3 text-sm text-muted-foreground">
                  This is a free service — the Main Wallet balance is not deducted when a partner
                  applies.
                </p>
              ) : null}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Commission ---------------- */}
          <TabsContent value="commission" className="mt-4 space-y-4">
            <SectionCard
              title="Partner commission"
              description="Choose the calculation basis explicitly. Potential commission is never guaranteed."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Commission type" htmlFor="comm-type">
                  <Select
                    value={commission.commission_type}
                    onValueChange={(value) =>
                      setCommission((c) => ({ ...c, commission_type: value }))
                    }
                  >
                    <SelectTrigger id="comm-type" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(catalogue?.commission_types ?? []).map((type) => (
                        <SelectItem key={type} value={type}>
                          {type.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Basis" htmlFor="comm-basis">
                  <Select
                    value={commission.basis}
                    onValueChange={(value) => setCommission((c) => ({ ...c, basis: value }))}
                  >
                    <SelectTrigger id="comm-basis" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed</SelectItem>
                      <SelectItem value="percentage">Percentage</SelectItem>
                      <SelectItem value="loan_disbursement">Loan disbursement</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  label="Eligible amount basis"
                  htmlFor="comm-eligible"
                  required
                  hint="The amount the commission is calculated from."
                >
                  <Select
                    value={commission.eligible_amount_basis}
                    onValueChange={(value) =>
                      setCommission((c) => ({ ...c, eligible_amount_basis: value }))
                    }
                  >
                    <SelectTrigger id="comm-eligible" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(catalogue?.eligible_bases ?? []).map((basis) => (
                        <SelectItem key={basis} value={basis}>
                          {basis.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Fixed amount (INR)" htmlFor="comm-amount">
                  <Input
                    id="comm-amount"
                    inputMode="decimal"
                    value={commission.amount}
                    onChange={(e) => setCommission((c) => ({ ...c, amount: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Rate (%)" htmlFor="comm-rate">
                  <Input
                    id="comm-rate"
                    inputMode="decimal"
                    value={commission.rate}
                    onChange={(e) => setCommission((c) => ({ ...c, rate: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Cap amount (INR)" htmlFor="comm-cap">
                  <Input
                    id="comm-cap"
                    inputMode="decimal"
                    value={commission.cap_amount ?? ""}
                    onChange={(e) =>
                      setCommission((c) => ({ ...c, cap_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Minimum eligible amount (INR)" htmlFor="comm-min">
                  <Input
                    id="comm-min"
                    inputMode="decimal"
                    value={commission.minimum_eligible_amount}
                    onChange={(e) =>
                      setCommission((c) => ({ ...c, minimum_eligible_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Maximum eligible amount (INR)" htmlFor="comm-max">
                  <Input
                    id="comm-max"
                    inputMode="decimal"
                    value={commission.maximum_eligible_amount ?? ""}
                    onChange={(e) =>
                      setCommission((c) => ({ ...c, maximum_eligible_amount: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Commission trigger" htmlFor="comm-trigger">
                  <Select
                    value={commission.commission_trigger ?? ALL}
                    onValueChange={(value) =>
                      setCommission((c) => ({
                        ...c,
                        commission_trigger: value === ALL ? null : value,
                      }))
                    }
                  >
                    <SelectTrigger id="comm-trigger" className="h-11 w-full">
                      <SelectValue placeholder="Select trigger" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>Not set</SelectItem>
                      {(catalogue?.commission_triggers ?? []).map((trigger) => (
                        <SelectItem key={trigger} value={trigger}>
                          {trigger.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Commission description" htmlFor="comm-desc" className="sm:col-span-2">
                  <Textarea
                    id="comm-desc"
                    value={commission.commission_description ?? ""}
                    onChange={(e) =>
                      setCommission((c) => ({ ...c, commission_description: e.target.value }))
                    }
                    className="min-h-20 text-base"
                  />
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="comm-approval"
                    checked={commission.requires_approval}
                    onCheckedChange={(checked) =>
                      setCommission((c) => ({ ...c, requires_approval: checked }))
                    }
                  />
                  <Label htmlFor="comm-approval">Requires approval before credit</Label>
                </div>
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="comm-active"
                    checked={commission.is_active}
                    onCheckedChange={(checked) =>
                      setCommission((c) => ({ ...c, is_active: checked }))
                    }
                  />
                  <Label htmlFor="comm-active">Commission active</Label>
                </div>
              </div>
            </SectionCard>
          </TabsContent>

          {/* ---------------- Tags ---------------- */}
          <TabsContent value="tags" className="mt-4 space-y-4">
            <SectionCard
              title="Promotional tags"
              description="Pick from the tag library configured in the admin panel."
            >
              {tags.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tags have been configured yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {tags.map((tag) => {
                    const checked = tagIds.includes(tag.id);
                    return (
                      <label
                        key={tag.id}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm",
                          checked ? "border-primary bg-brand-surface" : "",
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            setTagIds((current) =>
                              value === true
                                ? [...current, tag.id]
                                : current.filter((id) => id !== tag.id),
                            )
                          }
                        />
                        <span className="truncate">{tag.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Visibility ---------------- */}
          <TabsContent value="visibility" className="mt-4 space-y-4">
            <SectionCard
              title="Marketplace visibility"
              description="Choose where this service appears in the Partner marketplace."
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(catalogue?.visibility_contexts ?? []).map((context) => {
                  const enabled = visibilityContexts.includes(context);
                  return (
                    <div
                      key={context}
                      className="flex min-h-11 items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <Label htmlFor={`vis-${context}`} className="truncate">
                        {context.replace(/_/g, " ")}
                      </Label>
                      <Switch
                        id={`vis-${context}`}
                        checked={enabled}
                        onCheckedChange={(checked) => toggleVisibilityContext(context, checked)}
                      />
                    </div>
                  );
                })}
              </div>

              {visibilityContexts.length ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibilityContexts.map((context) => (
                    <Field
                      key={context}
                      label={`${context.replace(/_/g, " ")} display order`}
                      htmlFor={`order-${context}`}
                    >
                      <Input
                        id={`order-${context}`}
                        type="number"
                        min={0}
                        value={visibilityOrder[context] ?? 0}
                        onChange={(e) =>
                          setVisibilityOrder((current) => ({
                            ...current,
                            [context]: Number(e.target.value) || 0,
                          }))
                        }
                        className="h-11 text-base"
                      />
                    </Field>
                  ))}
                </div>
              ) : null}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Referral ---------------- */}
          <TabsContent value="referral" className="mt-4 space-y-4">
            <SectionCard
              title="External referral configuration"
              description="Used when the partner is sent to an external provider."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Provider" htmlFor="ref-provider">
                  <Select
                    value={referral.service_provider_id ? String(referral.service_provider_id) : ALL}
                    onValueChange={(value) =>
                      setReferral((r) => ({
                        ...r,
                        service_provider_id: value === ALL ? null : Number(value),
                      }))
                    }
                  >
                    <SelectTrigger id="ref-provider" className="h-11 w-full">
                      <SelectValue placeholder="No provider" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>No provider</SelectItem>
                      {providers.map((provider) => (
                        <SelectItem key={provider.id} value={String(provider.id)}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Provider name" htmlFor="ref-name">
                  <Input
                    id="ref-name"
                    value={referral.provider_name}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, provider_name: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Provider website" htmlFor="ref-website">
                  <Input
                    id="ref-website"
                    value={referral.provider_website ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, provider_website: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Common URL" htmlFor="ref-url" className="sm:col-span-2">
                  <Input
                    id="ref-url"
                    value={referral.common_url ?? ""}
                    onChange={(e) => setReferral((r) => ({ ...r, common_url: e.target.value }))}
                    className="h-11 text-base"
                  />
                </Field>

                <Field
                  label="Partner URL template"
                  htmlFor="ref-template"
                  className="sm:col-span-2"
                  hint="Use {partner_id} or {referral_code} as placeholders."
                >
                  <Input
                    id="ref-template"
                    value={referral.partner_url_template ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, partner_url_template: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Referral code" htmlFor="ref-code">
                  <Input
                    id="ref-code"
                    value={referral.referral_code ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, referral_code: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Coupon code" htmlFor="ref-coupon">
                  <Input
                    id="ref-coupon"
                    value={referral.coupon_code ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, coupon_code: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Affiliate id" htmlFor="ref-affiliate">
                  <Input
                    id="ref-affiliate"
                    value={referral.affiliate_id ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, affiliate_id: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Campaign id" htmlFor="ref-campaign">
                  <Input
                    id="ref-campaign"
                    value={referral.campaign_id ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, campaign_id: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Tracking id" htmlFor="ref-tracking">
                  <Input
                    id="ref-tracking"
                    value={referral.tracking_id ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, tracking_id: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Link type" htmlFor="ref-link-type">
                  <Select
                    value={referral.link_type}
                    onValueChange={(value) =>
                      setReferral((r) => ({ ...r, link_type: value }))
                    }
                  >
                    <SelectTrigger id="ref-link-type" className="h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="common_url">Common URL</SelectItem>
                      <SelectItem value="partner_url">Partner URL template</SelectItem>
                      <SelectItem value="coupon">Coupon code</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field label="Expiry date" htmlFor="ref-expiry">
                  <Input
                    id="ref-expiry"
                    type="date"
                    value={referral.expiry_date ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, expiry_date: e.target.value }))
                    }
                    className="h-11 text-base"
                  />
                </Field>

                <Field label="Referral instructions" htmlFor="ref-instructions" className="sm:col-span-2">
                  <Textarea
                    id="ref-instructions"
                    value={referral.instructions ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, instructions: e.target.value }))
                    }
                    className="min-h-20 text-base"
                  />
                </Field>

                <Field label="Provider terms" htmlFor="ref-terms" className="sm:col-span-2">
                  <Textarea
                    id="ref-terms"
                    value={referral.provider_terms ?? ""}
                    onChange={(e) =>
                      setReferral((r) => ({ ...r, provider_terms: e.target.value }))
                    }
                    className="min-h-20 text-base"
                  />
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="ref-conversion"
                    checked={referral.supports_conversion_api}
                    onCheckedChange={(checked) =>
                      setReferral((r) => ({ ...r, supports_conversion_api: checked }))
                    }
                  />
                  <Label htmlFor="ref-conversion">Supports conversion API</Label>
                </div>
                <div className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
                  <Switch
                    id="ref-active"
                    checked={referral.is_active}
                    onCheckedChange={(checked) => setReferral((r) => ({ ...r, is_active: checked }))}
                  />
                  <Label htmlFor="ref-active">Referral active</Label>
                </div>
              </div>
            </SectionCard>
          </TabsContent>

          {/* ---------------- Application form ---------------- */}
          <TabsContent value="form" className="mt-4 space-y-4">
            <SectionCard
              title="Application form"
              description="Link the published form partners fill in when they apply."
            >
              {forms.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No application forms have been created yet. Build one in the Form Builder first.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Application form" htmlFor="app-form">
                    <Select
                      value={applicationFormId ? String(applicationFormId) : ALL}
                      onValueChange={(value) =>
                        setApplicationFormId(value === ALL ? null : Number(value))
                      }
                    >
                      <SelectTrigger id="app-form" className="h-11 w-full">
                        <SelectValue placeholder="No form linked" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL}>No form linked</SelectItem>
                        {forms.map((form) => (
                          <SelectItem key={form.id} value={String(form.id)}>
                            {form.title} ({form.status})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Documents ---------------- */}
          <TabsContent value="documents" className="mt-4 space-y-4">
            <SectionCard
              title="Document requirements"
              description="The documents a partner must upload with the application."
              actions={
                <Button
                  size="sm"
                  onClick={() =>
                    setDocumentRules((current) => [
                      ...current,
                      {
                        doc_type: "",
                        label: "",
                        is_mandatory: true,
                        allowed_mime_types: null,
                        max_size_kb: 5120,
                      },
                    ])
                  }
                >
                  <Plus className="size-4" aria-hidden />
                  Add document
                </Button>
              }
            >
              {documentRules.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No document requirements configured for this service.
                </p>
              ) : (
                <ul className="space-y-3">
                  {documentRules.map((rule, index) => (
                    <li key={index} className="rounded-lg border p-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Document label" htmlFor={`doc-label-${index}`} required>
                          <Input
                            id={`doc-label-${index}`}
                            value={rule.label}
                            onChange={(e) =>
                              setDocumentRules((current) =>
                                current.map((row, i) =>
                                  i === index ? { ...row, label: e.target.value } : row,
                                ),
                              )
                            }
                            className="h-11 text-base"
                          />
                        </Field>
                        <Field label="Document type" htmlFor={`doc-type-${index}`}>
                          <Input
                            id={`doc-type-${index}`}
                            value={rule.doc_type}
                            placeholder="e.g. PAN_CARD"
                            onChange={(e) =>
                              setDocumentRules((current) =>
                                current.map((row, i) =>
                                  i === index ? { ...row, doc_type: e.target.value } : row,
                                ),
                              )
                            }
                            className="h-11 text-base"
                          />
                        </Field>
                        <Field label="Allowed mime types" htmlFor={`doc-mime-${index}`}>
                          <Input
                            id={`doc-mime-${index}`}
                            value={rule.allowed_mime_types ?? ""}
                            placeholder="image/jpeg,application/pdf"
                            onChange={(e) =>
                              setDocumentRules((current) =>
                                current.map((row, i) =>
                                  i === index ? { ...row, allowed_mime_types: e.target.value } : row,
                                ),
                              )
                            }
                            className="h-11 text-base"
                          />
                        </Field>
                        <Field label="Maximum size (KB)" htmlFor={`doc-size-${index}`}>
                          <Input
                            id={`doc-size-${index}`}
                            type="number"
                            min={1}
                            value={rule.max_size_kb}
                            onChange={(e) =>
                              setDocumentRules((current) =>
                                current.map((row, i) =>
                                  i === index
                                    ? { ...row, max_size_kb: Number(e.target.value) || 1 }
                                    : row,
                                ),
                              )
                            }
                            className="h-11 text-base"
                          />
                        </Field>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="flex min-h-11 items-center gap-3">
                          <Switch
                            id={`doc-mandatory-${index}`}
                            checked={rule.is_mandatory}
                            onCheckedChange={(checked) =>
                              setDocumentRules((current) =>
                                current.map((row, i) =>
                                  i === index ? { ...row, is_mandatory: checked } : row,
                                ),
                              )
                            }
                          />
                          <Label htmlFor={`doc-mandatory-${index}`}>Mandatory</Label>
                        </div>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setDocumentRules((current) => current.filter((_, i) => i !== index))
                          }
                          aria-label="Remove document requirement"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </TabsContent>

          {/* ---------------- Instructions & terms ---------------- */}
          <TabsContent value="content" className="mt-4 space-y-4">
            <SectionCard
              title="Instructions, terms & policies"
              description="Shown on the service detail page in the Partner marketplace."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="General instructions" htmlFor="instr-general">
                  <Textarea
                    id="instr-general"
                    value={form.instructions ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
                  />
                </Field>
                <Field label="Partner instructions" htmlFor="instr-partner">
                  <Textarea
                    id="instr-partner"
                    value={form.partner_instructions ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, partner_instructions: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Customer instructions" htmlFor="instr-customer">
                  <Textarea
                    id="instr-customer"
                    value={form.customer_instructions ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, customer_instructions: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Processing information" htmlFor="instr-processing">
                  <Textarea
                    id="instr-processing"
                    value={form.processing_info ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, processing_info: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Important notes" htmlFor="instr-notes">
                  <Textarea
                    id="instr-notes"
                    value={form.important_notes ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, important_notes: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Terms & conditions" htmlFor="instr-terms">
                  <Textarea
                    id="instr-terms"
                    value={form.terms_conditions ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, terms_conditions: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Refund policy" htmlFor="instr-refund">
                  <Textarea
                    id="instr-refund"
                    value={form.refund_policy ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) => setForm((f) => ({ ...f, refund_policy: e.target.value }))}
                  />
                </Field>
                <Field label="Disclaimer" htmlFor="instr-disclaimer">
                  <Textarea
                    id="instr-disclaimer"
                    value={form.disclaimer ?? ""}
                    className="min-h-24 text-base"
                    onChange={(e) => setForm((f) => ({ ...f, disclaimer: e.target.value }))}
                  />
                </Field>
              </div>
            </SectionCard>
          </TabsContent>
        </Tabs>

        {/* ---------------- Live preview ---------------- */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <Card className="gap-4">
            <CardHeader className="px-4 sm:px-6">
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <Eye className="size-4" aria-hidden />
                  Live preview
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={previewMode === "desktop" ? "default" : "ghost"}
                    onClick={() => setPreviewMode("desktop")}
                    aria-label="Desktop preview"
                  >
                    <Monitor className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="sm"
                    variant={previewMode === "mobile" ? "default" : "ghost"}
                    onClick={() => setPreviewMode("mobile")}
                    aria-label="Mobile preview"
                  >
                    <Smartphone className="size-4" aria-hidden />
                  </Button>
                </div>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Rendered by the server with the same rules as the Partner marketplace.
              </p>
            </CardHeader>
            <CardContent className="px-4 sm:px-6">
              {previewLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Updating preview…
                </div>
              ) : preview ? (
                <ComposerPreviewCard preview={preview} mode={previewMode} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  The preview appears once the service has a name.
                </p>
              )}
            </CardContent>
          </Card>

          {serviceId ? (
            <Card className="mt-4 gap-3 py-4">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="text-base">Status</CardTitle>
              </CardHeader>
              <CardContent className="px-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={isPublished ? "PUBLISHED" : "DRAFT"} />
                  {existing.data?.data.published_at ? (
                    <span className="text-xs text-muted-foreground">
                      Published {existing.data.data.published_at.slice(0, 10)}
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <ComposerCategoryDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        parentId={categoryParentId}
        parentName={categoryParentName}
        onCreated={handleCategoryCreated}
        onSaved={(category) =>
          setCategories((current) =>
            current.map((row) => (row.id === category.id ? category : row)),
          )
        }
      />
    </div>
  );
}
