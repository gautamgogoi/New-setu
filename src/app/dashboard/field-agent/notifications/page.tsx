"use client";

import * as React from "react";
import { Bell } from "lucide-react";

import { formatDateTime } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
} from "@/components/dashboard/shared";
import type { FaNotification } from "@/components/dashboard/field-agent-types";

export default function NotificationsPage() {
  const [page, setPage] = React.useState(1);

  const notifications = useCollection<FaNotification>(
    `/field-agent/notifications?per_page=20&page=${page}`,
  );

  const rows = notifications.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Updates about your centre applications, incentives and payouts."
        actions={
          <RefreshButton
            onClick={() => void notifications.reload()}
            pending={notifications.loading}
          />
        }
      />

      <SectionCard title="All notifications" description="Newest first.">
        {notifications.error ? (
          <ErrorBanner message={notifications.error} onRetry={() => void notifications.reload()} />
        ) : notifications.loading && rows.length === 0 ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="Nothing new"
            description="You will be notified here when an application is approved or an incentive is released."
          />
        ) : (
          <>
            <ul className="space-y-3">
              {rows.map((notification) => {
                const data = (notification.data ?? {}) as Record<string, unknown>;
                const unread = !data.read_at;

                return (
                  <li
                    key={notification.id}
                    className={
                      unread
                        ? "rounded-lg border-l-4 border-brand-navy bg-muted/40 p-4"
                        : "rounded-lg border p-4"
                    }
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand-navy/10 text-brand-navy">
                        <Bell className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {notification.subject ?? "Update"}
                          {unread ? (
                            <span className="ml-2 rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-semibold text-brand-orange-foreground">
                              New
                            </span>
                          ) : null}
                        </p>
                        {notification.body ? (
                          <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
                        ) : null}
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {formatDateTime(notification.sent_at ?? notification.created_at)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4">
              <Pager
                currentPage={notifications.data?.meta.current_page ?? 1}
                lastPage={notifications.data?.meta.last_page ?? 1}
                total={notifications.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
