"use client";

import * as React from "react";
import {
  Ban,
  CheckCircle2,
  CircleSlash,
  Eye,
  Plus,
  RefreshCw,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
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
import type { Application, Partner } from "@/components/dashboard/types";

type PartnerDetailsResponse = {
  partner: Partner;
  documents?: Array<{
    id?: number | string;
    doc_type?: string | null;
    original_name?: string | null;
    status?: string | null;
  }>;
  wallet?: { main_balance?: number; commission_balance?: number };
  applications?: Application[];
  application_count?: number;
  commission?: { total?: number; credited?: number; eligible?: number; transactions_count?: number; wallet_balance?: number };
};

const STATUS_OPTIONS = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "INACTIVE"];
const CENTRE_TYPES = ["RETAIL_CENTRE", "KIOSK", "BRANCH", "AUTHORISED_CENTRE"];

type RegisterPayload = {
  partner_type: "retail_partner" | "distributor" | "master_distributor";
  master_distributor_id: string;
  business_name: string;
  owner_name: string;
  email: string;
  mobile: string;
  centre_type: string;
  state: string;
  district: string;
  address: string;
  pincode: string;
  pan_number: string;
};

const EMPTY_FORM: RegisterPayload = {
  partner_type: "retail_partner",
  master_distributor_id: "",
  business_name: "",
  owner_name: "",
  email: "",
  mobile: "",
  centre_type: CENTRE_TYPES[0],
  state: "",
  district: "",
  address: "",
  pincode: "",
  pan_number: "",
};

