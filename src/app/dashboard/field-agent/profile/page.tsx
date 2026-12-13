"use client";

import * as React from "react";
import { Save, UserSquare2 } from "lucide-react";
import { toast } from "sonner";

import { fa } from "@/components/dashboard/field-agent-api";
import { useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/shared";
import { formatDate } from "@/lib/format";

export default function ProfilePage() {
  const profile = useEnvelope<Awaited<ReturnType<typeof fa.profile>>>("/field-agent/profile");

  const [name, setName] = React.useState("");
  const [mobile, setMobile] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const agent = profile.data;

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!agent) return;
      setName(agent.name ?? "");
      setMobile(agent.mobile ?? "");
      setEmail(agent.email ?? "");
      setAddress(agent.address ?? "");
    });
  }, [agent]);

  const save = async () => {
    setPending(true);
    setError(null);
    try {
      await fa.updateProfile({
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim() || null,
        address: address.trim() || null,
      });
      toast.success("Profile updated");
      await profile.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update your profile.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My profile"
        description="Keep your contact details current so the support and onboarding teams can reach you."
      />

      {profile.error ? (
        <ErrorBanner message={profile.error} onRetry={() => void profile.reload()} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Details you can edit"
          description="Name, mobile, email and address."
        >
          {profile.loading && !agent ? (
            <LoadingBlock label="Loading your profile…" />
          ) : (
            <div className="space-y-4">
              <Field label="Full name" htmlFor="fa-profile-name" required>
                <Input
                  id="fa-profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={180}
                  autoComplete="name"
                />
              </Field>

              <Field label="Mobile number" htmlFor="fa-profile-mobile" hint="10 digits, without the country code.">
                <Input
                  id="fa-profile-mobile"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="tel"
                />
              </Field>

              <Field label="Email address" htmlFor="fa-profile-email">
                <Input
                  id="fa-profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={180}
                  autoComplete="email"
                />
              </Field>

              <Field label="Address" htmlFor="fa-profile-address">
                <Textarea
                  id="fa-profile-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Your current address"
                />
              </Field>

              <InlineError message={error} />

              <Button onClick={() => void save()} disabled={pending}>
                <Save className="size-4" aria-hidden />
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Onboarding record"
          description="These details are managed by your administrator and cannot be edited here."
        >
          {profile.loading && !agent ? (
            <LoadingBlock label="Loading your record…" />
          ) : (
            <dl className="space-y-3 text-sm">
              <DetailRow label="Agent code" value={agent?.agent_code ?? "—"} />
              <DetailRow label="Assigned state" value={agent?.assigned_state ?? "—"} />
              <DetailRow label="Assigned district" value={agent?.assigned_district ?? "—"} />
              <DetailRow label="Assigned area" value={agent?.assigned_area ?? "—"} />
              <DetailRow
                label="Reporting manager"
                value={
                  agent?.reporting_manager
                    ? `${agent.reporting_manager.employee_code} · ${agent.reporting_manager.designation}`
                    : "—"
                }
              />
              <DetailRow label="Joining date" value={formatDate(agent?.joining_date)} />
              <DetailRow label="Incentive earned" value={agent?.incentive_earned ?? "0.00"} />
              <div className="flex items-center justify-between gap-4 border-t pt-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={agent?.status} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t pt-3">
                <dt className="text-muted-foreground">KYC</dt>
                <dd>
                  <StatusBadge status={agent?.kyc_status} />
                </dd>
              </div>
            </dl>
          )}
        </SectionCard>
      </div>

      <Card className="bg-muted/40">
        <CardHeader className="px-4 sm:px-6">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserSquare2 className="size-4" aria-hidden />
            Changing your photo
          </CardTitle>
          <CardDescription>
            Profile photos are reviewed by the administrator. Please contact support to update the
            photo on your record.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <p className="text-sm text-muted-foreground">
            Name, mobile and email changes are applied immediately. Documents such as PAN or Aadhaar
            are updated through your centre onboarding application.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b pb-3 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
