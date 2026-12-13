"use client";

import * as React from "react";
import { Headset, MessageSquare, Plus, Send } from "lucide-react";
import { toast } from "sonner";

import { qs, type Paginated } from "@/lib/api";
import { createTicket, fetchTicket, fetchTickets, replyToTicket } from "@/components/dashboard/partner-api";
import type { PartnerTicket, PartnerTicketMessage } from "@/components/dashboard/partner-types";
import { formatDateTime } from "@/lib/format";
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
  useResource,
} from "@/components/dashboard/shared";

const ALL = "all";

const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_PARTNER", label: "Waiting for you" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

const PRIORITY_OPTIONS = [
  { value: "normal", label: "Normal" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const CATEGORY_OPTIONS = [
  { value: "APPLICATION", label: "Application" },
  { value: "DOCUMENT", label: "Documents & KYC" },
  { value: "PAYMENT", label: "Payment & wallet" },
  { value: "COMMISSION", label: "Commission & payout" },
  { value: "TECHNICAL", label: "Technical issue" },
  { value: "PARTNER_SUPPORT", label: "Partner support" },
];

export default function PartnerSupportPage() {
  const [search, setSearch] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [status, setStatus] = React.useState(ALL);
  const [page, setPage] = React.useState(1);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState(CATEGORY_OPTIONS[0].value);
  const [priority, setPriority] = React.useState("normal");
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  const [selected, setSelected] = React.useState<number | null>(null);
  const [detail, setDetail] = React.useState<PartnerTicket | null>(null);
  const [messages, setMessages] = React.useState<PartnerTicketMessage[]>([]);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [reply, setReply] = React.useState("");
  const [replying, setReplying] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const tickets = useResource<Paginated<PartnerTicket>>(
    `/tickets${qs({
      search: debounced || undefined,
      status: status !== ALL ? status : undefined,
      page,
      per_page: 20,
    })}`,
  );

  const rows = tickets.data?.data ?? [];
  const meta = tickets.data?.meta;

  const loadTicket = React.useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const result = await fetchTicket(id);
      setDetail(result);
      setMessages((result.messages ?? []) as PartnerTicketMessage[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load the ticket");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (selected === null) {
        setDetail(null);
        setMessages([]);
        return;
      }
      void loadTicket(selected);
    });
  }, [selected, loadTicket]);

  const submitTicket = async () => {
    setCreating(true);
    setCreateError(null);
    try {
      await createTicket({
        subject: subject.trim(),
        description: description.trim() || undefined,
        category,
        priority,
      });
      toast.success("Support ticket raised");
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      await tickets.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not raise the ticket";
      setCreateError(message);
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  const sendReply = async () => {
    if (!selected || !reply.trim()) return;

    setReplying(true);
    setReplyError(null);
    try {
      await replyToTicket(selected, reply.trim());
      setReply("");
      await Promise.all([loadTicket(selected), tickets.reload()]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send your reply";
      setReplyError(message);
      toast.error(message);
    } finally {
      setReplying(false);
    }
  };

  const openCount = rows.filter((t) => t.status === "OPEN" || t.status === "WAITING_FOR_PARTNER").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support & Help"
        description="Raise a ticket, follow the conversation and get a reply from the support team."
        actions={
          <>
            <RefreshButton onClick={() => void tickets.reload()} pending={tickets.loading} />
            <Button
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden />
              Raise ticket
            </Button>
          </>
        }
      />

      {tickets.error ? (
        <ErrorBanner message={tickets.error} onRetry={() => void tickets.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Tickets on this page" value={rows.length} icon={Headset} />
        <StatCard label="Awaiting your reply" value={openCount} icon={MessageSquare} />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="ticket-search" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Search
            </Label>
            <SearchInput
              id="ticket-search"
              value={search}
              onChange={setSearch}
              placeholder="Subject or ticket number…"
            />
          </div>
          <div className="sm:w-60">
            <Label htmlFor="ticket-filter" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Status
            </Label>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger id="ticket-filter" className="h-11 w-full text-base">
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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <SectionCard className="xl:col-span-3" title="Your tickets" description="Only tickets you raised are listed.">
          {tickets.loading && !tickets.data ? (
            <TableSkeleton rows={5} cols={4} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No support tickets"
              description="Raise a ticket and the support team will get back to you here."
              action={
                <Button
                  onClick={() => {
                    setCreateError(null);
                    setCreateOpen(true);
                  }}
                >
                  <Plus className="size-4" aria-hidden />
                  Raise ticket
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ticket</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Raised</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((ticket) => (
                      <TableRow
                        key={ticket.id}
                        className={selected === ticket.id ? "bg-brand-surface" : undefined}
                      >
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setSelected(ticket.id)}
                            className="text-left"
                          >
                            <p className="font-medium underline-offset-2 hover:underline">
                              {ticket.subject ?? `Ticket #${ticket.id}`}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {ticket.ticket_no ?? `#${ticket.id}`}
                            </p>
                          </button>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {ticket.category ?? "—"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={(ticket.priority ?? "normal").toUpperCase()} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={ticket.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatDateTime(ticket.created_at)}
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

        <SectionCard className="xl:col-span-2" title="Conversation" description="Select a ticket to read it.">
          {selected === null ? (
            <EmptyState title="No ticket selected" description="Pick a ticket from the list to read the conversation." />
          ) : detailLoading && !detail ? (
            <TableSkeleton rows={3} cols={1} />
          ) : detail ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-base font-semibold">{detail.subject ?? `Ticket #${selected}`}</p>
                <p className="text-sm text-muted-foreground">
                  {detail.ticket_no ?? ""} · Raised {formatDateTime(detail.created_at)}
                </p>
                {detail.description ? (
                  <p className="mt-2 text-sm text-muted-foreground">{detail.description}</p>
                ) : null}
                <div className="mt-2 flex items-center gap-2">
                  <StatusBadge status={detail.status} />
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Messages</p>
                {messages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No replies yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {messages.map((message) => (
                      <li key={message.id} className="rounded-lg border p-3">
                        <p className="text-sm">{message.body ?? message.message ?? ""}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDateTime(message.created_at)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="ticket-reply">Your reply</Label>
                {replyError ? <InlineError message={replyError} /> : null}
                <Textarea
                  id="ticket-reply"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply…"
                  className="min-h-24 text-base"
                />
                <div>
                  <Button onClick={() => void sendReply()} disabled={replying || !reply.trim()}>
                    <Send className="size-4" aria-hidden />
                    {replying ? "Sending…" : "Send reply"}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </SectionCard>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Raise a support ticket</DialogTitle>
            <DialogDescription>
              Tell us what you need. The support team replies on this ticket.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Field label="Subject" htmlFor="new-ticket-subject" required>
              <Input
                id="new-ticket-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-11 text-base"
                placeholder="Short summary of the issue"
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="new-ticket-category" required>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="new-ticket-category" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value} className="min-h-11">
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Priority" htmlFor="new-ticket-priority" required>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger id="new-ticket-priority" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value} className="min-h-11">
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label="Details" htmlFor="new-ticket-description">
              <Textarea
                id="new-ticket-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-32 text-base"
                placeholder="Add the details that will help us resolve this quickly."
              />
            </Field>

            {createError ? <InlineError message={createError} /> : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={() => void submitTicket()} disabled={creating || !subject.trim()}>
              {creating ? "Submitting…" : "Raise ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
