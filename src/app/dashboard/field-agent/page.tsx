"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  Gift,
  MapPin,
  PlusCircle,
  Route,
  TrendingUp,
  UsersRound,
} from "lucide-react";

import { formatDateTime, formatINR } from "@/lib/format";
import { useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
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
  TableWrap,
} from "@/components/dashboard/shared";
import type { FaDashboard } from "@/components/dashboard/field-agent-types";

export default function FieldAgentDashboardPage() {
  const dashboard = useEnvelope<FaDashboard>("/field-agent/dashboard");

  const metrics = dashboard.data?.metrics;
  const incentives = dashboard.data?.incentives;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={
          dashboard.data?.agent?.name
            ? `Welcome back, ${dashboard.data.agent.name}. Here is your onboarding activity.`
            : "Your onboarding activity at a glance."
        }
        actions={
          <>
            <RefreshButton onClick={() => void dashboard.reload()} pending={dashboard.loading} />
            <Button asChild>
              <Link href="/dashboard/field-agent/onboard">
                <PlusCircle className="size-4" aria-hidden />
                Onboard new centre
              </Link>
            </Button>
          </>
        }
      />

      {dashboard.error ? (
        <ErrorBanner message={dashboard.error} onRetry={() => void dashboard.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total centres"
          value={metrics?.total_centres ?? "—"}
          icon={Building2}
          trend={`${metrics?.onboarded_this_month ?? 0} onboarded this month`}
        />
        <StatCard
          label="Approved centres"
          value={metrics?.approved_centres ?? "—"}
          icon={TrendingUp}
          trend={`${metrics?.approval_conversion_rate ?? 0}% approval rate`}
        />
        <StatCard
          label="Visits today"
          value={metrics?.visits_today ?? "—"}
          icon={Route}
          trend={`${metrics?.followups_due ?? 0} follow-ups due`}
        />
        <StatCard
          label="Leads generated"
          value={metrics?.leads_total ?? "—"}
          icon={UsersRound}
          trend={`${metrics?.leads_approved ?? 0} converted`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Recent centre applications"
          description="The five most recent centres you registered."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/field-agent/centres">View all</Link>
            </Button>
          }
        >
          {dashboard.loading && !dashboard.data ? (
            <LoadingBlock label="Loading your centres…" />
          ) : (dashboard.data?.recent_registrations?.length ?? 0) === 0 ? (
            <EmptyState
              title="No centres yet"
              description="Onboard your first centre to start earning incentives."
              action={
                <Button asChild size="sm">
                  <Link href="/dashboard/field-agent/onboard">Onboard a centre</Link>
                </Button>
              }
            />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centre</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Registered</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dashboard.data?.recent_registrations.map((registration) => (
                    <TableRow key={registration.id}>
                      <TableCell>
                        <p className="font-medium">{registration.centre_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {registration.owner_name} · {registration.district}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {registration.registration_id}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={registration.status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={registration.payment_status} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(registration.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard
            title="Incentive & earnings"
            description="Your incentives are approved separately from the application fee."
            actions={
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/field-agent/incentives">Details</Link>
              </Button>
            }
          >
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-semibold">{formatINR(incentives?.total ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Pending</dt>
                <dd className="font-medium">{formatINR(incentives?.pending ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Approved</dt>
                <dd className="font-medium">{formatINR(incentives?.approved ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Paid</dt>
                <dd className="font-medium">{formatINR(incentives?.paid ?? 0)}</dd>
              </div>
            </dl>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Gift className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Incentives are released only after the centre is approved and the incentive is approved by
              the admin.
            </p>
          </SectionCard>

          <SectionCard title="Today" description="Your live field status.">
            {dashboard.data?.today_checkin ? (
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 text-muted-foreground" aria-hidden />
                  Checked in at {formatDateTime(dashboard.data.today_checkin.check_in_at)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {dashboard.data.today_checkin.latitude}, {dashboard.data.today_checkin.longitude}
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard/field-agent/check-in">Manage check-in</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">You have not checked in today.</p>
                <Button asChild size="sm">
                  <Link href="/dashboard/field-agent/check-in">
                    <MapPin className="size-4" aria-hidden />
                    Check in now
                  </Link>
                </Button>
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      <SectionCard title="Quick actions" description="Everything a field agent does day to day.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              href: "/dashboard/field-agent/onboard",
              label: "Onboard a centre",
              hint: "Register a new retail centre",
              icon: PlusCircle,
            },
            {
              href: "/dashboard/field-agent/visits",
              label: "Record a visit",
              hint: "Daily visit report with GPS",
              icon: Route,
            },
            {
              href: "/dashboard/field-agent/follow-ups",
              label: "Follow-ups",
              hint: "Track pending reminders",
              icon: CalendarClock,
            },
            {
              href: "/dashboard/field-agent/leads",
              label: "Manage leads",
              hint: "Add and track customer leads",
              icon: UsersRound,
            },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.href}
                asChild
                variant="outline"
                className="h-auto justify-start gap-3 px-4 py-3 text-left"
              >
                <Link href={action.href}>
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className="flex flex-col">
                    <span className="font-medium">{action.label}</span>
                    <span className="text-xs font-normal text-muted-foreground">{action.hint}</span>
                  </span>
                </Link>
              </Button>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
