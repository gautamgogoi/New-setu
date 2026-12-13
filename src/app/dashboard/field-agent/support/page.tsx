"use client";

import * as React from "react";
import { Headset, MessageSquare, Plus, Send } from "lucide-react";
import { toast } from "sonner";

import { fa } from "@/components/dashboard/field-agent-api";
import { useCollection, useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/shared";
import { formatDateTime } from "@/lib/format";
import type { FaTicket } from "@/components/dashboard/field-agent-types";

const CATEGORIES = [
  { value: "onboarding", label: "Centre onboarding" },
  { value: "payment", label: "Payment or wallet" },
  { value: "incentive", label: "Incentive or payout" },
  { value: "technical", label: "Technical issue" },
  { value: "other", label: "Something else" },
];

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export default function SupportPage() {
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState("");

  const tickets = useCollection<FaTicket>(
    `/field-agent/support-tickets?per_page=20&page=${page}${status ? `&status=${status}` : ""}`,
  );

  const rows = tickets.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support & help"
        description="Raise a ticket for onboarding, payment, incentive or technical help. You only ever see your own tickets."
        actions={
          <>
            <RefreshButton onClick={() => void tickets.reload()} pending={tickets.loading} />
            <NewTicketDialog onCreated={() => void tickets.reload()} />
          </>
        }
      />

      <SectionCard
        title="My tickets"
        description="Conversations you have started with the support team."
        actions={
          <div className="w-44">
            <Label htmlFor="fa-ticket-status" className="sr-only">
              Filter by status
            </Label>
            <select
              id="fa-ticket-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="WAITING_FOR_PARTNER">Waiting for you</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        }
      >
        {tickets.error ? (
          <ErrorBanner message={tickets.error} onRetry={() => void tickets.reload()} />
        ) : tickets.loading && rows.length === 0 ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No tickets yet"
            description="Use “New ticket” to raise a support request. Our team usually replies within one working day."
            action={<NewTicketDialog onCreated={() => void tickets.reload()} />}
          />
        ) : (
          <>
            <ul className="space-y-3">
              {rows.map((ticket) => (
                <li key={ticket.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        <span className="truncate">{ticket.subject}</span>
                        <StatusBadge status={ticket.status} />
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {ticket.ticket_no} · {ticket.category} ·{" "}
                        {formatDateTime(ticket.created_at)}
                      </p>
                    </div>
                    <TicketConversationButton ticketId={ticket.id} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Pager
                currentPage={tickets.data?.meta.current_page ?? 1}
                lastPage={tickets.data?.meta.last_page ?? 1}
                total={tickets.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}

function NewTicketDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [subject, setSubject] = React.useState("");
  const [category, setCategory] = React.useState("onboarding");
  const [priority, setPriority] = React.useState("normal");
  const [description, setDescription] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const reset = () => {
    setSubject("");
    setCategory("onboarding");
    setPriority("normal");
    setDescription("");
    setError(null);
  };

  const submit = async () => {
    if (!subject.trim()) {
      setError("Please enter a subject.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await fa.createSupportTicket({
        subject: subject.trim(),
        category,
        priority,
        description: description.trim() || null,
      });
      toast.success("Support ticket raised");
      setOpen(false);
      reset();
      onCreated();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not raise the ticket.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" aria-hidden />
          New ticket
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Raise a support ticket</DialogTitle>
          <DialogDescription>
            Describe the issue so the support team can help you quickly.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field label="Subject" htmlFor="fa-ticket-subject" required>
            <Input
              id="fa-ticket-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={255}
              placeholder="Short summary of the issue"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="fa-ticket-category" required>
              <select
                id="fa-ticket-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
              >
                {CATEGORIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Priority" htmlFor="fa-ticket-priority">
              <select
                id="fa-ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
              >
                {PRIORITIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field
            label="Details"
            htmlFor="fa-ticket-description"
            hint="Include centre name, registration ID or transaction reference if relevant."
          >
            <Textarea
              id="fa-ticket-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              maxLength={5000}
              placeholder="Explain what happened and what you need help with."
            />
          </Field>

          <InlineError message={error} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={pending}>
            {pending ? "Sending…" : "Send ticket"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TicketConversationButton({ ticketId }: { ticketId: number }) {
  const [open, setOpen] = React.useState(false);
  const [reply, setReply] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const detail = useEnvelope<FaTicket>(open ? `/field-agent/support-tickets/${ticketId}` : null);

  const send = async () => {
    if (!reply.trim()) {
      setError("Please type a reply.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await fa.replySupportTicket(ticketId, reply.trim());
      toast.success("Reply sent");
      setReply("");
      await detail.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send your reply.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="min-h-11">
          <MessageSquare className="size-4" aria-hidden />
          Open
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Headset className="size-4" aria-hidden />
            {detail.data?.subject ?? "Support ticket"}
          </DialogTitle>
          <DialogDescription>
            {detail.data?.ticket_no ??
              "Loading the conversation…"}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-80 space-y-3 overflow-y-auto">
          {detail.loading && !detail.data ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : detail.error ? (
            <ErrorBanner message={detail.error} onRetry={() => void detail.reload()} />
          ) : (detail.data?.messages ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            (detail.data?.messages ?? []).map((message) => (
              <div key={message.id} className="rounded-lg border p-3">
                <p className="whitespace-pre-wrap text-sm">{message.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDateTime(message.created_at)}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor={`fa-reply-${ticketId}`}>Your reply</Label>
          <Textarea
            id={`fa-reply-${ticketId}`}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder="Type your reply"
          />
          <InlineError message={error} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Close
          </Button>
          <Button onClick={() => void send()} disabled={pending}>
            <Send className="size-4" aria-hidden />
            {pending ? "Sending…" : "Send reply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
