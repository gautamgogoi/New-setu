"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type { MdMasterProfile } from "@/components/dashboard/master-distributor-types";
import {
  DetailList,
} from "@/components/dashboard/master-distributor-ui";
import {
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatusBadge,
  errorMessage,
  fieldErrorOf,
} from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";

type FormState = {
  name: string;
  business_name: string;
  owner_name: string;
  mobile: string;
  email: string;
  state: string;
  district: string;
  pincode: string;
  address: string;
  business_type: string;
};

const EMPTY: FormState = {
  name: "",
  business_name: "",
  owner_name: "",
  mobile: "",
  email: "",
  state: "",
  district: "",
  pincode: "",
  address: "",
  business_type: "",
};

const toForm = (profile: MdMasterProfile): FormState => ({
  name: profile.name ?? "",
  business_name: profile.business_name ?? "",
  owner_name: profile.owner_name ?? "",
  mobile: profile.mobile ?? "",
  email: profile.email ?? "",
  state: profile.state ?? "",
  district: profile.district ?? "",
  pincode: profile.pincode ?? "",
  address: profile.address ?? "",
  business_type: profile.business_type ?? "",
});

export default function MasterDistributorProfilePage() {
  const [profile, setProfile] = React.useState<MdMasterProfile | null>(null);
  const [form, setForm] = React.useState<FormState>(EMPTY);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await masterDistributor.profile();
      setProfile(data);
      setForm(toForm(data));
    } catch (err) {
      setError(errorMessage(err, "Could not load the profile."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const set = (key: keyof FormState) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaveError(null);
    setFieldError({});

    setSaving(true);
    try {
      const updated = await masterDistributor.updateProfile(form);
      setProfile(updated);
      setForm(toForm(updated));
      toast.success("Profile updated.");
    } catch (err) {
      setSaveError(errorMessage(err, "Could not update the profile."));
      const next: Record<string, string> = {};
      for (const key of Object.keys(form)) {
        const message = fieldErrorOf(err, key);
        if (message) next[key] = message;
      }
      setFieldError(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="The master distributor account that owns this network."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <SectionCard
        title="Account"
        description="The master distributor code, status and registration date are assigned by the admin."
      >
        {profile ? (
          <DetailList
            items={[
              { label: "Master distributor code", value: profile.code ?? "—" },
              { label: "Status", value: <StatusBadge status={profile.status} /> },
              { label: "Registered on", value: formatDate(profile.registered_on) },
              { label: "KYC status", value: <StatusBadge status={profile.kyc_status} /> },
              { label: "Bank status", value: <StatusBadge status={profile.bank_status} /> },
              { label: "Bank account", value: profile.bank_account_number ?? "Not configured" },
            ]}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Loading the account details…</p>
        )}
      </SectionCard>

      <SectionCard
        title="Business details"
        description="These details are used on the invoices and payout records of your network."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Contact name" htmlFor="md-profile-name" required error={fieldError.name}>
              <Input
                id="md-profile-name"
                value={form.name}
                maxLength={150}
                onChange={(event) => set("name")(event.target.value)}
              />
            </Field>

            <Field label="Business name" htmlFor="md-profile-business" error={fieldError.business_name}>
              <Input
                id="md-profile-business"
                value={form.business_name}
                maxLength={190}
                onChange={(event) => set("business_name")(event.target.value)}
              />
            </Field>

            <Field label="Owner name" htmlFor="md-profile-owner" error={fieldError.owner_name}>
              <Input
                id="md-profile-owner"
                value={form.owner_name}
                maxLength={150}
                onChange={(event) => set("owner_name")(event.target.value)}
              />
            </Field>

            <Field label="Business type" htmlFor="md-profile-business-type" error={fieldError.business_type}>
              <Input
                id="md-profile-business-type"
                value={form.business_type}
                maxLength={80}
                onChange={(event) => set("business_type")(event.target.value)}
                placeholder="Retailer, distributor, enterprise…"
              />
            </Field>

            <Field label="Mobile" htmlFor="md-profile-mobile" error={fieldError.mobile}>
              <Input
                id="md-profile-mobile"
                value={form.mobile}
                maxLength={20}
                onChange={(event) => set("mobile")(event.target.value)}
              />
            </Field>

            <Field label="Email" htmlFor="md-profile-email" error={fieldError.email}>
              <Input
                id="md-profile-email"
                type="email"
                value={form.email}
                maxLength={190}
                onChange={(event) => set("email")(event.target.value)}
              />
            </Field>

            <Field label="State" htmlFor="md-profile-state" error={fieldError.state}>
              <Input
                id="md-profile-state"
                value={form.state}
                maxLength={80}
                onChange={(event) => set("state")(event.target.value)}
              />
            </Field>

            <Field label="District" htmlFor="md-profile-district" error={fieldError.district}>
              <Input
                id="md-profile-district"
                value={form.district}
                maxLength={80}
                onChange={(event) => set("district")(event.target.value)}
              />
            </Field>

            <Field label="Pincode" htmlFor="md-profile-pincode" error={fieldError.pincode}>
              <Input
                id="md-profile-pincode"
                value={form.pincode}
                maxLength={10}
                onChange={(event) => set("pincode")(event.target.value)}
              />
            </Field>
          </div>

          <Field label="Address" htmlFor="md-profile-address" error={fieldError.address}>
            <Textarea
              id="md-profile-address"
              value={form.address}
              rows={3}
              maxLength={1000}
              onChange={(event) => set("address")(event.target.value)}
            />
          </Field>

          <InlineError message={saveError} />

          <Button onClick={() => void save()} disabled={saving || loading}>
            <Save className="size-4" aria-hidden />
            {saving ? "Saving…" : "Save changes"}
          </Button>

          <p className="text-xs text-muted-foreground">
            Bank details and the KYC documents are verified by the admin and cannot be edited from
            this screen.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
