"use client";

import * as React from "react";
import { Headset, Mail, Phone, UserSquare2 } from "lucide-react";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerRelationshipManager } from "@/components/dashboard/partner-types";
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

function asList(value: string[] | string | null | undefined): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  return String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function PartnerRelationshipManagerPage() {
  const manager = useResource<{
    relationship_manager: PartnerRelationshipManager | null;
    assigned: boolean;
    source: string | null;
  }>("/partner/portal/relationship-manager");

  const person = manager.data?.relationship_manager ?? null;
  const states = asList(person?.states);
  const districts = asList(person?.districts);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relationship Manager"
        description="The manager who reviews and moves your applications forward."
        actions={<RefreshButton onClick={() => void manager.reload()} pending={manager.loading} />}
      />

      {manager.error ? (
        <ErrorBanner message={manager.error} onRetry={() => void manager.reload()} />
      ) : null}

      {!manager.loading && !manager.data?.assigned ? (
        <EmptyState
          title="No relationship manager assigned yet"
          description="The admin team assigns a relationship manager to your centre once your registration is approved."
        />
      ) : null}

      {person ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Manager code" value={person.rm_code ?? "—"} icon={UserSquare2} />
            <StatCard label="Status" value={<StatusBadge status={person.status ?? undefined} />} />
            <StatCard label="Designation" value={person.designation ?? "—"} />
            <StatCard label="Department" value={person.department ?? "—"} />
          </div>

          <SectionCard
            title="Relationship manager"
            description="Reach out for help with an application, a document or a payout."
          >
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
                <dt className="text-sm text-muted-foreground">States covered</dt>
                <dd className="font-medium">{states.length ? states.join(", ") : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Districts covered</dt>
                <dd className="font-medium">{districts.length ? districts.join(", ") : "—"}</dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-2">
              {person.mobile ? (
                <Button asChild variant="outline">
                  <a href={`tel:${person.mobile}`}>
                    <Phone className="size-4" aria-hidden />
                    Call manager
                  </a>
                </Button>
              ) : null}
              {person.email ? (
                <Button asChild variant="outline">
                  <a href={`mailto:${person.email}`}>
                    <Mail className="size-4" aria-hidden />
                    Email manager
                  </a>
                </Button>
              ) : null}
            </div>
          </SectionCard>
        </>
      ) : null}

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <Headset className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            {manager.data?.source === "latest_application"
              ? "This manager picked up your most recent application."
              : "Your relationship manager is assigned directly to your centre."}{" "}
            You can still raise a support ticket at any time.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
