"use client";

import * as React from "react";
import { CheckCircle2, Download, MessageSquare, XCircle } from "lucide-react";
import { toast } from "sonner";

import { api, apiDownload } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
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
  ErrorBanner,
  Field,
  InlineError,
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
import type { Application } from "@/components/dashboard/types";

export const APPLICATION_STATUSES = [
  "NEW",
  "UNDER_REVIEW",
  "DOCUMENT_REQUIRED",
  "DOCUMENT_VERIFICATION",
  "IN_PROCESS",
  "APPROVED",
  "DISBURSED",
  "COMPLETED",
  "REJECTED",
  "ON_HOLD",
];

export function ApplicationDetail({
  applicationId,
  onChanged,
  showDisbursement = true,
}: {
  applicationId: number | null;
  onChanged?: () => void | Promise<void>;
  showDisbursement?: boolean;
}) {
  const detail = useResource<{ application: Application }>(
    applicationId ? `/applications/${applicationId}` : null,
  );
  const rms = useResource<{ data: { id: number; name?: string }[] }>(
    applicationId ? "/rms?per_page=50" : null,
  );
  const transferHistory = useResource<{ data: { id:number; reason:string; created_at:string; from_rm?:string|null; to_rm:string; transferred_by?:string|null }[] }>(
    applicationId ? `/applications/${applicationId}/rm-transfer-history` : null,
  );

  const [busy, setBusy] = React.useState(false);
  const [statusOpen, setStatusOpen] = React.useState(false);
  const [nextStatus, setNextStatus] = React.useState("UNDER_REVIEW");
  const [statusRemark, setStatusRemark] = React.useState("");
  const [remarkText, setRemarkText] = React.useState("");
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [assignTo, setAssignTo] = React.useState("");
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [transferTo, setTransferTo] = React.useState("");
  const [transferReason, setTransferReason] = React.useState("");
  const [docAction, setDocAction] = React.useState<{ id: number | string; result: "verified" | "rejected" } | null>(
    null,
  );
  const [docRemarks, setDocRemarks] = React.useState("");
  const [disburseOpen, setDisburseOpen] = React.useState(false);
  const [commOpen, setCommOpen] = React.useState(false);
  const [commChannel, setCommChannel] = React.useState<"email" | "whatsapp">("email");
  const [commRecipient, setCommRecipient] = React.useState<"partner" | "customer">("customer");
  const [commSubject, setCommSubject] = React.useState("");
  const [commBody, setCommBody] = React.useState("");
  const [commError, setCommError] = React.useState<string | null>(null);
  const openCommDialog = () => {
    setCommRecipient(
      (app?.communication_target as "partner" | "customer" | undefined) ?? "customer",
    );
    setCommSubject(`Service request ${app?.application_code ?? ""}`.trim());
    setCommBody("");
    setCommError(null);
    setCommOpen(true);
  };
  const [disburse, setDisburse] = React.useState({
    actual_disbursed_amount: "",
    disbursement_date: "",
    bank_lender: "",
    transaction_reference: "",
    remarks: "",
  });
  const [error, setError] = React.useState<string | null>(null);

  const app = detail.data?.application ?? null;

  const refresh = async () => {
    await detail.reload();
    await onChanged?.();
  };

  const updateStatus = async () => {
    if (!applicationId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/status`, {
        method: "POST",
        body: { status: nextStatus, remarks: statusRemark || undefined },
      });
      toast.success("Application status updated");
      setStatusOpen(false);
      setStatusRemark("");
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update status";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const addRemark = async () => {
    if (!applicationId || !remarkText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/remarks`, {
        method: "POST",
        body: { remarks: remarkText.trim() },
      });
      toast.success("Remark added");
      setRemarkText("");
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not add remark";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const assign = async () => {
    if (!applicationId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/assign`, {
        method: "POST",
        body: { relationship_manager_id: assignTo ? Number(assignTo) : null },
      });
      toast.success("Application assigned");
      setAssignOpen(false);
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not assign";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };


  const transferLead = async () => {
    if (!applicationId || !transferTo || transferReason.trim().length < 5) {
      toast.error("Select a receiving RM and provide a transfer reason (at least 5 characters).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/transfer-rm`, {
        method: "POST",
        body: { relationship_manager_id: Number(transferTo), reason: transferReason.trim() },
      });
      toast.success("Lead transferred and both RMs notified");
      setTransferOpen(false);
      setTransferTo("");
      setTransferReason("");
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not transfer lead";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const verifyDocument = async () => {
    if (!applicationId || !docAction) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/documents/${docAction.id}/verify`, {
        method: "POST",
        body: { result: docAction.result, remarks: docRemarks || undefined },
      });
      toast.success(docAction.result === "verified" ? "Document verified" : "Document rejected");
      setDocAction(null);
      setDocRemarks("");
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not verify document";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const recordDisbursement = async () => {
    if (!applicationId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${applicationId}/disbursement`, {
        method: "POST",
        body: {
          actual_disbursed_amount: Number(disburse.actual_disbursed_amount || 0),
          disbursement_date: disburse.disbursement_date,
          bank_lender: disburse.bank_lender,
          transaction_reference: disburse.transaction_reference,
          remarks: disburse.remarks || undefined,
        },
      });
      toast.success("Disbursement recorded");
      setDisburseOpen(false);
      setDisburse({
        actual_disbursed_amount: "",
        disbursement_date: "",
        bank_lender: "",
        transaction_reference: "",
        remarks: "",
      });
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not record disbursement";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const sendCommunication = async () => {
    if (!applicationId) return;
    setBusy(true);
    setCommError(null);
    try {
      const result = await api<{ message?: string }>(`/applications/${applicationId}/communications`, {
        method: "POST",
        body: {
          channel: commChannel,
          recipient_type: commRecipient,
          subject: commSubject || undefined,
          body: commBody || undefined,
        },
      });
      toast.success(result?.message ?? "Communication recorded");
      setCommOpen(false);
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send the message";
      setCommError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const verifyDisbursement = async (disbursementId: number | string) => {
    if (!applicationId) return;
    setBusy(true);
    try {
      await api(`/applications/${applicationId}/disbursement/${disbursementId}/verify`, {
        method: "POST",
        body: {},
      });
      toast.success("Disbursement verified");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify disbursement");
    } finally {
      setBusy(false);
    }
  };

  const downloadDocument = async (docId: number | string, name?: string) => {
    if (!applicationId) return;
    try {
      await apiDownload(
        `/applications/${applicationId}/documents/${docId}`,
        `${name ?? "document"}.pdf`,
      );
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download document");
    }
  };

  if (!applicationId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Select an application to review its details.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      {detail.loading ? (
        <Card>
          <CardContent className="pt-6">
            <TableSkeleton rows={5} cols={2} />
          </CardContent>
        </Card>
      ) : detail.error ? (
        <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
      ) : app ? (
        <>
          <SectionCard
            title={app.application_code ?? `Application #${app.id}`}
            description={`${app.partner?.business_name ?? "Partner"} · ${app.service?.name ?? "Service"}`}
            actions={
              <>
                <StatusBadge status={app.status} />
                <Button size="sm" variant="outline" onClick={() => setStatusOpen(true)}>
                  Update status
                </Button>
                <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)}>
                  Assign RM
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setTransferTo(""); setTransferReason(""); setTransferOpen(true); }}>
                  Transfer RM
                </Button>
                {showDisbursement ? (
                  <Button size="sm" onClick={() => setDisburseOpen(true)}>
                    Record disbursement
                  </Button>
                ) : null}
              </>
            }
          >
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Customer</dt>
                <dd className="font-medium">{app.customer?.name ?? app.customer_name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Mobile</dt>
                <dd>{app.customer?.mobile ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Product</dt>
                <dd>{app.product?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Loan amount</dt>
                <dd>{formatINR(app.loan_amount ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Service charge</dt>
                <dd>{formatINR(app.service_charge ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Assigned RM</dt>
                <dd>{app.assigned_rm?.name ?? (app.assigned_rm_id ? `#${app.assigned_rm_id}` : "Unassigned")}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatDateTime(app.created_at)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Updated</dt>
                <dd>{formatDateTime(app.updated_at)}</dd>
              </div>
            </dl>
          </SectionCard>


          <SectionCard title="RM Transfer History" description="Auditable ownership changes for this application.">
            {(transferHistory.data?.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No RM transfers recorded.</p>
            ) : (
              <div className="space-y-3">
                {(transferHistory.data?.data ?? []).map((entry) => (
                  <div key={entry.id} className="rounded-lg border p-3 text-sm">
                    <p className="font-medium">{entry.from_rm ?? "Unassigned"} → {entry.to_rm}</p>
                    <p className="mt-1 text-muted-foreground">{entry.reason}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{entry.transferred_by ? "Transferred by " + entry.transferred_by + " · " : ""}{formatDateTime(entry.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Responses" description="Values captured by the application form.">
            {(app.responses?.length ?? 0) > 0 ? (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {app.responses?.map((response, index) => (
                  <div key={String(response.id ?? index)} className="rounded-lg border p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      {response.label ?? response.field_name ?? "Field"}
                    </dt>
                    <dd className="mt-1 break-words font-medium">
                      {response.value === null || response.value === undefined || response.value === ""
                        ? "—"
                        : String(response.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">No responses recorded.</p>
            )}
          </SectionCard>

          <SectionCard
            title="Communication"
            description="Who this request is communicated to, and every message that was sent."
          >
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Communication target</dt>
                <dd className="font-medium">
                  {app.communication_target
                    ? app.communication_target === "partner"
                      ? "Partner"
                      : "Customer"
                    : "Not recorded"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Confirmed at</dt>
                <dd>
                  {app.communication_confirmed_at
                    ? formatDateTime(app.communication_confirmed_at)
                    : "Not confirmed"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Notes</dt>
                <dd className="break-words">{app.communication_notes ?? "—"}</dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={openCommDialog}>
                <MessageSquare className="size-4" aria-hidden />
                Send details
              </Button>
            </div>

            {(app.communications?.length ?? 0) > 0 ? (
              <ul className="mt-4 space-y-2">
                {app.communications?.map((communication, index) => (
                  <li
                    key={String(communication.id ?? index)}
                    className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {communication.channel === "whatsapp" ? "WhatsApp" : "Email"} →{" "}
                        {communication.recipient_type === "partner" ? "Partner" : "Customer"}
                        {communication.destination ? ` · ${communication.destination}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {communication.sent_by ? `${communication.sent_by} · ` : ""}
                        {communication.sent_at
                          ? formatDateTime(communication.sent_at)
                          : communication.created_at
                            ? formatDateTime(communication.created_at)
                            : "—"}
                        {communication.provider ? ` · ${communication.provider}` : ""}
                      </p>
                      {communication.error ? (
                        <p className="text-xs text-destructive">{communication.error}</p>
                      ) : null}
                    </div>
                    <StatusBadge status={communication.status ?? "unknown"} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No messages have been sent for this application yet.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Documents" description="Verify or reject each uploaded document.">
            {(app.documents?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No documents uploaded.</p>
            ) : (
              <ul className="space-y-2">
                {app.documents?.map((doc) => (
                  <li
                    key={String(doc.id)}
                    className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {doc.document_type ?? "Document"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {doc.file_name ?? "—"}
                        {doc.remarks ? ` · ${doc.remarks}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={doc.status} />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void downloadDocument(doc.id, doc.file_name)}
                        aria-label="Download document"
                      >
                        <Download className="size-4" aria-hidden />
                        Download
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setDocAction({ id: doc.id, result: "verified" });
                          setDocRemarks("");
                        }}
                        aria-label="Verify document"
                      >
                        <CheckCircle2 className="size-4" aria-hidden />
                        Verify
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setDocAction({ id: doc.id, result: "rejected" });
                          setDocRemarks("");
                        }}
                        aria-label="Reject document"
                      >
                        <XCircle className="size-4" aria-hidden />
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Remarks" description="Internal notes and customer follow-ups.">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="remark-input">Add a remark</Label>
                <Textarea
                  id="remark-input"
                  value={remarkText}
                  onChange={(e) => setRemarkText(e.target.value)}
                  placeholder="Note the progress of this application…"
                  className="min-h-20 text-base"
                />
                <div>
                  <Button onClick={() => void addRemark()} disabled={busy || !remarkText.trim()}>
                    {busy ? "Saving…" : "Add remark"}
                  </Button>
                </div>
              </div>
              {(app.remarks?.length ?? 0) > 0 ? (
                <ul className="space-y-2">
                  {app.remarks?.map((remark, index) => (
                    <li key={String(remark.id ?? index)} className="rounded-lg border p-3 text-sm">
                      <p className="font-medium">
                        {remark.remarks ?? remark.remark ?? remark.note ?? "Remark"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(remark.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No remarks yet.</p>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Status timeline" description="Every status change in order.">
            {(app.status_history?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No status history available.</p>
            ) : (
              <ol className="space-y-3">
                {app.status_history?.map((entry, index) => (
                  <li key={String(entry.id ?? index)} className="flex gap-3">
                    <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-brand-surface text-xs font-semibold">
                      {index + 1}
                    </span>
                    <div>
                      <p className="flex items-center gap-2 text-sm font-medium">
                        {entry.status?.replace(/_/g, " ") ?? "Update"}
                        <StatusBadge status={entry.status} />
                      </p>
                      {entry.remarks ? (
                        <p className="text-sm text-muted-foreground">{entry.remarks}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">{formatDateTime(entry.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>

          {(app.disbursements?.length ?? 0) > 0 ? (
            <SectionCard title="Disbursements" description="Loan disbursement records.">
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Amount</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Lender</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {app.disbursements?.map((d) => (
                      <TableRow key={String(d.id)}>
                        <TableCell>{formatINR(d.actual_disbursed_amount ?? 0)}</TableCell>
                        <TableCell>{formatDateTime(d.disbursement_date)}</TableCell>
                        <TableCell>{d.bank_lender ?? "—"}</TableCell>
                        <TableCell className="font-mono text-xs">{d.transaction_reference ?? "—"}</TableCell>
                        <TableCell>
                          <StatusBadge status={d.verification_status ?? "PENDING"} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void verifyDisbursement(d.id)}
                              disabled={busy}
                            >
                              Verify
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            </SectionCard>
          ) : null}
        </>
      ) : null}

      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update status</DialogTitle>
            <DialogDescription>Move this application to the next stage.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label="New status" htmlFor="next-status" required>
              <Select value={nextStatus} onValueChange={setNextStatus}>
                <SelectTrigger id="next-status" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICATION_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Remarks" htmlFor="status-remark">
              <Textarea
                id="status-remark"
                value={statusRemark}
                onChange={(e) => setStatusRemark(e.target.value)}
                className="min-h-20 text-base"
              />
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStatusOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={() => void updateStatus()} disabled={busy}>
                {busy ? "Updating…" : "Update status"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign relationship manager</DialogTitle>
            <DialogDescription>Choose the RM who will own this application.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label="Relationship manager" htmlFor="assign-rm-select">
              <Select value={assignTo} onValueChange={setAssignTo}>
                <SelectTrigger id="assign-rm-select" className="h-11 w-full">
                  <SelectValue placeholder="Select RM" />
                </SelectTrigger>
                <SelectContent>
                  {(rms.data?.data ?? []).map((rm) => (
                    <SelectItem key={rm.id} value={String(rm.id)}>
                      {rm.name ?? `RM #${rm.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={() => void assign()} disabled={busy}>
                {busy ? "Assigning…" : "Assign"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>


      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer lead to another RM</DialogTitle>
            <DialogDescription>The new RM will become the lead owner. Both RMs will receive an in-app notification, and the transfer will be recorded in the audit history.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label="Receiving relationship manager" htmlFor="transfer-rm-select" required>
              <Select value={transferTo} onValueChange={setTransferTo}>
                <SelectTrigger id="transfer-rm-select" className="h-11 w-full">
                  <SelectValue placeholder="Select new RM" />
                </SelectTrigger>
                <SelectContent>
                  {(rms.data?.data ?? []).map((rm) => (
                    <SelectItem key={rm.id} value={String(rm.id)}>
                      {rm.name ?? `RM #${rm.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Transfer reason" htmlFor="transfer-reason" required>
              <Textarea id="transfer-reason" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Explain why this lead is being transferred…" className="min-h-24 text-base" />
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTransferOpen(false)} disabled={busy}>Cancel</Button>
              <Button onClick={() => void transferLead()} disabled={busy || !transferTo || transferReason.trim().length < 5}>{busy ? "Transferring…" : "Confirm transfer"}</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={docAction !== null} onOpenChange={(o) => !o && setDocAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {docAction?.result === "verified" ? "Verify document" : "Reject document"}
            </DialogTitle>
            <DialogDescription>
              {docAction?.result === "verified"
                ? "Confirm the document is valid."
                : "Rejecting requires a reason for the applicant."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label="Remarks" htmlFor="doc-remarks" required={docAction?.result === "rejected"}>
              <Textarea
                id="doc-remarks"
                value={docRemarks}
                onChange={(e) => setDocRemarks(e.target.value)}
                className="min-h-20 text-base"
              />
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDocAction(null)} disabled={busy}>
                Cancel
              </Button>
              <Button
                variant={docAction?.result === "rejected" ? "destructive" : "default"}
                onClick={() => void verifyDocument()}
                disabled={busy}
              >
                {busy ? "Working…" : docAction?.result === "verified" ? "Verify" : "Reject"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={commOpen} onOpenChange={setCommOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Send application details</DialogTitle>
            <DialogDescription>
              Send this request to the partner or the customer by email or WhatsApp. Every attempt is
              recorded against the application.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            {commError ? <InlineError message={commError} /> : null}
            <Field label="Channel" htmlFor="comm-channel" required>
              <Select
                value={commChannel}
                onValueChange={(v) => setCommChannel(v as "email" | "whatsapp")}
              >
                <SelectTrigger id="comm-channel" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Recipient" htmlFor="comm-recipient" required>
              <Select
                value={commRecipient}
                onValueChange={(v) => setCommRecipient(v as "partner" | "customer")}
              >
                <SelectTrigger id="comm-recipient" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">Customer</SelectItem>
                  <SelectItem value="partner">Partner</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Subject" htmlFor="comm-subject">
              <Input
                id="comm-subject"
                value={commSubject}
                onChange={(e) => setCommSubject(e.target.value)}
                className="h-11 text-base"
              />
            </Field>
            <Field
              label="Message"
              htmlFor="comm-body"
              hint="Leave empty to send the standard request summary."
            >
              <Textarea
                id="comm-body"
                value={commBody}
                onChange={(e) => setCommBody(e.target.value)}
                className="min-h-32 text-base"
              />
            </Field>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCommOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={() => void sendCommunication()} disabled={busy}>
                {busy ? "Sending…" : "Send"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={disburseOpen} onOpenChange={setDisburseOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record loan disbursement</DialogTitle>
            <DialogDescription>Capture the amount actually disbursed to the customer.</DialogDescription>
          </DialogHeader>
          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void recordDisbursement();
            }}
          >
            <Field label="Amount disbursed (INR)" htmlFor="dis-amount" required>
              <Input
                id="dis-amount"
                inputMode="numeric"
                value={disburse.actual_disbursed_amount}
                onChange={(e) =>
                  setDisburse((d) => ({ ...d, actual_disbursed_amount: e.target.value }))
                }
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Disbursement date" htmlFor="dis-date" required>
              <Input
                id="dis-date"
                type="date"
                value={disburse.disbursement_date}
                onChange={(e) => setDisburse((d) => ({ ...d, disbursement_date: e.target.value }))}
                className="h-11 text-base"
                required
              />
            </Field>
            <Field label="Bank / lender" htmlFor="dis-lender">
              <Input
                id="dis-lender"
                value={disburse.bank_lender}
                onChange={(e) => setDisburse((d) => ({ ...d, bank_lender: e.target.value }))}
                className="h-11 text-base"
              />
            </Field>
            <Field label="Transaction reference" htmlFor="dis-ref">
              <Input
                id="dis-ref"
                value={disburse.transaction_reference}
                onChange={(e) =>
                  setDisburse((d) => ({ ...d, transaction_reference: e.target.value }))
                }
                className="h-11 text-base"
              />
            </Field>
            <Field label="Remarks" htmlFor="dis-remarks" className="sm:col-span-2">
              <Textarea
                id="dis-remarks"
                value={disburse.remarks}
                onChange={(e) => setDisburse((d) => ({ ...d, remarks: e.target.value }))}
                className="min-h-20 text-base"
              />
            </Field>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setDisburseOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Record disbursement"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
