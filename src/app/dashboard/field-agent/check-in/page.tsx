"use client";

import * as React from "react";
import { LogIn, LogOut, MapPin } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { LocationCapture, useGeolocation } from "@/components/dashboard/field-agent-geo";
import { useCollection, useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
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
import type { FaCheckin } from "@/components/dashboard/field-agent-types";

export default function CheckInPage() {
  const [consent, setConsent] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const geo = useGeolocation();
  const checkins = useCollection<FaCheckin>(`/field-agent/checkins?per_page=20&page=${page}`);
  const dashboard = useEnvelope<{ today_checkin: FaCheckin | null }>("/field-agent/dashboard");

  const open = dashboard.data?.today_checkin ?? null;
  const rows = checkins.data?.data ?? [];

  const checkIn = async () => {
    if (!consent) {
      toast.error("Please accept the location consent first.");
      return;
    }
    if (!geo.point) {
      toast.error("Capture the GPS location before checking in.");
      return;
    }

    setPending(true);
    try {
      await api("/field-agent/checkins", {
        method: "POST",
        body: {
          latitude: Number(geo.point.lat),
          longitude: Number(geo.point.lng),
          consent_given: true,
        },
      });

      toast.success("Checked in");
      geo.clear();
      setConsent(false);
      await Promise.all([dashboard.reload(), checkins.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not check in.");
    } finally {
      setPending(false);
    }
  };

  const checkOut = async () => {
    setPending(true);
    try {
      await api("/field-agent/checkins/checkout", {
        method: "POST",
        body: geo.point
          ? {
              latitude: Number(geo.point.lat),
              longitude: Number(geo.point.lng),
              consent_given: true,
            }
          : { consent_given: false },
      });

      toast.success("Checked out");
      geo.clear();
      setConsent(false);
      await Promise.all([dashboard.reload(), checkins.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not check out.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Location check-in"
        description="Record when and where you started and ended your field work. Only one check-in can be open at a time."
        actions={
          <RefreshButton onClick={() => void checkins.reload()} pending={checkins.loading} />
        }
      />

      {dashboard.error ? (
        <ErrorBanner message={dashboard.error} onRetry={() => void dashboard.reload()} />
      ) : null}

      <Card>
        <CardHeader className="px-4 sm:px-6">
          <CardTitle className="text-base">Today&apos;s status</CardTitle>
          <CardDescription>
            Your location is captured only when you check in or check out, and only after you consent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-4 sm:px-6">
          {open ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                <MapPin className="size-4" aria-hidden />
                Checked in at {formatDateTime(open.check_in_at)}
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                {open.latitude}, {open.longitude}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              You have no open check-in right now.
            </p>
          )}

          <LocationCapture
            consent={consent}
            onConsentChange={setConsent}
            point={geo.point}
            onCapture={geo.capture}
            locating={geo.locating}
            error={geo.error}
            label={open ? "Capture check-out location" : "Capture check-in location"}
          />

          <div className="flex flex-wrap gap-2">
            {open ? (
              <Button onClick={() => void checkOut()} disabled={pending}>
                <LogOut className="size-4" aria-hidden />
                {pending ? "Working…" : "Check out"}
              </Button>
            ) : (
              <Button onClick={() => void checkIn()} disabled={pending || !consent || !geo.point}>
                <LogIn className="size-4" aria-hidden />
                {pending ? "Working…" : "Check in"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <SectionCard title="Check-in history" description="Your recent check-ins and check-outs.">
        {checkins.error ? (
          <ErrorBanner message={checkins.error} onRetry={() => void checkins.reload()} />
        ) : checkins.loading && rows.length === 0 ? (
          <TableSkeleton cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No check-ins yet"
            description="Check in when you start your field work for the day."
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((checkin) => (
                    <TableRow key={checkin.id}>
                      <TableCell className="text-sm">
                        {formatDateTime(checkin.check_in_at)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {checkin.check_out_at ? formatDateTime(checkin.check_out_at) : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {checkin.latitude}, {checkin.longitude}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={checkin.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={checkins.data?.meta.current_page ?? 1}
                lastPage={checkins.data?.meta.last_page ?? 1}
                total={checkins.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
