"use client";

import * as React from "react";
import { Headset, Mail, MapPin, Phone, UserSquare2 } from "lucide-react";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerFieldAgent } from "@/components/dashboard/partner-types";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";

export default function PartnerFieldAgentPage() {
  const agent = useResource<{
    field_agent: PartnerFieldAgent | null;
    assigned: boolean;
  }>("/partner/portal/field-agent");

  const person = agent.data?.field_agent ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned Field Agent"
        description="The field agent who supports your centre on the ground."
        actions={<RefreshButton onClick={() => void agent.reload()} pending={agent.loading} />}
      />

      {agent.error ? (
        <ErrorBanner message={agent.error} onRetry={() => void agent.reload()} />
      ) : null}

      {!agent.loading && !agent.data?.assigned ? (
        <EmptyState
          title="No field agent assigned yet"
          description="The admin team assigns a field agent to your centre once your registration is approved. Your relationship manager can help in the meantime."
        />
      ) : null}

      {person ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Agent code" value={person.agent_code ?? "—"} icon={UserSquare2} />
            <StatCard label="Status" value={<StatusBadge status={person.status ?? undefined} />} />
            <StatCard label="KYC" value={<StatusBadge status={person.kyc_status ?? undefined} />} />
            <StatCard label="Joined on" value={person.joining_date ? formatDate(person.joining_date) : "—"} />
          </div>

          <SectionCard title="Field agent" description="Your point of contact for centre support.">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Name</dt>
                <dd className="font-medium">{person.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Mobile</dt>
                <dd className="font-medium">{person.mobile ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Email</dt>
                <dd className="font-medium break-all">{person.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Assigned area</dt>
                <dd className="font-medium">{person.assigned_area ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Location</dt>
                <dd className="font-medium">
                  {[person.district, person.state].filter(Boolean).join(", ") || "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-2">
              {person.mobile ? (
                <Button asChild variant="outline">
                  <a href={`tel:${person.mobile}`}>
                    <Phone className="size-4" aria-hidden />
                    Call agent
                  </a>
                </Button>
              ) : null}
              {person.email ? (
                <Button asChild variant="outline">
                  <a href={`mailto:${person.email}`}>
                    <Mail className="size-4" aria-hidden />
                    Email agent
                  </a>
                </Button>
              ) : null}
            </div>
          </SectionCard>
        </>
      ) : null}

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Field agents are assigned by geography, so an agent may cover more than one centre.
            They handle on-site visits, document collection and application follow-up.
          </p>
        </CardContent>
      </Card>

      {!person && !agent.loading ? (
        <Card>
          <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
            <Headset className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              Need to speak to someone today? Raise a ticket from Support &amp; Help and the
              team will route it to the right person.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
