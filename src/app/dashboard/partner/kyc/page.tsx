"use client";

import * as React from "react";
import { Landmark, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerProfilePayload } from "@/components/dashboard/partner-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ErrorBanner,
  Field,
  InlineError,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  useResource,
} from "@/components/dashboard/shared";

type BankForm = {
  pan_number: string;
  aadhaar_last4: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  bank_ifsc: string;
};

const EMPTY_BANK: BankForm = {
  pan_number: "",
  aadhaar_last4: "",
  bank_name: "",
  bank_account_number: "",
  bank_account_name: "",
  bank_ifsc: "",
};

export default function PartnerKycPage() {
  const profile = useResource<PartnerProfilePayload>("/partner/portal/profile");
  const [form, setForm] = React.useState<BankForm>(EMPTY_BANK);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!profile.data || hydrated) return;

      const { partner, bank } = profile.data;
      setForm({
        pan_number: partner.pan_number ?? "",
        aadhaar_last4: partner.aadhaar_last4 ?? "",
        bank_name: bank.bank_name ?? "",
        bank_account_number: bank.bank_account_number ?? "",
        bank_account_name: bank.bank_account_name ?? "",
        bank_ifsc: bank.bank_ifsc ?? "",
      });
      setHydrated(true);
    });
  }, [profile.data, hydrated]);

  const partner = profile.data?.partner;
  const bank = profile.data?.bank;

  const save = async () => {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    try {
      await partnerPortal.updateProfile({
        pan_number: form.pan_number.trim() || null,
        aadhaar_last4: form.aadhaar_last4.trim() || null,
        bank_name: form.bank_name.trim() || null,
        bank_account_number: form.bank_account_number.trim() || null,
        bank_account_name: form.bank_account_name.trim() || null,
        bank_ifsc: form.bank_ifsc.trim() || null,
      });
      toast.success("KYC and bank details saved. They are now waiting for review.");
      await profile.reload();
    } catch (err) {
      const apiError = err as { message?: string; fieldErrors?: Record<string, string[]> };
      setFormError(apiError.message ?? "Could not save your details.");
      setFieldErrors(apiError.fieldErrors ?? {});
      toast.error(apiError.message ?? "Could not save your details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="KYC & Bank Details"
        description="The identity and bank information used to verify your centre and pay your commission."
        actions={
          <RefreshButton onClick={() => void profile.reload()} pending={profile.loading} />
        }
      />

      {profile.error ? (
        <ErrorBanner message={profile.error} onRetry={() => void profile.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="KYC status"
          value={<StatusBadge status={(partner?.kyc_status ?? "PENDING").toUpperCase()} />}
          icon={ShieldCheck}
        />
        <StatCard
          label="Bank verification"
          value={<StatusBadge status={(bank?.status ?? "PENDING").toUpperCase()} />}
          icon={Landmark}
        />
        <StatCard label="PAN on record" value={partner?.pan_number ? "Yes" : "Not provided"} />
        <StatCard
          label="Aadhaar on record"
          value={partner?.aadhaar_last4 ? "Yes" : "Not provided"}
        />
      </div>

      <SectionCard
        title="Identity details"
        description="Only the last four digits of the Aadhaar are ever stored."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="PAN number" htmlFor="kyc-pan" error={fieldErrors.pan_number?.[0]}>
            <Input
              id="kyc-pan"
              value={form.pan_number}
              onChange={(e) => setForm({ ...form, pan_number: e.target.value })}
              className="h-11 text-base uppercase"
              placeholder="ABCDE1234F"
            />
          </Field>

          <Field label="Aadhaar (last 4 digits)" htmlFor="kyc-aadhaar" error={fieldErrors.aadhaar_last4?.[0]}>
            <Input
              id="kyc-aadhaar"
              inputMode="numeric"
              maxLength={4}
              value={form.aadhaar_last4}
              onChange={(e) => setForm({ ...form, aadhaar_last4: e.target.value })}
              className="h-11 text-base"
              placeholder="1234"
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Bank account"
        description="Commission payouts are always sent to this account."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Bank name" htmlFor="bank-name" error={fieldErrors.bank_name?.[0]}>
            <Input
              id="bank-name"
              value={form.bank_name}
              onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field
            label="Account holder name"
            htmlFor="bank-holder"
            error={fieldErrors.bank_account_name?.[0]}
          >
            <Input
              id="bank-holder"
              value={form.bank_account_name}
              onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field
            label="Account number"
            htmlFor="bank-account"
            error={fieldErrors.bank_account_number?.[0]}
          >
            <Input
              id="bank-account"
              inputMode="numeric"
              value={form.bank_account_number}
              onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="IFSC code" htmlFor="bank-ifsc" error={fieldErrors.bank_ifsc?.[0]}>
            <Input
              id="bank-ifsc"
              value={form.bank_ifsc}
              onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value })}
              className="h-11 text-base uppercase"
              placeholder="HDFC0001234"
            />
          </Field>
        </div>

        {formError ? <InlineError message={formError} /> : null}

        <div className="mt-4 flex justify-end">
          <Button onClick={() => void save()} disabled={saving || profile.loading}>
            <Save className="size-4" aria-hidden />
            {saving ? "Saving…" : "Save details"}
          </Button>
        </div>
      </SectionCard>

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Saving bank details sends your centre back into bank verification. Payouts are
            paused while a change is under review.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
