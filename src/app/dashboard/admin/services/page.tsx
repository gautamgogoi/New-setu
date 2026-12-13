"use client";

import * as React from "react";
import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatINR } from "@/lib/format";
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
import type {
  DocumentRule,
  PricingRow,
  Service,
  ServiceCategory,
  ServiceProduct,
} from "@/components/dashboard/types";

const CENTRE_TYPES = ["RETAIL_CENTRE", "KIOSK", "BRANCH", "AUTHORISED_CENTRE"];

type ServiceForm = {
  name: string;
  category_id: string;
  description: string;
  status: string;
};

type ProductForm = { name: string; price: string; description: string; status: string };

type RuleForm = { document_type: string; label: string; required: boolean };

export default function AdminServicesPage() {
  const categories = useResource<Paginated<ServiceCategory>>("/services/categories?per_page=100");
  const [categoryId, setCategoryId] = React.useState("ALL");
  const services = useResource<Paginated<Service>>(
    `/services${qs({ category_id: categoryId === "ALL" ? "" : categoryId, per_page: 100 })}`,
  );

  const [serviceDialog, setServiceDialog] = React.useState(false);
  const [editingService, setEditingService] = React.useState<Service | null>(null);
  const [serviceForm, setServiceForm] = React.useState<ServiceForm>({
    name: "",
    category_id: "",
    description: "",
    status: "ACTIVE",
  });
  const [serviceError, setServiceError] = React.useState<string | null>(null);
  const [serviceFieldErrors, setServiceFieldErrors] = React.useState<Record<string, string>>({});
  const [savingService, setSavingService] = React.useState(false);

  const [detailId, setDetailId] = React.useState<number | null>(null);
  const detail = useResource<Service>(detailId ? `/services/${detailId}` : null);
  const pricing = useResource<PricingRow[]>(detailId ? `/services/${detailId}/pricing` : null);
  const rules = useResource<DocumentRule[]>(detailId ? `/services/document-rules?service_id=${detailId}` : null);

  const [productDialog, setProductDialog] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ServiceProduct | null>(null);
  const [productForm, setProductForm] = React.useState<ProductForm>({
    name: "",
    price: "",
    description: "",
    status: "ACTIVE",
  });
  const [productError, setProductError] = React.useState<string | null>(null);
  const [savingProduct, setSavingProduct] = React.useState(false);

  const [ruleDialog, setRuleDialog] = React.useState(false);
  const [ruleForm, setRuleForm] = React.useState<RuleForm>({
    document_type: "",
    label: "",
    required: true,
  });
  const [ruleError, setRuleError] = React.useState<string | null>(null);
  const [savingRule, setSavingRule] = React.useState(false);

  const [deleting, setDeleting] = React.useState<{ kind: "service" | "product" | "rule"; id: number } | null>(
    null,
  );
  const [pricingDraft, setPricingDraft] = React.useState<PricingRow[]>([]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPricingDraft(pricing.data ?? []);
    });
  }, [pricing.data]);

  const rows = services.data?.data ?? [];

  const openServiceDialog = (service?: Service) => {
    setEditingService(service ?? null);
    setServiceForm({
      name: service?.name ?? "",
      category_id: service?.category_id ? String(service.category_id) : "",
      description: service?.description ?? "",
      status: service?.status ?? "ACTIVE",
    });
    setServiceError(null);
    setServiceFieldErrors({});
    setServiceDialog(true);
  };

  const saveService = async () => {
    setSavingService(true);
    setServiceError(null);
    setServiceFieldErrors({});
    try {
      const body = {
        ...serviceForm,
        category_id: serviceForm.category_id ? Number(serviceForm.category_id) : null,
      };
      if (editingService) {
        await api(`/services/${editingService.id}`, { method: "PATCH", body });
        toast.success("Service updated");
      } else {
        await api("/services", { method: "POST", body });
        toast.success("Service created");
      }
      setServiceDialog(false);
      await services.reload();
      if (detailId) await detail.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save service";
      setServiceError(message);
      if (err && typeof err === "object" && "fieldErrors" in err) {
        const fe = (err as { fieldErrors?: Record<string, string[]> }).fieldErrors ?? {};
        const mapped: Record<string, string> = {};
        Object.entries(fe).forEach(([k, v]) => {
          if (v && v.length) mapped[k] = v[0];
        });
        setServiceFieldErrors(mapped);
      }
      toast.error(message);
    } finally {
      setSavingService(false);
    }
  };

  const saveProduct = async () => {
    if (!detailId) return;
    setSavingProduct(true);
    setProductError(null);
    try {
      const body = {
        ...productForm,
        service_id: detailId,
        price: productForm.price ? Number(productForm.price) : null,
      };
      if (editingProduct) {
        await api(`/services/products/${editingProduct.id}`, { method: "PATCH", body });
        toast.success("Product updated");
      } else {
        await api("/services/products", { method: "POST", body });
        toast.success("Product created");
      }
      setProductDialog(false);
      await detail.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save product";
      setProductError(message);
      toast.error(message);
    } finally {
      setSavingProduct(false);
    }
  };

  const saveRule = async () => {
    if (!detailId) return;
    setSavingRule(true);
    setRuleError(null);
    try {
      await api("/services/document-rules", {
        method: "POST",
        body: {
          service_id: detailId,
          document_type: ruleForm.document_type,
          label: ruleForm.label || ruleForm.document_type,
          required: ruleForm.required,
        },
      });
      toast.success("Document rule added");
      setRuleDialog(false);
      setRuleForm({ document_type: "", label: "", required: true });
      await rules.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not add rule";
      setRuleError(message);
      toast.error(message);
    } finally {
      setSavingRule(false);
    }
  };

  const savePricing = async (rows: PricingRow[]) => {
    if (!detailId) return;
    setSavingService(true);
    try {
      await api(`/services/${detailId}/pricing`, {
        method: "PATCH",
        body: { pricing: rows.map((r) => ({ ...r, amount: Number(r.amount ?? 0) })) },
      });
      toast.success("Pricing updated");
      await pricing.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update pricing");
    } finally {
      setSavingService(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSavingService(true);
    try {
      if (deleting.kind === "service") {
        await api(`/services/${deleting.id}`, { method: "DELETE" });
        toast.success("Service deleted");
        await services.reload();
      } else if (deleting.kind === "product") {
        await api(`/services/products/${deleting.id}`, { method: "DELETE" });
        toast.success("Product deleted");
        if (detailId) await detail.reload();
      } else {
        await api(`/services/document-rules/${deleting.id}`, { method: "DELETE" });
        toast.success("Document rule deleted");
        await rules.reload();
      }
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setSavingService(false);
    }
  };

  const products = detail.data?.products ?? [];
  const pricingRows = pricing.data ?? [];
  const ruleRows = rules.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="Service catalogue, products, pricing and document rules."
        actions={
          <>
            <RefreshButton onClick={() => void services.reload()} pending={services.loading} />
            <Button onClick={() => openServiceDialog()}>
              <Plus className="size-4" aria-hidden />
              Add service
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="Categories" description="Filter the catalogue by category.">
          {categories.loading ? (
            <TableSkeleton rows={4} cols={1} />
          ) : categories.error ? (
            <ErrorBanner message={categories.error} onRetry={() => void categories.reload()} />
          ) : (categories.data?.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No categories configured.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {categories.data?.data.map((cat) => {
                const count = rows.filter((s) => s.category_id === cat.id).length;
                return (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => setCategoryId(String(cat.id))}
                      aria-pressed={categoryId === String(cat.id)}
                      className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm transition-colors hover:bg-brand-surface ${
                        categoryId === String(cat.id) ? "bg-brand-surface font-medium" : ""
                      }`}
                    >
                      <span>{cat.name ?? `Category ${cat.id}`}</span>
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={() => setCategoryId("ALL")}
                  aria-pressed={categoryId === "ALL"}
                  className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm transition-colors hover:bg-brand-surface ${
                    categoryId === "ALL" ? "bg-brand-surface font-medium" : ""
                  }`}
                >
                  <span>All services</span>
                  <span className="text-xs text-muted-foreground">{rows.length}</span>
                </button>
              </li>
            </ul>
          )}
        </SectionCard>

        <SectionCard
          className="lg:col-span-2"
          title="Catalogue"
          description="Select a service to manage products, pricing and document rules."
        >
          {services.error ? (
            <ErrorBanner message={services.error} onRetry={() => void services.reload()} />
          ) : services.loading && rows.length === 0 ? (
            <TableSkeleton cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState title="No services" description="Create your first service to get started." />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell>
                        <button
                          type="button"
                          className="text-left font-medium underline-offset-4 hover:underline"
                          onClick={() => setDetailId(service.id)}
                        >
                          {service.name ?? `Service ${service.id}`}
                        </button>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {service.category?.name ?? (service.category_id ? `#${service.category_id}` : "—")}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={service.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setDetailId(service.id)}>
                            Manage
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openServiceDialog(service)}
                            aria-label={`Edit ${service.name ?? "service"}`}
                          >
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleting({ kind: "service", id: service.id })}
                            aria-label={`Delete ${service.name ?? "service"}`}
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
          )}
        </SectionCard>
      </div>

      {detailId ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionCard
            title="Products"
            description={detail.data?.name ?? "Products offered under this service."}
            actions={
              <Button
                size="sm"
                onClick={() => {
                  setEditingProduct(null);
                  setProductForm({ name: "", price: "", description: "", status: "ACTIVE" });
                  setProductError(null);
                  setProductDialog(true);
                }}
              >
                <Plus className="size-4" aria-hidden />
                Add product
              </Button>
            }
          >
            {detail.loading ? (
              <TableSkeleton rows={3} cols={2} />
            ) : products.length === 0 ? (
              <p className="text-sm text-muted-foreground">No products configured.</p>
            ) : (
              <ul className="space-y-2">
                {products.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{formatINR(product.price ?? 0)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingProduct(product);
                          setProductForm({
                            name: product.name ?? "",
                            price: product.price != null ? String(product.price) : "",
                            description: product.description ?? "",
                            status: product.status ?? "ACTIVE",
                          });
                          setProductError(null);
                          setProductDialog(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleting({ kind: "product", id: product.id })}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Pricing"
            description="Service charge per centre type."
            actions={
              <Button
                size="sm"
                onClick={() => void savePricing(pricingDraft)}
                disabled={savingService || pricingDraft.length === 0}
              >
                Save pricing
              </Button>
            }
          >
            {pricing.loading ? (
              <TableSkeleton rows={3} cols={2} />
            ) : pricing.error ? (
              <ErrorBanner message={pricing.error} onRetry={() => void pricing.reload()} />
            ) : pricingRows.length === 0 ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">No pricing configured.</p>
                <Button
                  variant="outline"
                  onClick={() => setPricingDraft([{ centre_type: CENTRE_TYPES[0], amount: 0 }])}
                >
                  <Plus className="size-4" aria-hidden />
                  Add pricing row
                </Button>
              </div>
            ) : (
              <ul className="space-y-3">
                {pricingDraft.map((row, index) => (
                  <li key={String(row.id ?? index)} className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`pricing-type-${index}`}>Centre type</Label>
                      <Input
                        id={`pricing-type-${index}`}
                        value={row.centre_type ?? ""}
                        onChange={(e) => {
                          const next = [...pricingDraft];
                          next[index] = { ...row, centre_type: e.target.value };
                          setPricingDraft(next);
                        }}
                        className="h-11 text-base"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`pricing-amount-${index}`}>Amount (INR)</Label>
                      <Input
                        id={`pricing-amount-${index}`}
                        inputMode="numeric"
                        value={row.amount != null ? String(row.amount) : ""}
                        onChange={(e) => {
                          const next = [...pricingDraft];
                          next[index] = { ...row, amount: Number(e.target.value) };
                          setPricingDraft(next);
                        }}
                        className="h-11 text-base"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Document rules"
            description="Documents required for this service."
            actions={
              <Button
                size="sm"
                onClick={() => {
                  setRuleForm({ document_type: "", label: "", required: true });
                  setRuleError(null);
                  setRuleDialog(true);
                }}
              >
                <Plus className="size-4" aria-hidden />
                Add rule
              </Button>
            }
          >
            {rules.loading ? (
              <TableSkeleton rows={3} cols={2} />
            ) : rules.error ? (
              <ErrorBanner message={rules.error} onRetry={() => void rules.reload()} />
            ) : ruleRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No document rules yet.</p>
            ) : (
              <ul className="space-y-2">
                {ruleRows.map((rule, index) => (
                  <li
                    key={String(rule.id ?? index)}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {rule.label ?? rule.document_type ?? "Document"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {rule.required ? "Required" : "Optional"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={rule.required ? "REQUIRED" : "OPTIONAL"} />
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          rule.id != null && setDeleting({ kind: "rule", id: rule.id })
                        }
                        aria-label="Delete document rule"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      ) : null}

      <Dialog open={serviceDialog} onOpenChange={setServiceDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingService ? "Edit service" : "Add service"}</DialogTitle>
            <DialogDescription>Service catalogue details.</DialogDescription>
          </DialogHeader>
          {serviceError ? <InlineError message={serviceError} /> : null}
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveService();
            }}
          >
            <Field label="Service name" htmlFor="svc-name" required error={serviceFieldErrors.name}>
              <Input
                id="svc-name"
                value={serviceForm.name}
                onChange={(e) => setServiceForm((f) => ({ ...f, name: e.target.value }))}
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Category" htmlFor="svc-cat" error={serviceFieldErrors.category_id}>
              <Select
                value={serviceForm.category_id}
                onValueChange={(v) => setServiceForm((f) => ({ ...f, category_id: v }))}
              >
                <SelectTrigger id="svc-cat" className="h-11 w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {(categories.data?.data ?? []).map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name ?? `Category ${cat.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Description" htmlFor="svc-desc">
              <Textarea
                id="svc-desc"
                value={serviceForm.description}
                onChange={(e) => setServiceForm((f) => ({ ...f, description: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Status" htmlFor="svc-status">
              <Select
                value={serviceForm.status}
                onValueChange={(v) => setServiceForm((f) => ({ ...f, status: v }))}
              >
                <SelectTrigger id="svc-status" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setServiceDialog(false)} disabled={savingService}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingService}>
                {savingService ? "Saving…" : editingService ? "Save changes" : "Create service"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={productDialog} onOpenChange={setProductDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit product" : "Add product"}</DialogTitle>
            <DialogDescription>Product offered under the selected service.</DialogDescription>
          </DialogHeader>
          {productError ? <InlineError message={productError} /> : null}
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveProduct();
            }}
          >
            <Field label="Product name" htmlFor="prod-name" required>
              <Input
                id="prod-name"
                value={productForm.name}
                onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Price (INR)" htmlFor="prod-price">
              <Input
                id="prod-price"
                inputMode="numeric"
                value={productForm.price}
                onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Description" htmlFor="prod-desc">
              <Textarea
                id="prod-desc"
                value={productForm.description}
                onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Status" htmlFor="prod-status">
              <Select
                value={productForm.status}
                onValueChange={(v) => setProductForm((f) => ({ ...f, status: v }))}
              >
                <SelectTrigger id="prod-status" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProductDialog(false)} disabled={savingProduct}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingProduct}>
                {savingProduct ? "Saving…" : "Save product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={ruleDialog} onOpenChange={setRuleDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add document rule</DialogTitle>
            <DialogDescription>Specify a document applicants must upload.</DialogDescription>
          </DialogHeader>
          {ruleError ? <InlineError message={ruleError} /> : null}
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveRule();
            }}
          >
            <Field label="Document type" htmlFor="rule-type" required>
              <Input
                id="rule-type"
                value={ruleForm.document_type}
                onChange={(e) => setRuleForm((f) => ({ ...f, document_type: e.target.value }))}
                placeholder="e.g. PAN_CARD"
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Label" htmlFor="rule-label">
              <Input
                id="rule-label"
                value={ruleForm.label}
                onChange={(e) => setRuleForm((f) => ({ ...f, label: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <div className="flex items-center gap-3">
              <Switch
                id="rule-required"
                checked={ruleForm.required}
                onCheckedChange={(checked) => setRuleForm((f) => ({ ...f, required: checked }))}
              />
              <Label htmlFor="rule-required">Required</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRuleDialog(false)} disabled={savingRule}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingRule}>
                {savingRule ? "Saving…" : "Add rule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete record"
        description={
          deleting
            ? `You are about to permanently delete this ${
                deleting.kind === "service" ? "service" : deleting.kind === "product" ? "product" : "document rule"
              }. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        pending={savingService}
        onConfirm={() => void remove()}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tip</CardTitle>
        </CardHeader>
        <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
          <FileText className="mt-0.5 size-4" aria-hidden />
          <p>
            Services, products and document rules feed the application form. Publish a form in the Form
            Builder before partners start applying.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
