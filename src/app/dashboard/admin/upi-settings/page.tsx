"use client";

import * as React from "react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  PageHeader,
  SectionCard,
  useResource,
} from "@/components/dashboard/shared";

type SettingField = {
  key: string;
  canonical_key: string;
  label: string;
  type: "string" | "text" | "decimal" | "integer" | "boolean";
  is_secret: boolean;
  is_public: boolean;
  value: string | number | boolean | null;
  configured: boolean;
};

type SettingsPayload = {
  fields: SettingField[];
  merchant_qr_url: string | null;
  merchant_qr_name: string | null;
  is_configured: boolean;
  is_enabled: boolean;
};

export default function UpiSettingsPage() {
  const settings = useResource<{ data: SettingsPayload }>("/upi/settings");

  const [values, setValues] = React.useState<Record<string, string>>({});
  const [qrFile, setQrFile] = React.useState<File | null>(null);
  const [removeQr, setRemoveQr] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      if (!settings.data || loaded) return;
      const next: Record<string, string> = {};
      for (const field of settings.data.data.fields) {
        if (field.is_secret) continue;
        next[field.key] = field.value === null || field.value === undefined ? "" : String(field.value);
      }
      setValues(next);
      setLoaded(true);
    });
  }, [settings.data, loaded]);

  const fieldByKey = React.useMemo(() => {
    const map: Record<string, SettingField> = {};
    for (const field of settings.data?.data.fields ?? []) map[field.key] = field;
    return map;
  }, [settings.data]);

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = new FormData();
      for (const [key, value] of Object.entries(values)) {
        const field = fieldByKey[key];
        if (!field) continue;
        if (field.type === "boolean") {
          payload.append(key, value === "1" ? "1" : "0");
          continue;
        }
        payload.append(key, value);
      }
      if (qrFile) payload.append("merchant_qr", qrFile);
      if (removeQr) payload.append("remove_merchant_qr", "1");

      // Multipart bodies are sent with a POST and a method override because
      // the PHP runtime drops multipart fields on a real PUT.
      payload.append("_method", "PUT");

      const result = await api<{ message?: string }>("/upi/settings", {
        method: "POST",
        formData: payload,
      });
      toast.success(result?.message ?? "UPI settings updated");
      setQrFile(null);
      setRemoveQr(false);
      await settings.reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the settings";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (field: SettingField) => {
    const id = `upi-${field.key}`;
    const value = values[field.key] ?? "";

    if (field.type === "boolean") {
      return (
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="checkbox"
            checked={value === "1"}
            onChange={(e) => setValue(field.key, e.target.checked ? "1" : "0")}
            className="size-5 rounded border border-input"
          />
          <Label htmlFor={id} className="font-normal">
            {value === "1" ? "Enabled" : "Disabled"}
          </Label>
        </div>
      );
    }

    if (field.type === "text") {
      return (
        <Textarea
          id={id}
          value={value}
          onChange={(e) => setValue(field.key, e.target.value)}
          className="min-h-32 text-base"
        />
      );
    }

    return (
      <Input
        id={id}
        type={field.type === "integer" ? "number" : field.type === "decimal" ? "text" : "text"}
        inputMode={field.type === "decimal" ? "decimal" : undefined}
        value={value}
        onChange={(e) => setValue(field.key, e.target.value)}
        className="h-11 text-base"
      />
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="UPI collection settings"
        description="Configure the merchant UPI identity used for every dynamic payment QR. No payment gateway credentials are stored here."
      />

      {settings.loading ? (
        <LoadingBlock label="Loading settings…" />
      ) : settings.error ? (
        <ErrorBanner message={settings.error} onRetry={() => void settings.reload()} />
      ) : (
        <>
          {error ? <ErrorBanner message={error} /> : null}

          <SectionCard
            title="Merchant identity"
            description="These details appear on every order QR and in the customer checkout."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {["merchant_vpa", "merchant_name", "description"].map((key) => {
                const field = fieldByKey[key];
                if (!field) return null;
                return (
                  <Field key={key} label={field.label} htmlFor={`upi-${key}`} required={key === "merchant_vpa"}>
                    {renderInput(field)}
                  </Field>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Amounts and expiry"
            description="Limits applied to every collection order."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label={fieldByKey.is_enabled?.label ?? "Enable UPI QR payments"}
                htmlFor="upi-is_enabled"
              >
                {fieldByKey.is_enabled ? renderInput(fieldByKey.is_enabled) : null}
              </Field>
              {["minimum_amount", "maximum_amount", "expiry_minutes", "reconciliation_window_days"].map(
                (key) => {
                  const field = fieldByKey[key];
                  if (!field) return null;
                  return (
                    <Field key={key} label={field.label} htmlFor={`upi-${key}`}>
                      {renderInput(field)}
                    </Field>
                  );
                },
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Merchant QR code"
            description="Optional. Upload the QR image already registered with your bank."
          >
            <div className="flex flex-col gap-3">
              {settings.data?.data.merchant_qr_name ? (
                <p className="text-sm text-muted-foreground">
                  Current file: {settings.data.data.merchant_qr_name}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">No merchant QR image uploaded.</p>
              )}
              <Field label="Upload QR image" htmlFor="upi-qr">
                <Input
                  id="upi-qr"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    setQrFile(e.target.files?.[0] ?? null);
                    setRemoveQr(false);
                  }}
                  className="h-11 text-base"
                />
              </Field>
              {settings.data?.data.merchant_qr_name ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={removeQr}
                    onChange={(e) => setRemoveQr(e.target.checked)}
                    className="size-5 rounded border border-input"
                  />
                  Remove the current QR image when saving
                </label>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            title="Customer instructions"
            description="Shown on the checkout page next to the payment QR."
          >
            <div className="grid grid-cols-1 gap-4">
              {["instructions"].map((key) => {
                const field = fieldByKey[key];
                if (!field) return null;
                return (
                  <Field key={key} label={field.label} htmlFor={`upi-${key}`}>
                    {renderInput(field)}
                  </Field>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Authorised notification feed"
            description="Secrets are never displayed. Leave a secret blank to keep the current value."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {["notification_feed_token", "notification_feed_secret"].map((key) => {
                const field = fieldByKey[key];
                if (!field) return null;
                return (
                  <Field
                    key={key}
                    label={field.label}
                    htmlFor={`upi-${key}`}
                    hint={field.configured ? "A value is already configured." : "Not configured yet."}
                  >
                    <Input
                      id={`upi-${key}`}
                      type="password"
                      autoComplete="new-password"
                      value={values[field.key] ?? ""}
                      onChange={(e) => setValue(field.key, e.target.value)}
                      placeholder="Leave blank to keep the current value"
                      className="h-11 text-base"
                    />
                  </Field>
                );
              })}
              {["allow_customer_utr"].map((key) => {
                const field = fieldByKey[key];
                if (!field) return null;
                return (
                  <Field key={key} label={field.label} htmlFor={`upi-${key}`}>
                    {renderInput(field)}
                  </Field>
                );
              })}
            </div>
          </SectionCard>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {error ? <InlineError message={error} /> : null}
            <Button variant="outline" onClick={() => void settings.reload()} disabled={saving}>
              Reset
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
