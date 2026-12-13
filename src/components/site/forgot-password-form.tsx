"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";

import { requestPasswordReset } from "@/lib/password-reset";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

function validateIdentifier(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your registered email address or mobile number.";
  if (EMAIL_RE.test(trimmed)) return undefined;
  if (MOBILE_RE.test(trimmed.replace(/[\s-]/g, ""))) return undefined;
  return "Enter a valid email address or 10-digit mobile number.";
}

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [devLink, setDevLink] = React.useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationError = validateIdentifier(identifier);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await requestPasswordReset(identifier);
      setMessage(result.message);
      setDevLink(result.reset_url ?? null);
      setSent(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not send the reset link. Please try again in a moment.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <Card className="border-border shadow-sm">
        <CardContent className="p-6 sm:p-8">
          <div className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <MailCheck className="size-5" aria-hidden />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Check your inbox</h1>
          <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            The link expires in 60 minutes. If it does not arrive, check your spam folder or request
            another one.
          </p>

          {devLink ? (
            <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-medium">Development mode</p>
              <p className="mt-1">
                Email delivery is not configured in this environment. Use this link to continue:
              </p>
              <Link
                href={devLink}
                className="mt-2 inline-block break-all font-medium underline underline-offset-4"
              >
                {devLink}
              </Link>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90">
              <Link href="/login">Back to sign in</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setSent(false);
                setDevLink(null);
                setMessage(null);
              }}
            >
              Send another link
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">Forgot your password?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter the email address or mobile number you registered with. We will send you a link to
          choose a new password.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="forgot-identifier">
              Email address or mobile number
              <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="forgot-identifier"
              name="identifier"
              value={identifier}
              onChange={(event) => {
                setIdentifier(event.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "forgot-identifier-error" : undefined}
              className="h-11 text-base"
            />
            {error ? (
              <p
                id="forgot-identifier-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {error}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
          >
            {submitting ? "Sending…" : "Send reset link"}
          </Button>
        </form>

        <Link
          href="/login"
          className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand-blue underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to sign in
        </Link>
      </CardContent>
    </Card>
  );
}
