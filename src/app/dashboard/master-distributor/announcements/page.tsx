"use client";

import * as React from "react";
import { Send } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type { MdAnnouncement } from "@/components/dashboard/master-distributor-types";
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

const AUDIENCES = [
  { value: "all", label: "Everyone in the network" },
  { value: "distributors", label: "Distributors only" },
  { value: "direct_retailers", label: "Direct retail partners only" },
  { value: "distributors_and_retailers", label: "Distributors and retail partners" },
];

export default function MasterDistributorAnnouncementsPage() {
  const [rows, setRows] = React.useState<MdAnnouncement[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [audience, setAudience] = React.useState("all");
  const [sending, setSending] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.announcements());
    } catch (err) {
      setError(errorMessage(err, "Could not load the announcements."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const send = async () => {
    setFormError(null);
    setFieldError({});

    if (!title.trim() || !body.trim()) {
      setFormError("A title and a message are both required.");
      return;
    }

    setSending(true);
    try {
      await masterDistributor.sendAnnouncement({ title: title.trim(), body: body.trim(), audience });
      setTitle("");
      setBody("");
      setAudience("all");
      await load();
    } catch (err) {
      setFormError(errorMessage(err, "Could not send the announcement."));
      const titleError = fieldErrorOf(err, "title");
      const bodyError = fieldErrorOf(err, "body");
      const audienceError = fieldErrorOf(err, "audience");
      const next: Record<string, string> = {};
      if (titleError) next.title = titleError;
      if (bodyError) next.body = bodyError;
      if (audienceError) next.audience = audienceError;
      setFieldError(next);
    } finally {
      setSending(false);
    }
  };

  const totalRecipients = React.useMemo(
    () => (rows ?? []).reduce((total, row) => total + (row.recipients_count ?? 0), 0),
    [rows],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Send a notice to the distributors and retail partners inside your network."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Announcements sent" value={rows?.length ?? 0} />
        <StatCard label="Total deliveries" value={totalRecipients} />
        <StatCard
          label="Latest"
          value={rows?.[0]?.published_at ? formatDateTime(rows[0].published_at) : "—"}
        />
      </div>

      <SectionCard
        title="Compose an announcement"
        description="The message is delivered inside your own network only."
      >
        <div className="space-y-4">
          <Field label="Title" htmlFor="md-announcement-title" required error={fieldError.title}>
            <Input
              id="md-announcement-title"
              value={title}
              maxLength={190}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Commission cycle update"
            />
          </Field>

          <Field label="Message" htmlFor="md-announcement-body" required error={fieldError.body}>
            <Textarea
              id="md-announcement-body"
              value={body}
              rows={5}
              maxLength={5000}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Write the notice your network should read."
            />
          </Field>

          <Field label="Audience" htmlFor="md-announcement-audience" required error={fieldError.audience}>
            <select
              id="md-announcement-audience"
              value={audience}
              onChange={(event) => setAudience(event.target.value)}
              className="border-input h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              {AUDIENCES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <InlineError message={formError} />

          <Button onClick={() => void send()} disabled={sending}>
            <Send className="size-4" aria-hidden />
            {sending ? "Sending…" : "Send announcement"}
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="Sent announcements" description="Every announcement you have published.">
        {loading && !rows ? (
          <TableSkeleton rows={6} cols={5} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="The announcements you send to your network are listed here."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Audience</TableHead>
                  <TableHead>Deliveries</TableHead>
                  <TableHead>Published</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell className="max-w-md text-sm text-muted-foreground">
                      <span className="line-clamp-2">{row.body}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={row.audience ?? undefined}
                        label={row.audience?.replace(/_/g, " ") ?? null}
                      />
                    </TableCell>
                    <TableCell className="tabular-nums">{row.recipients_count}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.published_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </div>
  );
}