export default function AdminPartnersPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [state, setState] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [detailId, setDetailId] = React.useState<number | null>(null);
  const [confirm, setConfirm] = React.useState<{
    partner: Partner;
    action: "reject" | "suspend" | "reactivate";
  } | null>(null);
  const [registerOpen, setRegisterOpen] = React.useState(false);
  const [form, setForm] = React.useState<RegisterPayload>(EMPTY_FORM);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);

  const path = `/partners${qs({
    search: search.trim(),
    status: status === "ALL" ? "" : status,
    state: state.trim(),
    page,
  })}`;

  const partners = useResource<Paginated<Partner>>(path);
  const masterDistributors = useResource<Paginated<{ id: number; name: string; status?: string }>>("/network/master-distributors");

  const detail = useResource<PartnerDetailsResponse>(detailId ? `/partners/${detailId}` : null);
  const detailPartner = detail.data?.partner;

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [search, status, state]);

  const update = (key: keyof RegisterPayload, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submitRegister = async () => {
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (form.partner_type === "retail_partner") {
        const { partner_type, master_distributor_id, ...partnerPayload } = form;
        await api<Partner>("/partners", { method: "POST", body: partnerPayload });
      } else if (form.partner_type === "distributor") {
        await api("/network/distributors", {
          method: "POST",
          body: {
            name: form.business_name,
            mobile: form.mobile,
            email: form.email || undefined,
            state: form.state,
            district: form.district,
            master_distributor_id: form.master_distributor_id ? Number(form.master_distributor_id) : undefined,
          },
        });
      } else {
        await api("/network/master-distributors", {
          method: "POST",
          body: {
            name: form.business_name,
            mobile: form.mobile,
            email: form.email || undefined,
            state: form.state,
            district: form.district,
          },
        });
      }
      toast.success("Network partner registered successfully");
      setRegisterOpen(false);
      setForm(EMPTY_FORM);
      await partners.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not register partner";
      setFormError(message);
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
      setSubmitting(false);
    }
  };

  const runAction = async (partner: Partner, actionName: "approve" | "reject" | "suspend" | "reactivate") => {
    try {
      await api(`/partners/${partner.id}/${actionName}`, {
        method: "POST",
        body: { remarks: "" },
      });
      toast.success(`Partner ${actionName}d`);
      setConfirm(null);
      await partners.reload();
      if (detailId === partner.id) await detail.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  };

  const assignRm = async (partner: Partner, rmId: string) => {
    try {
      await api(`/partners/${partner.id}/assign`, {
        method: "POST",
        body: { relationship_manager_id: rmId ? Number(rmId) : null },
      });
      toast.success("Partner assigned");
      await partners.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not assign");
    }
  };

  const rows = partners.data?.data ?? [];
  const meta = partners.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partner Network"
        description="Register and manage Retail Partners, Distributors and Master Distributors."
        actions={
          <>
            <RefreshButton onClick={() => void partners.reload()} pending={partners.loading} />
            <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="size-4" aria-hidden />
                  Add partner
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Register partner</DialogTitle>
                  <DialogDescription>
                    Create a new service centre. It stays pending until approved.
                  </DialogDescription>
                </DialogHeader>
                <form
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitRegister();
                  }}
                >
                  {formError ? (
                    <div className="sm:col-span-2">
                      <InlineError message={formError} />
                    </div>
                  ) : null}
                  <Field label="Partner type" htmlFor="p-role" required>
                    <Select
                      value={form.partner_type}
                      onValueChange={(v) => update("partner_type", v as RegisterPayload["partner_type"])}
                    >
                      <SelectTrigger id="p-role" className="h-11 w-full">
                        <SelectValue placeholder="Select partner type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="retail_partner">Retail Partner</SelectItem>
                        <SelectItem value="distributor">Distributor</SelectItem>
                        <SelectItem value="master_distributor">Master Distributor</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label={form.partner_type === "retail_partner" ? "Business name" : "Name"} htmlFor="p-business" required error={fieldErrors.business_name}>
                    <Input
                      id="p-business"
                      value={form.business_name}
                      onChange={(e) => update("business_name", e.target.value)}
                      className="h-11 text-base"
                      required
                    />
                  </Field>
                  {form.partner_type === "retail_partner" ? <Field label="Owner name" htmlFor="p-owner" required error={fieldErrors.owner_name}>
                    <Input
                      id="p-owner"
                      value={form.owner_name}
                      onChange={(e) => update("owner_name", e.target.value)}
                      className="h-11 text-base"
                      required
                    />
                  </Field> : null}
                  <Field label="Email" htmlFor="p-email" required={form.partner_type !== "retail_partner"} error={fieldErrors.email}>
                    <Input
                      id="p-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => update("email", e.target.value)}
                      className="h-11 text-base"
                      required={form.partner_type !== "retail_partner"}
                    />
                  </Field>
                  <Field label="Mobile" htmlFor="p-mobile" required error={fieldErrors.mobile}>
                    <Input
                      id="p-mobile"
                      inputMode="tel"
                      value={form.mobile}
                      onChange={(e) => update("mobile", e.target.value)}
                      className="h-11 text-base"
                      required
                    />
                  </Field>
                  {form.partner_type === "retail_partner" ? <Field label="Centre type" htmlFor="p-type">
                    <Select
                      value={form.centre_type}
                      onValueChange={(v) => update("centre_type", v)}
                    >
                      <SelectTrigger id="p-type" className="h-11 w-full">
                        <SelectValue placeholder="Select centre type" />
                      </SelectTrigger>
                      <SelectContent>
                        {CENTRE_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field> : null}
                  {form.partner_type === "distributor" ? (
                    <Field label="Parent Master Distributor" htmlFor="p-master" required>
                      <Select value={form.master_distributor_id} onValueChange={(v) => update("master_distributor_id", v)}>
                        <SelectTrigger id="p-master" className="h-11 w-full">
                          <SelectValue placeholder="Select Master Distributor" />
                        </SelectTrigger>
                        <SelectContent>
                          {(masterDistributors.data?.data ?? []).map((item) => (
                            <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  ) : null}
                  <Field label="State" htmlFor="p-state" error={fieldErrors.state}>
                    <Input
                      id="p-state"
                      value={form.state}
                      onChange={(e) => update("state", e.target.value)}
                      className="h-11 text-base"
                    />
                  </Field>
                  <Field label="District" htmlFor="p-district" error={fieldErrors.district}>
                    <Input
                      id="p-district"
                      value={form.district}
                      onChange={(e) => update("district", e.target.value)}
                      className="h-11 text-base"
                    />
                  </Field>
                  {form.partner_type === "retail_partner" ? <Field label="PIN code" htmlFor="p-pincode" error={fieldErrors.pincode}>
                    <Input
                      id="p-pincode"
                      inputMode="numeric"
                      maxLength={6}
                      value={form.pincode}
                      onChange={(e) => update("pincode", e.target.value)}
                      className="h-11 text-base"
                    />
                  </Field> : null}
                  {form.partner_type === "retail_partner" ? <Field label="PAN" htmlFor="p-pan" error={fieldErrors.pan_number}>
                    <Input
                      id="p-pan"
                      value={form.pan_number}
                      onChange={(e) => update("pan_number", e.target.value.toUpperCase())}
                      className="h-11 text-base"
                    />
                  </Field> : null}
                  {form.partner_type === "retail_partner" ? <Field label="Address" htmlFor="p-address" className="sm:col-span-2">
                    <Textarea
                      id="p-address"
                      value={form.address}
                      onChange={(e) => update("address", e.target.value)}
                      className="min-h-20 text-base"
                    />
                  </Field> : null}
                  <DialogFooter className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRegisterOpen(false)}
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={submitting}>
                      {submitting ? "Registering…" : form.partner_type === "retail_partner" ? "Register Retail Partner" : form.partner_type === "distributor" ? "Register Distributor" : "Register Master Distributor"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="partner-search">Search</Label>
              <SearchInput
                id="partner-search"
                value={search}
                onChange={setSearch}
                placeholder="Search by name or code…"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="partner-status">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="partner-status" className="h-11 w-full">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="partner-state">State</Label>
              <Input
                id="partner-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Maharashtra"
                className="h-11 text-base"
              />
            </div>
          </div>

          {partners.error ? (
            <ErrorBanner message={partners.error} onRetry={() => void partners.reload()} />
          ) : null}

          {partners.loading && rows.length === 0 ? (
            <TableSkeleton cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No partners found"
              description="Try adjusting the filters, or register a new service centre."
            />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Partner</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((partner) => (
                    <TableRow key={partner.id}>
                      <TableCell className="font-medium">
                        <button
                          type="button"
                          className="text-left underline-offset-4 hover:underline"
                          onClick={() => setDetailId(partner.id)}
                        >
                          {partner.business_name ?? "Unnamed"}
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{partner.partner_code ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {[partner.state, partner.district].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {(partner.centre_type ?? "—").replace(/_/g, " ")}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={partner.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" aria-label={`Actions for ${partner.business_name ?? "partner"}`}>
                                Actions
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuLabel>Partner actions</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => setDetailId(partner.id)}>
                                <Eye className="size-4" aria-hidden />
                                View details
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => void runAction(partner, "approve")}>
                                <CheckCircle2 className="size-4" aria-hidden />
                                Approve
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => setConfirm({ partner, action: "reject" })}
                              >
                                <CircleSlash className="size-4" aria-hidden />
                                Reject
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => setConfirm({ partner, action: "suspend" })}
                              >
                                <Ban className="size-4" aria-hidden />
                                Suspend
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => void runAction(partner, "reactivate")}
                              >
                                <RefreshCw className="size-4" aria-hidden />
                                Reactivate
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => setDetailId(partner.id)}>
                                <UserCog className="size-4" aria-hidden />
                                Assign relationship manager
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}

          <Pager
            currentPage={meta?.current_page ?? 1}
            lastPage={meta?.last_page ?? 1}
            total={meta?.total ?? 0}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Sheet open={detailId !== null} onOpenChange={(open) => !open && setDetailId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Partner details</SheetTitle>
            <SheetDescription>
              {detailPartner?.business_name ?? "Loading partner…"}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-5 px-4 pb-6">
            {detail.loading ? (
              <TableSkeleton rows={3} cols={2} />
            ) : detail.error ? (
              <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
            ) : detail.data && detailPartner ? (
              <>
                <SectionCard title="Profile">
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-muted-foreground">Partner code</dt>
                      <dd className="font-mono">{detailPartner.partner_code ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Status</dt>
                      <dd>
                        <StatusBadge status={detailPartner.status} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Owner</dt>
                      <dd>{detailPartner.owner_name ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Contact</dt>
                      <dd>{detailPartner.mobile ?? detailPartner.email ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Location</dt>
                      <dd>
                        {[detailPartner.state, detailPartner.district].filter(Boolean).join(", ") || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Registered</dt>
                      <dd>{formatDate(detailPartner.created_at)}</dd>
                    </div>
                  </dl>
                </SectionCard>

                <SectionCard title="KYC documents">
                  {(detail.data.documents?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">No KYC documents uploaded.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.data.documents?.map((doc, index) => (
                        <li
                          key={String(doc.id ?? index)}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {doc.doc_type ?? "Document"}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {doc.original_name ?? "—"}
                            </p>
                          </div>
                          <StatusBadge status={doc.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>

                <SectionCard title="Wallet">
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-muted-foreground">Main wallet balance</dt>
                      <dd className="font-semibold">{formatINR(detail.data.wallet?.main_balance ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Commission wallet balance</dt>
                      <dd>{formatINR(detail.data.wallet?.commission_balance ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Commission credited</dt>
                      <dd>{formatINR(detail.data.commission?.credited ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Commission eligible</dt>
                      <dd>{formatINR(detail.data.commission?.eligible ?? 0)}</dd>
                    </div>
                  </dl>
                </SectionCard>

                <SectionCard title="Applications">
                  {(detail.data.applications?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">No applications yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.data.applications?.map((app) => (
                        <li
                          key={app.id}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {app.application_code ?? `#${app.id}`}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {app.customer?.name ?? app.customer_name ?? "Customer"} ·{" "}
                              {formatINR(app.loan_amount ?? 0)}
                            </p>
                          </div>
                          <StatusBadge status={app.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>

                <SectionCard title="Assign relationship manager">
                  <AssignRmForm partner={detailPartner} onAssign={assignRm} />
                </SectionCard>
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.action === "reject" ? "Reject partner" : "Suspend partner"}
        description={
          confirm
            ? `You are about to ${confirm.action} “${confirm.partner.business_name ?? "this partner"}”. This action can be reversed later by reactivating the partner.`
            : ""
        }
        confirmLabel={confirm?.action === "reject" ? "Reject partner" : "Suspend partner"}
        onConfirm={() => {
          if (confirm) void runAction(confirm.partner, confirm.action);
        }}
      />
    </div>
  );
}

function AssignRmForm({
  partner,
  onAssign,
}: {
  partner: Partner;
  onAssign: (partner: Partner, rmId: string) => Promise<void>;
}) {
  const rms = useResource<Paginated<{ id: number; name?: string }>>("/rms?per_page=50");
  const [value, setValue] = React.useState(
    partner.assigned_rm_id ? String(partner.assigned_rm_id) : "",
  );
  const [saving, setSaving] = React.useState(false);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <Label htmlFor="assign-rm">Relationship manager</Label>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger id="assign-rm" className="mt-2 h-11 w-full">
            <SelectValue placeholder="Select relationship manager" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Unassigned</SelectItem>
            {(rms.data?.data ?? []).map((rm) => (
              <SelectItem key={rm.id} value={String(rm.id)}>
                {rm.name ?? `RM #${rm.id}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        className="h-11"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onAssign(partner, value);
          setSaving(false);
        }}
      >
        {saving ? "Assigning…" : "Assign"}
      </Button>
    </div>
  );
}
