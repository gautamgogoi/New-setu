"use client";

import * as React from "react";
import { ClipboardList, PlusCircle } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { VISIT_RESULTS } from "@/lib/field-agent-constants";
import { formatDateTime } from "@/lib/format";
import { LocationCapture, useGeolocation } from "@/components/dashboard/field-agent-geo";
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
import type { FaRegistration, FaVisit } from "@/components/dashboard/field-agent-types";

const EMPTY = {
  centre_name: "",
  contact_person: "",
  mobile: "",
  visit_purpose: "",
  visit_result: "",
  discussion_notes: "",
  next_follow_up_date: "",
  centre_registration_id: "",
};

export default function VisitsPage() {
  const [page, setPage] = React.useState(1);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY);
  const [consent, setConsent] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const geo = useGeolocation();

  const visits = useCollection<FaVisit>(`/field-agent/visits?per_page=20&page=${page}`);
  const centres = useCollection<FaRegistration>("/field-agent/registrations?per_page=100");
  const rows = visits.data?.data ?? [];

  const save = async () => {
    if (!consent) {
      toast.error("Please accept the location consent first.");
      return;
    }

    if (!geo.point) {
      toast.error("Capture the GPS location before saving the visit.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      await api("/field-agent/visits", {
        method: "POST",
        body: {
          centre_name: form.centre_name,
          contact_person: form.contact_person || null,
          mobile: form.mobile || null,
          visit_purpose: form.visit_purpose,
          visit_result: form.visit_result,
          discussion_notes: form.discussion_notes || null,
          next_follow_up_date: form.next_follow_up_date || null,
          centre_registration_id: form.centre_registration_id
            ? Number(form.centre_registration_id)
            : null,
          latitude: Number(geo.point.lat),
          longitude: Number(geo.point.lng),
          consent_given: true,
        },
      });

      toast.success("Visit recorded");
      setOpen(false);
      setForm(EMPTY);
      setConsent(false);
      geo.clear();
      await visits.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not record the visit.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily visit report"
        description="Record each centre visit with the discussion, the outcome and a GPS check-in."
        actions={
          <>
            <RefreshButton onClick={() => void visits.reload()} pending={visits.loading} />
            <Button onClick={() => setOpen(true)}>
              <PlusCircle className="size-4" aria-hidden />
              Record visit
            </Button>
          </>
        }
      />

      <SectionCard title="Visit reports" description="Your recent centre visits, newest first.">
        {visits.error ? (
          <ErrorBanner message={visits.error} onRetry={() => void visits.reload()} />
        ) : visits.loading && rows.length === 0 ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No visits recorded"
            description="Record a visit after you meet the centre owner."
            action={
              <Button size="sm" onClick={() => setOpen(true)}>
                <ClipboardList className="size-4" aria-hidden />
                Record visit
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
                    <TableHead>Result</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Next follow-up</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((visit) => (
                    <TableRow key={visit.id}>
                      <TableCell>
                        <p className="font-medium">{visit.centre_name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {visit.contact_person ?? "—"}
                          {visit.mobile ? ` · ${visit.mobile}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {visit.visit_purpose ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={visit.visit_result} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(visit.check_in_at)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(visit.next_follow_up_date)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={visits.data?.meta.current_page ?? 1}
                lastPage={visits.data?.meta.last_page ?? 1}
                total={visits.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record a visit</DialogTitle>
            <DialogDescription>
              The location is captured once, at the moment of the visit, and only after your consent.
            </DialogDescription>
          </DialogHeader>
          {formError ? <ErrorBanner message={formError} /> : null}
          <div className="grid grid-cols-1 gap-4">
            <Field label="Centre visited" htmlFor="visit_centre_name" required>
              <Input
                id="visit_centre_name"
                list="centre-name-options"
                value={form.centre_name}
                onChange={(e) => setForm((f) => ({ ...f, centre_name: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <datalist id="centre-name-options">
              {(centres.data?.data ?? []).map((centre) => (
                <option key={centre.id} value={centre.centre_name} />
              ))}
            </datalist>
            <Field label="Linked application" htmlFor="visit_registration">
              <Select
                value={form.centre_registration_id}
                onValueChange={(v) => setForm((f) => ({ ...f, centre_registration_id: v }))}
              >
                <SelectTrigger id="visit_registration" className="h-11 w-full">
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
            <Field label="Contact person" htmlFor="visit_contact">
              <Input
                id="visit_contact"
                value={form.contact_person}
                onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Mobile" htmlFor="visit_mobile">
              <Input
                id="visit_mobile"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Visit purpose" htmlFor="visit_purpose" required>
              <Input
                id="visit_purpose"
                value={form.visit_purpose}
                onChange={(e) => setForm((f) => ({ ...f, visit_purpose: e.target.value }))}
                className="h-11 text-base"
                placeholder="KYC document collection"
              />
            </Field>
            <Field label="Visit result" htmlFor="visit_result" required>
              <Select
                value={form.visit_result}
                onValueChange={(v) => setForm((f) => ({ ...f, visit_result: v }))}
              >
                <SelectTrigger id="visit_result" className="h-11 w-full">
                  <SelectValue placeholder="Select the outcome" />
                </SelectTrigger>
                <SelectContent>
                  {VISIT_RESULTS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Discussion notes" htmlFor="visit_notes">
              <Textarea
                id="visit_notes"
                value={form.discussion_notes}
                onChange={(e) => setForm((f) => ({ ...f, discussion_notes: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <Field label="Next follow-up date" htmlFor="visit_follow_up">
              <Input
                id="visit_follow_up"
                type="date"
                value={form.next_follow_up_date}
                onChange={(e) => setForm((f) => ({ ...f, next_follow_up_date: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <LocationCapture
              consent={consent}
              onConsentChange={setConsent}
              point={geo.point}
              onCapture={geo.capture}
              locating={geo.locating}
              error={geo.error}
              label="Capture visit location"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving || !consent || !geo.point}>
              {saving ? "Saving…" : "Save visit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
