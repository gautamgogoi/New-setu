"use client";

import * as React from "react";
import { Headset, MessageSquarePlus, Send } from "lucide-react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type { MdSupportTicket } from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  errorMessage,
  fieldErrorOf,
} from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";

const CATEGORIES = [
  "account",
  "technical",
  "billing",
  "payout",
  "kyc",
  "network",
  "other",
];

const PRIORITIES = ["low", "normal", "medium", "high", "urgent"];

export default function MasterDistributorSupportPage() {
  const [rows, setRows] = React.useState<MdSupportTicket[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");

  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState(CATEGORIES[0]);
  const [priority, setPriority] = React.useState("normal");
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<Record<string, string>>({});

  const [activeId, setActiveId] = React.useState<number | null>(null);
  const [active, setActive] = React.useState<MdSupportTicket | null>(null);
  const [activeLoading, setActiveLoading] = React.useState(false);
  const [reply, setReply] = React.useState("");
  const [replying, setReplying] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.supportTickets({ search, status }));
    } catch (err) {
      setError(errorMessage(err, "Could not load the support tickets."));
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  React.useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const openTicket = async (id: number) => {
    setActiveId(id);
    setActive(null);
    setReply("");
    setReplyError(null);
    setActiveLoading(true);
    try {
      setActive(await masterDistributor.supportTicket(id));
    } catch (err) {
      toast.error(errorMessage(err, "Could not open the ticket."));
      setActiveId(null);
    } finally {
      setActiveLoading(false);
    }
  };

  const create = async () => {
    setCreateError(null);
    setFieldError({});

    if (!subject.trim()) {
      setFieldError({ subject: "A subject is required." });
      return;
    }

    setCreating(true);
    try {
      const ticket = await masterDistributor.createSupportTicket({
        subject: subject.trim(),
        description: description.trim() || undefined,
        category,
        priority,
      });
      toast.success(`Ticket ${ticket.ticket_no ?? ""} raised.`.trim());
      setSubject("");
      setDescription("");
      setCategory(CATEGORIES[0]);
      setPriority("normal");
      await load();
      if (ticket?.id) await openTicket(ticket.id);
    } catch (err) {
      setCreateError(errorMessage(err, "Could not raise the ticket."));
      const next: Record<string, string> = {};
      const subjectError = fieldErrorOf(err, "subject");
      const descriptionError = fieldErrorOf(err, "description");
      const categoryError = fieldErrorOf(err, "category");
      if (subjectError) next.subject = subjectError;
      if (descriptionError) next.description = descriptionError;
      if (categoryError) next.category = categoryError;
      setFieldError(next);
    } finally {
      setCreating(false);
    }
  };

  const sendReply = async () => {
    if (!activeId || !reply.trim()) {
      setReplyError("Write a reply before sending.");
      return;
    }

    setReplying(true);
    setReplyError(null);
    try {
      const result = await masterDistributor.replySupportTicket(activeId, reply.trim());
      setActive(result.ticket);
      setReply("");
      await load();
    } catch (err) {
      setReplyError(errorMessage(err, "Could not send the reply."));
    } finally {
      setReplying(false);
    }
  };

  const counts = React.useMemo(() => {
    const list = rows ?? [];
    return {
      total: list.length,
      open: list.filter((row) => ["OPEN", "IN_PROGRESS"].includes(row.status ?? "")).length,
      waiting: list.filter((row) => row.status === "WAITING_FOR_PARTNER").length,
      closed: list.filter((row) => ["CLOSED", "RESOLVED"].includes(row.status ?? "")).length,
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support & Complaints"
        description="The support tickets raised by your distributors and retail partners, and your own requests."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tickets" value={counts.total} icon={Headset} />
        <StatCard label="Open" value={counts.open} />
        <StatCard label="Waiting for partner" value={counts.waiting} />
        <StatCard label="Closed" value={counts.closed} />
      </div>

      <SectionCard
        title="Raise a ticket"
        description="A request raised here goes to the SetuServe support desk on behalf of your network."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Subject" htmlFor="md-ticket-subject" required error={fieldError.subject}>
              <Input
                id="md-ticket-subject"
                value={subject}
                maxLength={255}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Short summary of the issue"
              />
            </Field>

            <Field label="Category" htmlFor="md-ticket-category" required error={fieldError.category}>
              <select
                id="md-ticket-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="border-input h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Priority" htmlFor="md-ticket-priority">
            <select
              id="md-ticket-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className="border-input h-10 w-full rounded-md border bg-background px-3 text-sm sm:max-w-xs"
            >
              {PRIORITIES.map((option) => (
                <option key={option} value={option}>
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Description"
            htmlFor="md-ticket-description"
            error={fieldError.description}
            hint="Give the support desk as much detail as you can."
          >
            <Textarea
              id="md-ticket-description"
              value={description}
              rows={4}
              maxLength={5000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the issue you are facing."
            />
          </Field>

          <InlineError message={createError} />

          <Button onClick={() => void create()} disabled={creating}>
            <MessageSquarePlus className="size-4" aria-hidden />
            {creating ? "Raising…" : "Raise ticket"}
          </Button>
        </div>
      </SectionCard>

      <SectionCard
        title="Network tickets"
        description="Tickets raised by the accounts inside your network."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ticket no. or subject…"
              className="h-10 w-full text-sm sm:w-64"
              aria-label="Search tickets"
            />
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="border-input h-10 rounded-md border bg-background px-3 text-sm"
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="WAITING_FOR_PARTNER">Waiting for partner</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        }
      >
        {loading && !rows ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No support tickets"
            description="Tickets raised by your distributors and retail partners appear here."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Raised</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.ticket_no ?? `#${row.id}`}</TableCell>
                    <TableCell className="font-medium">{row.subject}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.category?.replace(/_/g, " ") ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={row.priority ?? undefined}
                        label={row.priority?.toUpperCase() ?? null}
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.created_at)}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void openTicket(row.id)}
                      >
                        Open
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      {activeId ? (
        <SectionCard
          title={`Ticket ${active?.ticket_no ?? `#${activeId}`}`}
          description={active?.subject ?? "Conversation"}
          actions={
            <Button size="sm" variant="outline" onClick={() => setActiveId(null)}>
              Close
            </Button>
          }
        >
          {activeLoading ? (
            <TableSkeleton rows={3} cols={2} />
          ) : (
            <div className="space-y-4">
              <ul className="space-y-3">
                {(active?.messages ?? []).map((message) => (
                  <li key={message.id} className="rounded-lg border p-3">
                    <p className="whitespace-pre-wrap text-sm">{message.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(message.created_at)}
                    </p>
                  </li>
                ))}
                {(active?.messages?.length ?? 0) === 0 ? (
                  <li className="text-sm text-muted-foreground">No messages on this ticket yet.</li>
                ) : null}
              </ul>

              <div className="space-y-2">
                <label htmlFor="md-ticket-reply" className="text-sm font-medium">
                  Reply
                </label>
                <Textarea
                  id="md-ticket-reply"
                  value={reply}
                  rows={3}
                  maxLength={5000}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Write your reply…"
                />
                <InlineError message={replyError} />
                <Button onClick={() => void sendReply()} disabled={replying}>
                  <Send className="size-4" aria-hidden />
                  {replying ? "Sending…" : "Send reply"}
                </Button>
              </div>
            </div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
