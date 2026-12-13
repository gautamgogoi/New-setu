"use client";

import * as React from "react";
import { CalendarClock, CheckCircle2, PlusCircle } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { FOLLOW_UP_PRIORITIES } from "@/lib/field-agent-constants";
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
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  ErrorBanner,
  Field,
  PageHeader,
  Pager,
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
} from "@/components/dashboard/shared";
import type { FaFollowup, FaRegistration } from "@/components/dashboard/field-agent-types";

const VIEWS = [
  { value: "", label: "All" },
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Completed" },
] as const;

const EMPTY = {
  centre_name: "",
  contact_person: "",
  mobile: "",
  purpose: "",
  follow_up_date: "",
  priority: "normal",
  notes: "",
  centre_registration_id: "",
};

export default function FollowUpsPage() {
  const [page, setPage] = React.useState(1);
  const [view, setView] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [completing, setCompleting] = React.useState<number | null>(null);

  const query = new URLSearchParams({ per_page: "20", page: String(page) });
  if (view) query.set("view", view);

  const followups = useCollection<FaFollowup>(`/field-agent/followups?${query.toString()}`);
  const centres = useCollection<FaRegistration>("/field-agent/registrations?per_page=100");
  const rows = followups.data?.data ?? [];

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      await api("/field-agent/followups", {
        method: "POST",
        body: {
          centre_name: form.centre_name,
          contact_person: form.contact_person || null,
          mobile: form.mobile || null,
          purpose: form.purpose,
          follow_up_date: form.follow_up_date,
          priority: form.priority,
          notes: form.notes || null,
          centre_registration_id: form.centre_registration_id
            ? Number(form.centre_registration_id)
            : null,
        },
      });

      toast.success("Follow-up scheduled");
      setOpen(false);
      setForm(EMPTY);
      await followups.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the follow-up.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const complete = async (id: number) => {
    setCompleting(id);
    try {
      await api(`/field-agent/followups/${id}/complete`, {
        method: "POST",
        body: { notes: "Completed from the field agent panel." },
      });

      toast.success("Follow-up marked as completed");
      await followups.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete the follow-up.");
    } finally {
      setCompleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-up reminders"
        description="Keep track of the pending work with each centre."
        actions={
          <>
            <RefreshButton onClick={() => void followups.reload()} pending={followups.loading} />
            <Button onClick={() => setOpen(true)}>
              <PlusCircle className="size-4" aria-hidden />
              New reminder
            </Button>
          </>
        }
      />

      <SectionCard title="Reminders" description="Sorted by the follow-up date.">
        <div className="mb-4 flex flex-wrap gap-2">
          {VIEWS.map((option) => (
            <Button
              key={option.value || "all"}
              size="sm"
              variant={view === option.value ? "default" : "outline"}
              onClick={() => {
                setView(option.value);
                setPage(1);
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>

        {followups.error ? (
          <ErrorBanner message={followups.error} onRetry={() => void followups.reload()} />
        ) : followups.loading && rows.length === 0 ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No reminders"
            description="Schedule a follow-up so nothing is missed."
            action={
              <Button size="sm" onClick={() => setOpen(true)}>
                <CalendarClock className="size-4" aria-hidden />
                New reminder
              </Button>
            }
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centre</TableHead>
                    <TableHead>Purpose</TableHead>
                    <TableHead>Follow-up date</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((followup) => (
                    <TableRow key={followup.id}>
                      <TableCell>
                        <p className="font-medium">{followup.centre_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {followup.contact_person ?? "—"}
                          {followup.mobile ? ` · ${followup.mobile}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {followup.purpose}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(followup.follow_up_date)}</TableCell>
                      <TableCell>
                        <StatusBadge status={followup.priority} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={followup.status} />
                      </TableCell>
                      <TableCell>
                        {followup.status === "pending" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={completing === followup.id}
                            onClick={() => void complete(followup.id)}
                          >
                            <CheckCircle2 className="size-4" aria-hidden />
                            {completing === followup.id ? "Working…" : "Complete"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {formatDate(followup.completed_at)}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={followups.data?.meta.current_page ?? 1}
                lastPage={followups.data?.meta.last_page ?? 1}
                total={followups.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New follow-up reminder</DialogTitle>
            <DialogDescription>
              Reminders appear on your dashboard when they fall due.
            </DialogDescription>
          </DialogHeader>
          {formError ? <ErrorBanner message={formError} /> : null}
          <div className="grid grid-cols-1 gap-4">
            <Field label="Centre" htmlFor="followup_centre" required>
              <Input
                id="followup_centre"
                value={form.centre_name}
                onChange={(e) => setForm((f) => ({ ...f, centre_name: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Linked application" htmlFor="followup_registration">
              <Select
                value={form.centre_registration_id}
                onValueChange={(v) => setForm((f) => ({ ...f, centre_registration_id: v }))}
              >
                <SelectTrigger id="followup_registration" className="h-11 w-full">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  {(centres.data?.data ?? []).map((centre) => (
                    <SelectItem key={centre.id} value={String(centre.id)}>
                      {centre.centre_name} ({centre.registration_id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Contact person" htmlFor="followup_contact">
              <Input
                id="followup_contact"
                value={form.contact_person}
                onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Mobile" htmlFor="followup_mobile">
              <Input
                id="followup_mobile"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Purpose" htmlFor="followup_purpose" required>
              <Input
                id="followup_purpose"
                value={form.purpose}
                onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
                className="h-11 text-base"
                placeholder="Collect the shop photograph"
              />
            </Field>
            <Field label="Follow-up date" htmlFor="followup_date" required>
              <Input
                id="followup_date"
                type="date"
                value={form.follow_up_date}
                onChange={(e) => setForm((f) => ({ ...f, follow_up_date: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Priority" htmlFor="followup_priority">
              <Select
                value={form.priority}
                onValueChange={(v) => setForm((f) => ({ ...f, priority: v }))}
              >
                <SelectTrigger id="followup_priority" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOW_UP_PRIORITIES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Notes" htmlFor="followup_notes">
              <Textarea
                id="followup_notes"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save reminder"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
