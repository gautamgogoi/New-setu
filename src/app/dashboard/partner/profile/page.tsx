"use client";

import * as React from "react";
import { Building2, MapPin, Save } from "lucide-react";
import { toast } from "sonner";

import { partnerPortal } from "@/components/dashboard/partner-api";
import type { PartnerProfilePayload } from "@/components/dashboard/partner-types";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type FormState = {
  business_name: string;
  owner_name: string;
  mobile: string;
  alternate_mobile: string;
  email: string;
  centre_type: string;
  state: string;
  district: string;
  pincode: string;
  address: string;
  latitude: string;
  longitude: string;
};

const EMPTY_FORM: FormState = {
  business_name: "",
  owner_name: "",
  mobile: "",
  alternate_mobile: "",
  email: "",
  centre_type: "",
  state: "",
  district: "",
  pincode: "",
  address: "",
  latitude: "",
  longitude: "",
};

export default function PartnerProfilePage() {
  const profile = useResource<{ data: PartnerProfilePayload }>("/partner/portal/profile");
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!profile.data?.data || hydrated) return;

      const partner = profile.data.data.partner;
      setForm({
        business_name: partner.business_name ?? "",
        owner_name: partner.owner_name ?? "",
        mobile: partner.mobile ?? "",
        alternate_mobile: partner.alternate_mobile ?? "",
        email: partner.email ?? "",
        centre_type: partner.centre_type ?? "",
        state: partner.state ?? "",
        district: partner.district ?? "",
        pincode: partner.pincode ?? "",
        address: partner.address ?? "",
        latitude: partner.latitude != null ? String(partner.latitude) : "",
        longitude: partner.longitude != null ? String(partner.longitude) : "",
      });
      setHydrated(true);
    });
  }, [profile.data, hydrated]);

  const partner = profile.data?.data.partner;
  const centre = profile.data?.data.centre;

  const save = async () => {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const body: Record<string, unknown> = {
      business_name: form.business_name.trim(),
      owner_name: form.owner_name.trim(),
      mobile: form.mobile.trim(),
      alternate_mobile: form.alternate_mobile.trim() || null,
      email: form.email.trim() || null,
      centre_type: form.centre_type.trim(),
      state: form.state.trim(),
      district: form.district.trim(),
      pincode: form.pincode.trim() || null,
      address: form.address.trim() || null,
      latitude: form.latitude.trim() ? Number(form.latitude) : null,
      longitude: form.longitude.trim() ? Number(form.longitude) : null,
    };

    try {
      await partnerPortal.updateProfile(body);
      toast.success("Centre profile updated");
      await profile.reload();
    } catch (err) {
      const apiError = err as { message?: string; fieldErrors?: Record<string, string[]> };
      setFormError(apiError.message ?? "Could not save your profile.");
      setFieldErrors(apiError.fieldErrors ?? {});
      toast.error(apiError.message ?? "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Centre Profile"
        description="The details your customers and the admin team see for your centre."
        actions={
          <RefreshButton onClick={() => void profile.reload()} pending={profile.loading} />
        }
      />

      {profile.error ? (
        <ErrorBanner message={profile.error} onRetry={() => void profile.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Partner code" value={partner?.partner_code ?? "—"} icon={Building2} />
        <StatCard label="Centre code" value={partner?.centre_code ?? "—"} icon={MapPin} />
        <StatCard
          label="Approval status"
          value={<StatusBadge status={partner?.status ?? undefined} />}
        />
        <StatCard
          label="Approved on"
          value={partner?.approved_at ? formatDate(partner.approved_at) : "—"}
        />
      </div>

      <SectionCard
        title="Centre details"
        description="Changing these details updates the primary centre on your account."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Business name"
            htmlFor="prof-business"
            required
            error={fieldErrors.business_name?.[0]}
          >
            <Input
              id="prof-business"
              value={form.business_name}
              onChange={(e) => setForm({ ...form, business_name: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Owner name" htmlFor="prof-owner" error={fieldErrors.owner_name?.[0]}>
            <Input
              id="prof-owner"
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Mobile" htmlFor="prof-mobile" required error={fieldErrors.mobile?.[0]}>
            <Input
              id="prof-mobile"
              type="tel"
              inputMode="numeric"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field
            label="Alternate mobile"
            htmlFor="prof-alt-mobile"
            error={fieldErrors.alternate_mobile?.[0]}
          >
            <Input
              id="prof-alt-mobile"
              type="tel"
              inputMode="numeric"
              value={form.alternate_mobile}
              onChange={(e) => setForm({ ...form, alternate_mobile: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Email" htmlFor="prof-email" error={fieldErrors.email?.[0]}>
            <Input
              id="prof-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Centre type" htmlFor="prof-type" error={fieldErrors.centre_type?.[0]}>
            <Input
              id="prof-type"
              value={form.centre_type}
              onChange={(e) => setForm({ ...form, centre_type: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="State" htmlFor="prof-state" error={fieldErrors.state?.[0]}>
            <Input
              id="prof-state"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="District" htmlFor="prof-district" error={fieldErrors.district?.[0]}>
            <Input
              id="prof-district"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="PIN code" htmlFor="prof-pincode" error={fieldErrors.pincode?.[0]}>
            <Input
              id="prof-pincode"
              inputMode="numeric"
              value={form.pincode}
              onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <div className="sm:col-span-2">
            <Field label="Address" htmlFor="prof-address" error={fieldErrors.address?.[0]}>
              <Textarea
                id="prof-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="min-h-20 text-base"
              />
            </Field>
          </div>

          <Field label="Latitude" htmlFor="prof-lat" error={fieldErrors.latitude?.[0]}>
            <Input
              id="prof-lat"
              inputMode="decimal"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field label="Longitude" htmlFor="prof-lng" error={fieldErrors.longitude?.[0]}>
            <Input
              id="prof-lng"
              inputMode="decimal"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="h-11 text-base"
            />
          </Field>
        </div>

        {formError ? <InlineError message={formError} /> : null}

        <div className="mt-4 flex justify-end">
          <Button onClick={() => void save()} disabled={saving || profile.loading}>
            <Save className="size-4" aria-hidden />
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </SectionCard>

      {centre ? (
        <SectionCard title="Registered centre" description="The centre record created for your account.">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Name</dt>
              <dd className="font-medium">{centre.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Type</dt>
              <dd className="font-medium">{centre.type ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Seats</dt>
              <dd className="font-medium">{centre.seats ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Location</dt>
              <dd className="font-medium">
                {[centre.district, centre.state].filter(Boolean).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">PIN code</dt>
              <dd className="font-medium">{centre.pincode ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Primary centre</dt>
              <dd className="font-medium">{centre.is_primary ? "Yes" : "No"}</dd>
            </div>
          </dl>
        </SectionCard>
      ) : null}

      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Changes to your centre details may be reviewed by the admin team before they take
          effect on new applications.
        </CardContent>
      </Card>
    </div>
  );
}
