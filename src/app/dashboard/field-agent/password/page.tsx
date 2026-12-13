"use client";

import * as React from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";

import { fa } from "@/components/dashboard/field-agent-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, InlineError, PageHeader } from "@/components/dashboard/shared";

const MIN_LENGTH = 8;

export default function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const mismatch = confirmation.length > 0 && password !== confirmation;
  const tooShort = password.length > 0 && password.length < MIN_LENGTH;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (tooShort) {
      setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (mismatch) {
      setError("The new password and its confirmation do not match.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await fa.changePassword({
        current_password: currentPassword,
        password,
        password_confirmation: confirmation,
      });
      toast.success("Password updated");
      setCurrentPassword("");
      setPassword("");
      setConfirmation("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update your password.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Change password"
        description="Use a password you do not use anywhere else. You will stay signed in on this device."
      />

      <Card className="max-w-xl">
        <CardHeader className="px-4 sm:px-6">
          <CardTitle className="flex items-center gap-2 text-base">
            <LockKeyhole className="size-4" aria-hidden />
            Update your password
          </CardTitle>
          <CardDescription>
            Minimum {MIN_LENGTH} characters. A mix of letters, numbers and symbols is recommended.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Current password" htmlFor="fa-current-password" required>
              <Input
                id="fa-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>

            <Field
              label="New password"
              htmlFor="fa-new-password"
              required
              error={tooShort ? `Must be at least ${MIN_LENGTH} characters.` : undefined}
              hint={`At least ${MIN_LENGTH} characters.`}
            >
              <Input
                id="fa-new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>

            <Field
              label="Confirm new password"
              htmlFor="fa-confirm-password"
              required
              error={mismatch ? "Passwords do not match." : undefined}
            >
              <Input
                id="fa-confirm-password"
                type="password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="new-password"
              />
            </Field>

            <InlineError message={error} />

            <Button type="submit" disabled={pending}>
              {pending ? "Updating…" : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
