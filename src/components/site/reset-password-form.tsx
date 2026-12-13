"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleAlert, KeyRound, Loader2 } from "lucide-react";

import { resetPassword, verifyResetToken } from "@/lib/password-reset";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MIN_LENGTH = 8;

function passwordProblem(password: string): string | undefined {
  if (password.length < MIN_LENGTH) {
    return `Your new password must be at least ${MIN_LENGTH} characters.`;
  }
  if (!/[a-zA-Z]/.test(password)) {
    return "Your new password must contain at least one letter.";
  }
  if (!/\d/.test(password)) {
    return "Your new password must contain at least one number.";
  }
  return undefined;
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";

  const [checking, setChecking] = React.useState(true);
  const [linkValid, setLinkValid] = React.useState(false);
  const [linkMessage, setLinkMessage] = React.useState<string | null>(null);

  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (!token || !email) {
        setChecking(false);
        setLinkValid(false);
        setLinkMessage(
          "This reset link is incomplete. Please request a new password reset link.",
        );
        return;
      }

      setChecking(true);

      verifyResetToken(email, token)
        .then((result) => {
          if (!active) return;
          setLinkValid(result.valid);
          setLinkMessage(result.message);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setLinkValid(false);
          setLinkMessage(
            err instanceof Error
              ? err.message
              : "We could not verify this reset link. Please request a new one.",
          );
        })
        .finally(() => {
          if (active) setChecking(false);
        });
    });

    return () => {
      active = false;
    };
  }, [token, email]);

  const mismatch = confirmation.length > 0 && password !== confirmation;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    if (mismatch) {
      setError("The new password and its confirmation do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await resetPassword({
        email,
        token,
        password,
        password_confirmation: confirmation,
      });
      setDone(true);
      setPassword("");
      setConfirmation("");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not update your password. Please request a new link and try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Card className="border-border shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <div className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <KeyRound className="size-5" aria-hidden />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Password updated</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your password has been changed and every other session has been signed out. Sign in
            again with your new password.
          </p>
          <Button
            asChild
            className="mt-6 min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
          >
            <Link href="/login">Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (checking) {
    return (
      <Card className="border-border shadow-sm">
        <CardContent className="flex flex-col items-center gap-3 p-6 text-muted-foreground sm:p-8">
          <Loader2 className="size-6 animate-spin" aria-hidden />
          <p className="text-sm">Checking your reset link…</p>
        </CardContent>
      </Card>
    );
  }

  if (!linkValid) {
    return (
      <Card className="border-border shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <div className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <CircleAlert className="size-5" aria-hidden />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Link not usable</h1>
          <p className="mt-2 text-sm text-muted-foreground">{linkMessage}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              asChild
              className="min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
            >
              <Link href="/forgot-password">Request a new link</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/login">Back to sign in</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You are resetting the password for {email}. Pick something you do not use anywhere else.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="new-password">
              New password
              <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError(null);
              }}
              autoComplete="new-password"
              aria-invalid={Boolean(error)}
              aria-describedby="new-password-hint"
              className="h-11 text-base"
            />
            <p id="new-password-hint" className="text-xs text-muted-foreground">
              At least {MIN_LENGTH} characters, including a letter and a number.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">
              Confirm new password
              <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value);
                if (error) setError(null);
              }}
              autoComplete="new-password"
              aria-invalid={Boolean(mismatch)}
              aria-describedby={mismatch ? "confirm-password-error" : undefined}
              className="h-11 text-base"
            />
            {mismatch ? (
              <p
                id="confirm-password-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                Passwords do not match.
              </p>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
          >
            {submitting ? "Updating…" : "Update password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
