"use client";

import * as React from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { Ticket, TicketMessage } from "@/components/dashboard/types";

const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export default function SupportTicketsPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const tickets = useResource<Paginated<Ticket>>(
    `/tickets${qs({ search: search.trim(), status: status === "ALL" ? "" : status, page })}`,
  );
  const detail = useResource<Ticket>(selected ? `/tickets/${selected}` : null);
  const messages = useResource<TicketMessage[]>(selected ? `/tickets/${selected}/messages` : null);
  const staff = useResource<Paginated<{ id: number; name?: string }>>("/employees?per_page=100");

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [search, status]);

  const rows = tickets.data?.data ?? [];
  const meta = tickets.data?.meta;

  const sendMessage = async () => {
    if (!selected || !message.trim()) return;
    setSending(true);
    setError(null);
    try {
      await api(`/tickets/${selected}/messages`, {
        method: "POST",
        body: { message: message.trim() },
      });
      toast.success("Reply sent");
      setMessage("");
      await Promise.all([messages.reload(), detail.reload()]);
    } catch (err) {
      const text = err instanceof Error ? err.message : "Could not send the reply";
      setError(text);
      toast.error(text);
    } finally {
      setSending(false);
    }
  };

  const changeStatus = async (value: string) => {
    if (!selected) return;
    try {
      await api(`/tickets/${selected}`, { method: "PATCH", body: { status: value } });
      toast.success("Ticket status updated");
      await Promise.all([detail.reload(), tickets.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the ticket");
    }
  };

  const assign = async (value: string) => {
    if (!selected) return;
    try {
      await api(`/tickets/${selected}/assign`, {
        method: "POST",
        body: { assigned_to: value ? Number(value) : null },
      });
      toast.success("Ticket assigned");
      await Promise.all([detail.reload(), tickets.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not assign the ticket");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support tickets"
        description="Respond to partner and customer queries."
        actions={<RefreshButton onClick={() => void tickets.reload()} pending={tickets.loading} />}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="ticket-search">Search</Label>
                <SearchInput
                  id="ticket-search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Subject or ticket id…"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="ticket-status">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="ticket-status" className="h-11 w-full">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    {TICKET_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {tickets.error ? (
              <ErrorBanner message={tickets.error} onRetry={() => void tickets.reload()} />
            ) : tickets.loading && rows.length === 0 ? (
              <TableSkeleton cols={4} />
            ) : rows.length === 0 ? (
              <EmptyState title="No tickets" description="Support requests will appear here." />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Assigned</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Open</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell>
                            <p className="font-medium">{ticket.subject ?? `Ticket #${ticket.id}`}</p>
                            <p className="text-xs text-muted-foreground">
                              {ticket.created_by?.name ?? "Unknown"} ·{" "}
                              {formatDateTime(ticket.created_at)}
                            </p>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={ticket.priority ?? "MEDIUM"} />
                          </TableCell>
                          <TableCell className="text-sm">
                            {ticket.assigned_to?.name ?? "Unassigned"}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={ticket.status} />
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                variant={selected === ticket.id ? "default" : "outline"}
                                onClick={() => setSelected(ticket.id)}
                              >
                                Open
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                <Pager
                  currentPage={meta?.current_page ?? 1}
                  lastPage={meta?.last_page ?? 1}
                  total={meta?.total ?? 0}
                  onPageChange={setPage}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardContent className="space-y-4 pt-6">
            {!selected ? (
              <EmptyState title="Select a ticket" description="Open a ticket to read the conversation." />
            ) : (
              <>
                <div>
                  <p className="text-base font-semibold">
                    {detail.data?.subject ?? `Ticket #${selected}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Opened {formatDateTime(detail.data?.created_at)} by{" "}
                    {detail.data?.created_by?.name ?? "unknown"}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="ticket-status-update">Status</Label>
                    <Select
                      value={detail.data?.status ?? "OPEN"}
                      onValueChange={(v) => void changeStatus(v)}
                    >
                      <SelectTrigger id="ticket-status-update" className="h-11 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TICKET_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="ticket-assign">Assign to</Label>
                    <Select
                      value={detail.data?.assigned_to?.id ? String(detail.data.assigned_to.id) : ""}
                      onValueChange={(v) => void assign(v)}
                    >
                      <SelectTrigger id="ticket-assign" className="h-11 w-full">
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Unassigned</SelectItem>
                        {(staff.data?.data ?? []).map((emp) => (
                          <SelectItem key={emp.id} value={String(emp.id)}>
                            {emp.name ?? `Employee #${emp.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium">Conversation</p>
                  {messages.loading ? (
                    <TableSkeleton rows={3} cols={1} />
                  ) : messages.error ? (
                    <InlineError message={messages.error} />
                  ) : (messages.data?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">No messages yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {messages.data?.map((msg, index) => (
                        <li key={String(msg.id ?? index)} className="rounded-lg border p-3">
                          <p className="text-sm">{msg.message ?? ""}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {msg.sender?.name ?? "Support"} · {formatDateTime(msg.created_at)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="reply">Reply</Label>
                  {error ? <InlineError message={error} /> : null}
                  <Textarea
                    id="reply"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write a reply…"
                    className="min-h-24 text-base"
                  />
                  <div>
                    <Button onClick={() => void sendMessage()} disabled={sending || !message.trim()}>
                      <Send className="size-4" aria-hidden />
                      {sending ? "Sending…" : "Send reply"}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
