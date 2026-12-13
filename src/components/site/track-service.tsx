"use client";

import * as React from "react";
import { toast } from "sonner";
import { CircleCheckIcon, CircleDotIcon, PackageSearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiRequestError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ErrorState } from "@/components/site/site-feedback";
import {
  type TrackResult,
  type TrackStatusEvent,
} from "@/components/site/public-api";

function extractTimeline(payload: TrackResult | null): TrackStatusEvent[] {
  if (!payload) return [];
  const candidates = [payload.timeline, payload.status_history, payload.history, payload.events];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length > 0) return candidate;
  }
  return [];
}

function normaliseEvent(event: TrackStatusEvent): {
  title: string;
  note?: string | null;
  at?: string | null;
} {
  return {
    title: event.label ?? event.title ?? event.status ?? "Status updated",
    note: event.remarks ?? event.note ?? null,
    at: event.created_at ?? event.updated_at ?? null,
  };
}

export function TrackServiceForm() {
  const [applicationCode, setApplicationCode] = React.useState("");
  const [mobile, setMobile] = React.useState("");
  const [errors, setErrors] = React.useState<{ application_code?: string; mobile?: string }>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<TrackResult | null>(null);
  const [searched, setSearched] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: { application_code?: string; mobile?: string } = {};
    if (!applicationCode.trim()) {
      next.application_code = "Application code is required.";
    }
    if (!mobile.trim()) {
      next.mobile = "Mobile number is required.";
    } else if (!/^[6-9]\d{9}$/.test(mobile.replace(/\s|-/g, ""))) {
      next.mobile = "Enter the 10-digit mobile number used for the application.";
    }
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api<TrackResult>("/public/track", {
        method: "POST",
        auth: false,
        body: {
          application_code: applicationCode.trim(),
          mobile: mobile.replace(/\s|-/g, ""),
        },
      });
      setResult(data);
      setSearched(true);
      toast.success("Application found. Here is the latest status.");
    } catch (error) {
      setResult(null);
      setSearched(true);
      if (error instanceof ApiRequestError) {
        const message =
          error.status === 404 || error.status === 422
            ? "We could not find an application with that code and mobile number. Please check and try again."
            : error.message;
        setFormError(message);
        toast.error(message);
      } else {
        const message = "Something went wrong while tracking. Please try again.";
        setFormError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const timeline = extractTimeline(result);

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <Card className="border-border shadow-sm lg:col-span-5">
        <CardContent className="p-6">
          <h2 className="text-lg font-semibold">Track your application</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the application code you received and the mobile number used to apply.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {formError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="application_code">
                Application code<span className="ml-0.5 text-destructive">*</span>
              </Label>
              <Input
                id="application_code"
                name="application_code"
                value={applicationCode}
                onChange={(event) => setApplicationCode(event.target.value)}
                placeholder="e.g. SS-2024-000123"
                autoComplete="off"
                aria-invalid={Boolean(errors.application_code)}
                aria-describedby={errors.application_code ? "application_code-error" : undefined}
                className="h-11 text-base"
              />
              {errors.application_code ? (
                <p id="application_code-error" role="alert" className="text-xs font-medium text-destructive">
                  {errors.application_code}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">
                Mobile number<span className="ml-0.5 text-destructive">*</span>
              </Label>
              <Input
                id="mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                value={mobile}
                onChange={(event) => setMobile(event.target.value)}
                placeholder="10-digit mobile number"
                autoComplete="tel"
                aria-invalid={Boolean(errors.mobile)}
                aria-describedby={errors.mobile ? "mobile-error" : undefined}
                className="h-11 text-base"
              />
              {errors.mobile ? (
                <p id="mobile-error" role="alert" className="text-xs font-medium text-destructive">
                  {errors.mobile}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
            >
              {submitting ? (
                <>
                  <span
                    aria-hidden="true"
                    className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                  Tracking…
                </>
              ) : (
                "Track Application"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-7">
        {!searched ? (
          <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card p-8 text-center">
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <PackageSearchIcon className="size-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold">No application tracked yet</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Enter your application code and mobile number to see the current status and
              full history.
            </p>
          </div>
        ) : result ? (
          <div className="space-y-5">
            <Card className="border-border shadow-sm">
              <CardContent className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Application
                    </p>
                    <p className="text-lg font-semibold">
                      {result.application_code ?? applicationCode}
                    </p>
                  </div>
                  {result.status ?? result.current_status ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-surface px-3 py-1 text-sm font-medium text-brand-navy">
                      <CircleDotIcon className="size-4" aria-hidden="true" />
                      {result.status ?? result.current_status}
                    </span>
                  ) : null}
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  {result.service ?? result.service_name ? (
                    <div>
                      <dt className="text-muted-foreground">Service</dt>
                      <dd className="font-medium">{result.service ?? result.service_name}</dd>
                    </div>
                  ) : null}
                  {result.partner ?? result.partner_name ? (
                    <div>
                      <dt className="text-muted-foreground">Service centre</dt>
                      <dd className="font-medium">{result.partner ?? result.partner_name}</dd>
                    </div>
                  ) : null}
                  {result.applied_at ?? result.created_at ? (
                    <div>
                      <dt className="text-muted-foreground">Applied on</dt>
                      <dd className="font-medium">{formatDateTime(result.applied_at ?? result.created_at)}</dd>
                    </div>
                  ) : null}
                  {result.updated_at ? (
                    <div>
                      <dt className="text-muted-foreground">Last updated</dt>
                      <dd className="font-medium">{formatDateTime(result.updated_at)}</dd>
                    </div>
                  ) : null}
                </dl>
              </CardContent>
            </Card>

            <Card className="border-border shadow-sm">
              <CardContent className="p-6">
                <h3 className="text-base font-semibold">Status history</h3>
                {timeline.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No status updates have been recorded for this application yet.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-4">
                    {timeline.map((event, index) => {
                      const item = normaliseEvent(event);
                      return (
                        <li key={`${item.title}-${index}`} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <span
                              className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand-blue"
                              aria-hidden="true"
                            >
                              <CircleCheckIcon className="size-4" />
                            </span>
                            {index < timeline.length - 1 ? (
                              <span className="mt-1 w-px flex-1 bg-border" aria-hidden="true" />
                            ) : null}
                          </div>
                          <div className="pb-1">
                            <p className="text-sm font-medium">{item.title}</p>
                            {item.note ? (
                              <p className="text-sm text-muted-foreground">{item.note}</p>
                            ) : null}
                            {item.at ? (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {formatDateTime(item.at)}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <ErrorState message={formError ?? "We could not find that application."} />
        )}
      </div>
    </div>
  );
}
