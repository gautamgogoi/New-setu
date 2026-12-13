"use client";

import * as React from "react";
import { CheckCircle2, FileText } from "lucide-react";
import { toast } from "sonner";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerAgreementsPayload } from "@/components/dashboard/partner-types";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";

export default function PartnerTermsPage() {
  const agreements = useResource<PartnerAgreementsPayload>("/partner/portal/agreements");
  const [accepting, setAccepting] = React.useState<number | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const list = agreements.data?.agreements ?? [];
  const acceptedVersion = agreements.data?.accepted_version ?? null;

  const accept = async (versionId: number) => {
    setAccepting(versionId);
    setActionError(null);
    try {
      await partnerPortal.acceptAgreement(versionId);
      toast.success("Agreement accepted");
      await agreements.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not accept the agreement.";
      setActionError(message);
      toast.error(message);
    } finally {
      setAccepting(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agreement & Terms"
        description="The published agreement versions for the SetuServe partner network and your acceptance history."
        actions={
          <RefreshButton onClick={() => void agreements.reload()} pending={agreements.loading} />
        }
      />

      {agreements.error ? (
        <ErrorBanner message={agreements.error} onRetry={() => void agreements.reload()} />
      ) : null}

      {actionError ? <InlineError message={actionError} /> : null}

      {agreements.loading && !agreements.data ? (
        <SectionCard title="Agreements" description="Loading the published versions…">
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        </SectionCard>
      ) : list.length === 0 ? (
        <EmptyState
          title="No published agreements"
          description="Agreement versions published by the admin team will appear here."
        />
      ) : (
        list.map((agreement) => (
          <SectionCard
            key={agreement.id}
            title={
              <span className="flex items-center gap-2">
                <FileText className="size-4" aria-hidden />
                {agreement.title ?? "Partner agreement"}
              </span>
            }
            description={
              agreement.version
                ? `Version ${agreement.version}${agreement.effective_from ? ` · effective ${formatDate(agreement.effective_from)}` : ""}`
                : undefined
            }
            actions={
              agreement.accepted ? (
                <span className="flex items-center gap-1.5 text-sm text-emerald-700">
                  <CheckCircle2 className="size-4" aria-hidden />
                  Accepted{agreement.accepted_at ? ` on ${formatDate(agreement.accepted_at)}` : ""}
                </span>
              ) : (
                <Button
                  size="sm"
                  onClick={() => void accept(agreement.id)}
                  disabled={accepting !== null}
                >
                  {accepting === agreement.id ? "Accepting…" : "Accept agreement"}
                </Button>
              )
            }
          >
            <div className="space-y-4">
              {agreement.summary ? (
                <p className="text-sm text-muted-foreground">{agreement.summary}</p>
              ) : null}

              {agreement.content ? (
                <div className="max-h-96 overflow-y-auto rounded-md border bg-muted/30 p-4">
                  <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {agreement.content}
                  </pre>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  The full text of this version is available from the admin team.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={agreement.accepted ? "accepted" : "pending"} />
                <span className="text-xs text-muted-foreground">
                  {acceptedVersion
                    ? `Your latest accepted version is ${acceptedVersion}.`
                    : "You have not accepted an agreement version yet."}
                </span>
              </div>
            </div>
          </SectionCard>
        ))
      )}
    </div>
  );
}
