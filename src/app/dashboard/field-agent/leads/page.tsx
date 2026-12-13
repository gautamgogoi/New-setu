"use client";

import * as React from "react";
import { PlusCircle, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { LEAD_STATUSES } from "@/lib/field-agent-constants";
import { formatDate } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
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
} from "@/components/dashboard/shared";
import type { FaLead, FaRegistration } from "@/components/dashboard/field-agent-types";

const EMPTY = {
  customer_name: "",
  mobile: "",
  service_category: "",
  service_name: "",
  centre_registration_id: "",
  application_status: "new",
  follow_up_date: "",
  notes: "",
};

export default function LeadsPage() {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const query = new URLSearchParams({ per_page: "20", page: String(page) });
  if (search.trim()) query.set("search", search.trim());
  if (status) query.set("application_status", status);

  const leads = useCollection<FaLead>(`/field-agent/leads?${query.toString()}`);
  const centres = useCollection<FaRegistration>("/field-agent/registrations?per_page=100");
  const rows = leads.data?.data ?? [];

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      await api("/field-agent/leads", {
        method: "POST",
        body: {
          customer_name: form.customer_name,
          mobile: form.mobile,
          service_category: form.service_category || null,
          service_name: form.service_name || null,
          centre_registration_id: form.centre_registration_id
            ? Number(form.centre_registration_id)
            : null,
          application_status: form.application_status,
          follow_up_date: form.follow_up_date || null,
          notes: form.notes || null,
        },
      });

      toast.success("Lead added");
      setOpen(false);
      setForm(EMPTY);
      await leads.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the lead.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lead management"
        description="Capture customer leads from the centres you support."
        actions={
          <>
            <RefreshButton onClick={() => void leads.reload()} pending={leads.loading} />
            <Button onClick={() => setOpen(true)}>
              <PlusCircle className="size-4" aria-hidden />
              Add lead
            </Button>
          </>
        }
      />

      <SectionCard title="Leads" description="Search by customer name or mobile number.">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search leads…"
          />
          <div className="flex flex-wrap gap-2">
            {[{ value: "", label: "All" }, ...LEAD_STATUSES].map((option) => (
              <Button
                key={option.value || "all"}
                size="sm"
                variant={status === option.value ? "default" : "outline"}
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        {leads.error ? (
          <ErrorBanner message={leads.error} onRetry={() => void leads.reload()} />
        ) : leads.loading && rows.length === 0 ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No leads yet"
            description="Add the customer leads you collect from your centres."
            action={
              <Button size="sm" onClick={() => setOpen(true)}>
                <UsersRound className="size-4" aria-hidden />
                Add lead
              </Button>
            }
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Follow-up</TableHead>
                    <TableHead>Added</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <p className="font-medium">{lead.customer_name}</p>
                        <p className="text-xs text-muted-foreground">{lead.mobile}</p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {lead.service_name ?? lead.service_category ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={lead.application_status} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(lead.follow_up_date)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(lead.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={leads.data?.meta.current_page ?? 1}
                lastPage={leads.data?.meta.last_page ?? 1}
                total={leads.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add a lead</DialogTitle>
            <DialogDescription>
              The lead is linked to the centre that produced it, so the partner can act on it.
            </DialogDescription>
          </DialogHeader>
          {formError ? <ErrorBanner message={formError} /> : null}
          <div className="grid grid-cols-1 gap-4">
            <Field label="Customer name" htmlFor="lead_name" required>
              <Input
                id="lead_name"
                value={form.customer_name}
                onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Mobile" htmlFor="lead_mobile" required>
              <Input
                id="lead_mobile"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Service category" htmlFor="lead_service_category">
              <Input
                id="lead_service_category"
                value={form.service_category}
                onChange={(e) => setForm((f) => ({ ...f, service_category: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Service name" htmlFor="lead_service_name">
              <Input
                id="lead_service_name"
                value={form.service_name}
                onChange={(e) => setForm((f) => ({ ...f, service_name: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Centre" htmlFor="lead_centre">
              <Select
                value={form.centre_registration_id}
                onValueChange={(v) => setForm((f) => ({ ...f, centre_registration_id: v }))}
              >
                <SelectTrigger id="lead_centre" className="h-11 w-full">
                  <SelectValue placeholder="Select a centre" />
                </SelectTrigger>
                <SelectContent>
                  {(centres.data?.data ?? []).map((centre) => (
                    <SelectItem key={centre.id} value={String(centre.id)}>
                      {centre.centre_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status" htmlFor="lead_status">
              <Select
                value={form.application_status}
                onValueChange={(v) => setForm((f) => ({ ...f, application_status: v }))}
              >
                <SelectTrigger id="lead_status" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_STATUSES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Follow-up date" htmlFor="lead_follow_up">
              <Input
                id="lead_follow_up"
                type="date"
                value={form.follow_up_date}
                onChange={(e) => setForm((f) => ({ ...f, follow_up_date: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Notes" htmlFor="lead_notes">
              <Input
                id="lead_notes"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
