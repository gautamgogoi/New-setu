"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { partnerPortal } from "@/components/dashboard/partner-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Field,
  InlineError,
  PageHeader,
  SectionCard,
  useAction,
} from "@/components/dashboard/shared";
import { ApiRequestError } from "@/lib/api";

type FormState = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

const EMPTY: FormState = {
  current_password: "",
  password: "",
  password_confirmation: "",
};

export default function PartnerPasswordPage() {
  const [form, setForm] = React.useState<FormState>(EMPTY);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const action = useAction();

  const save = async () => {
    setFormError(null);
    setFieldErrors({});

    try {
      await action.run(
        () =>
          partnerPortal.changePassword({
            current_password: form.current_password,
            password: form.password,
            password_confirmation: form.password_confirmation,
          }),
        { success: "Your password has been updated" },
      );
      setForm(EMPTY);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFieldErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : "Could not change your password.");
      }
    }
  };

  const mismatch =
    form.password_confirmation.length > 0 && form.password !== form.password_confirmation;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Change Password"
        description="Use a password you do not use for any other service. Minimum eight characters."
      />

      <SectionCard
        title="Set a new password"
        description="You stay signed in on this device after the change."
      >
        <div className="grid max-w-xl grid-cols-1 gap-4">
          <Field
            label="Current password"
            htmlFor="current-password"
            required
            error={fieldErrors.current_password?.[0]}
          >
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={form.current_password}
              onChange={(e) => setForm({ ...form, current_password: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field
            label="New password"
            htmlFor="new-password"
            required
            hint="At least 8 characters."
            error={fieldErrors.password?.[0]}
          >
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          <Field
            label="Confirm new password"
            htmlFor="confirm-password"
            required
            error={
              mismatch
                ? "The two passwords do not match."
                : (fieldErrors.password_confirmation?.[0] ?? undefined)
            }
          >
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={form.password_confirmation}
              onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
              className="h-11 text-base"
            />
          </Field>

          {formError ? <InlineError message={formError} /> : null}

          <div>
            <Button
              onClick={() => void save()}
              disabled={
                action.pending ||
                !form.current_password ||
                !form.password ||
                !form.password_confirmation ||
                mismatch
              }
            >
              <KeyRound className="size-4" aria-hidden />
              {action.pending ? "Updating…" : "Update password"}
            </Button>
          </div>
        </div>
      </SectionCard>

      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          After changing your password, sign out on any other device that shares this account.
        </CardContent>
      </Card>
    </div>
  );
}
