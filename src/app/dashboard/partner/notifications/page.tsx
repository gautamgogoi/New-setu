"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";

import { qs, type Paginated } from "@/lib/api";
import { markNotificationsRead } from "@/components/dashboard/partner-api";
import type { PartnerNotification } from "@/components/dashboard/partner-types";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
  StatCard,
  useResource,
} from "@/components/dashboard/shared";

const ALL = "all";

const FILTERS = [
  { value: ALL, label: "All notifications" },
  { value: "unread", label: "Unread only" },
  { value: "read", label: "Read only" },
];

export default function PartnerNotificationsPage() {
  const [filter, setFilter] = React.useState(ALL);
  const [page, setPage] = React.useState(1);
  const [marking, setMarking] = React.useState(false);

  const path = React.useMemo(
    () =>
      `/notifications${qs({
        unread: filter === "unread" ? 1 : undefined,
        read: filter === "read" ? 1 : undefined,
        page,
        per_page: 20,
      })}`,
    [filter, page],
  );

  const notifications = useResource<Paginated<PartnerNotification> & { meta: { unread_count?: number } }>(
    path,
  );

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [filter]);

  const rows = notifications.data?.data ?? [];
  const meta = notifications.data?.meta;
  const unread = meta?.unread_count ?? 0;

  const markAll = async () => {
    setMarking(true);
    try {
      const result = await markNotificationsRead();
      toast.success(`${result.updated} notification${result.updated === 1 ? "" : "s"} marked as read`);
      await notifications.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark the notifications as read");
    } finally {
      setMarking(false);
    }
  };

  const markOne = async (id: number) => {
    try {
      await markNotificationsRead([id]);
      await notifications.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark the notification as read");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Updates about your applications, documents, wallet and commission."
        actions={
          <>
            <RefreshButton onClick={() => void notifications.reload()} pending={notifications.loading} />
            <Button variant="outline" onClick={() => void markAll()} disabled={marking || unread === 0}>
              <CheckCheck className="size-4" aria-hidden />
              {marking ? "Marking…" : "Mark all as read"}
            </Button>
          </>
        }
      />

      {notifications.error ? (
        <ErrorBanner message={notifications.error} onRetry={() => void notifications.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Unread" value={unread} icon={Bell} />
        <StatCard label="On this page" value={rows.length} />
      </div>

      <Card>
        <CardContent className="sm:max-w-xs">
          <label
            htmlFor="notif-filter"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Show
          </label>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger id="notif-filter" className="h-11 w-full text-base">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value} className="min-h-11">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <SectionCard title="Inbox" description="Newest first.">
        {notifications.loading && !notifications.data ? (
          <div className="space-y-2" role="status" aria-label="Loading notifications">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No notifications"
            description="You will be notified here when the status of an application, document or payout changes."
          />
        ) : (
          <div className="space-y-4">
            <ul className="space-y-3">
              {rows.map((notification) => {
                const isRead = Boolean(notification.read_at);
                return (
                  <li
                    key={notification.id}
                    className={`rounded-lg border p-4 ${
                      isRead ? "bg-background" : "border-brand/40 bg-brand-surface"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {notification.subject ?? notification.template_key ?? "Update"}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {notification.body ?? notification.message ?? "—"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDateTime(notification.created_at)}
                          {notification.channel ? ` · ${notification.channel}` : ""}
                        </p>
                      </div>
                      {!isRead ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void markOne(notification.id)}
                        >
                          Mark as read
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>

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
    </div>
  );
}
