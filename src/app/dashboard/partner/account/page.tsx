"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, KeyRound, ShieldCheck, UserRound } from "lucide-react";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerAccount } from "@/components/dashboard/partner-types";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";

export default function PartnerAccountPage() {
  const account = useResource<PartnerAccount>("/partner/portal/account");

  const user = account.data;
  const partner = user?.partner ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Account"
        description="The login and centre details attached to your SetuServe partner account."
        actions={
          <RefreshButton onClick={() => void account.reload()} pending={account.loading} />
        }
      />

      {account.error ? (
        <ErrorBanner message={account.error} onRetry={() => void account.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Account UID" value={user?.uid ?? "—"} icon={UserRound} />
        <StatCard label="Role" value={user?.role ?? "—"} icon={ShieldCheck} />
        <StatCard
          label="Account status"
          value={<StatusBadge status={user?.status ?? undefined} />}
        />
        <StatCard
          label="Last login"
          value={user?.last_login_at ? formatDateTime(user.last_login_at) : "—"}
          icon={KeyRound}
        />
      </div>

      <SectionCard title="Sign-in details" description="How you sign in to the partner portal.">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted-foreground">Name</dt>
            <dd className="font-medium">{user?.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Email</dt>
            <dd className="font-medium break-all">{user?.email ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Mobile</dt>
            <dd className="font-medium">{user?.mobile ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Account UID</dt>
            <dd className="font-medium">{user?.uid ?? "—"}</dd>
          </div>
        </dl>
      </SectionCard>

      {partner ? (
        <SectionCard
          title="Linked centre"
          description="The partner record your login operates on behalf of."
        >
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Partner code</dt>
              <dd className="font-medium">{partner.partner_code ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Business name</dt>
              <dd className="font-medium">{partner.business_name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Partner status</dt>
              <dd className="font-medium">
                <StatusBadge status={partner.status ?? undefined} />
              </dd>
            </div>
          </dl>
        </SectionCard>
      ) : null}

      <SectionCard title="Account settings" description="Update the details we hold about you.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Button asChild variant="outline" className="h-11 justify-start">
            <Link href="/dashboard/partner/profile">
              <Building2 className="size-4" aria-hidden />
              Centre profile
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 justify-start">
            <Link href="/dashboard/partner/kyc">
              <ShieldCheck className="size-4" aria-hidden />
              KYC & bank details
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 justify-start">
            <Link href="/dashboard/partner/password">
              <KeyRound className="size-4" aria-hidden />
              Change password
            </Link>
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
