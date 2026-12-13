"use client";

import * as React from "react";
import { Pencil, Plus, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { fetchCustomer } from "@/components/dashboard/partner-api";
import type { PartnerCustomer } from "@/components/dashboard/partner-types";
import { formatDate } from "@/lib/format";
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
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  Pager,
  RefreshButton,
  SearchInput,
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

const ALL = "all";

const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

type FormState = {
  name: string;
  mobile: string;
  alternate_mobile: string;
  email: string;
  state: string;
  district: string;
  pincode: string;
  address: string;
  pan_number: string;
  aadhaar_last4: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  mobile: "",
  alternate_mobile: "",
  email: "",
  state: "",
  district: "",
  pincode: "",
  address: "",
  pan_number: "",
  aadhaar_last4: "",
};

export default function PartnerCustomersPage() {
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [status, setStatus] = React.useState(ALL);
  const [page, setPage] = React.useState(1);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PartnerCustomer | null>(null);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const [detail, setDetail] = React.useState<PartnerCustomer | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const customers = useResource<Paginated<PartnerCustomer>>(
    `/customers${qs({
      search: debounced || undefined,
      status: status !== ALL ? status : undefined,
      page,
      per_page: 20,
    })}`,
  );

  const rows = customers.data?.data ?? [];
  const meta = customers.data?.meta;

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (customer: PartnerCustomer) => {
    setEditing(customer);
    setForm({
      name: customer.name ?? "",
      mobile: customer.mobile ?? "",
      alternate_mobile: customer.alternate_mobile ?? "",
      email: customer.email ?? "",
      state: customer.state ?? "",
      district: customer.district ?? "",
      pincode: (customer.pincode as string | null) ?? "",
      address: (customer.address as string | null) ?? "",
      pan_number: customer.pan_number ?? "",
      aadhaar_last4: customer.aadhaar_last4 ?? "",
    });
    setFieldErrors({});
    setFormError(null);
    setDialogOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const body: Record<string, unknown> = {
      name: form.name.trim(),
      mobile: form.mobile.trim(),
      alternate_mobile: form.alternate_mobile.trim() || null,
      email: form.email.trim() || null,
      state: form.state.trim() || null,
      district: form.district.trim() || null,
      pincode: form.pincode.trim() || null,
      address: form.address.trim() || null,
      pan_number: form.pan_number.trim() || null,
      aadhaar_last4: form.aadhaar_last4.trim() || null,
    };

    try {
      if (editing) {
        await api(`/customers/${editing.id}`, { method: "PATCH", body });
        toast.success("Customer updated");
      } else {
        await api("/customers", { method: "POST", body });
        toast.success("Customer added");
      }
      setDialogOpen(false);
      await customers.reload();
    } catch (err) {
      const apiError = err as { message?: string; fieldErrors?: Record<string, string[]> };
      setFormError(apiError.message ?? "Could not save the customer.");
      setFieldErrors(apiError.fieldErrors ?? {});
      toast.error(apiError.message ?? "Could not save the customer.");
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (customer: PartnerCustomer) => {
    setDetailOpen(true);
    setDetail(null);
    try {
      const result = await fetchCustomer(customer.id);
      setDetail(result as PartnerCustomer);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load the customer");
      setDetailOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Management"
        description="Every customer registered through your centre."
        actions={
          <>
            <RefreshButton onClick={() => void customers.reload()} pending={customers.loading} />
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden />
              Add customer
            </Button>
          </>
        }
      />

      {customers.error ? (
        <ErrorBanner message={customers.error} onRetry={() => void customers.reload()} />
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="cust-search" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Search
            </Label>
            <SearchInput
              id="cust-search"
              value={search}
              onChange={setSearch}
              placeholder="Name, mobile, email or customer code…"
            />
          </div>
          <div className="sm:w-52">
            <Label htmlFor="cust-status" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Status
            </Label>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger id="cust-status" className="h-11 w-full text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="min-h-11">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <SectionCard title="Customers" description="Only customers attached to your centre are listed.">
        {customers.loading && !customers.data ? (
          <TableSkeleton rows={6} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No customers yet"
            description="Add the customers you serve so their applications and KYC stay in one place."
            action={
              <Button onClick={openCreate}>
                <Plus className="size-4" aria-hidden />
                Add customer
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Mobile</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell>
                        <p className="font-medium">{customer.name ?? "Unnamed"}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {customer.customer_code ?? `#${customer.id}`}
                        </p>
                      </TableCell>
                      <TableCell>{customer.mobile ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {[customer.district, customer.state].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={(customer.status ?? "active").toUpperCase()} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(customer.created_at)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => void openDetail(customer)}>
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(customer)}
                            aria-label={`Edit ${customer.name ?? "customer"}`}
                          >
                            <Pencil className="size-4" aria-hidden />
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit customer" : "Add customer"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the details you hold for this customer."
                : "Register a customer served by your centre."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="cust-name" required error={fieldErrors.name?.[0]}>
              <Input
                id="cust-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="Mobile" htmlFor="cust-mobile" required error={fieldErrors.mobile?.[0]}>
              <Input
                id="cust-mobile"
                type="tel"
                inputMode="numeric"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field
              label="Alternate mobile"
              htmlFor="cust-alt-mobile"
              error={fieldErrors.alternate_mobile?.[0]}
            >
              <Input
                id="cust-alt-mobile"
                type="tel"
                inputMode="numeric"
                value={form.alternate_mobile}
                onChange={(e) => setForm({ ...form, alternate_mobile: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="Email" htmlFor="cust-email" error={fieldErrors.email?.[0]}>
              <Input
                id="cust-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="State" htmlFor="cust-state" error={fieldErrors.state?.[0]}>
              <Input
                id="cust-state"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="District" htmlFor="cust-district" error={fieldErrors.district?.[0]}>
              <Input
                id="cust-district"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="PIN code" htmlFor="cust-pincode" error={fieldErrors.pincode?.[0]}>
              <Input
                id="cust-pincode"
                inputMode="numeric"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <Field label="PAN" htmlFor="cust-pan" error={fieldErrors.pan_number?.[0]}>
              <Input
                id="cust-pan"
                value={form.pan_number}
                onChange={(e) => setForm({ ...form, pan_number: e.target.value })}
                className="h-11 text-base uppercase"
              />
            </Field>

            <Field label="Aadhaar last 4" htmlFor="cust-aadhaar" error={fieldErrors.aadhaar_last4?.[0]}>
              <Input
                id="cust-aadhaar"
                inputMode="numeric"
                maxLength={4}
                value={form.aadhaar_last4}
                onChange={(e) => setForm({ ...form, aadhaar_last4: e.target.value })}
                className="h-11 text-base"
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Address" htmlFor="cust-address" error={fieldErrors.address?.[0]}>
                <Textarea
                  id="cust-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="min-h-20 text-base"
                />
              </Field>
            </div>
          </div>

          {formError ? <InlineError message={formError} /> : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving || !form.name.trim() || !form.mobile.trim()}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{detail?.name ?? "Customer"}</DialogTitle>
            <DialogDescription>
              {detail?.customer_code ?? `Customer #${detail?.id ?? ""}`}
            </DialogDescription>
          </DialogHeader>

          {detail ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Mobile</dt>
                <dd className="font-medium">{detail.mobile ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Alternate mobile</dt>
                <dd className="font-medium">{detail.alternate_mobile ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium break-all">{detail.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">PAN</dt>
                <dd className="font-medium">{detail.pan_number ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Aadhaar (last 4)</dt>
                <dd className="font-medium">{detail.aadhaar_last4 ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="font-medium">
                  <StatusBadge status={(detail.status ?? "active").toUpperCase()} />
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">Location</dt>
                <dd className="font-medium">
                  {[detail.district, detail.state].filter(Boolean).join(", ") || "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="font-medium">{(detail.address as string | null) ?? "—"}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Loading customer details…</p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setDetailOpen(false);
                if (detail) openEdit(detail);
              }}
              disabled={!detail}
            >
              <Pencil className="size-4" aria-hidden />
              Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <UsersRound className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Customers you add here are linked to your centre. Applications you raise for them
            stay visible to you only, and their PAN and Aadhaar values are always masked.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
