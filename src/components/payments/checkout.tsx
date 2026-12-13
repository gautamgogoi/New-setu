"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  Loader2Icon,
  QrCodeIcon,
  ShieldCheckIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { api, ApiRequestError } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

export type UpiCheckoutPayload = {
  order_no: string;
  reference_no: string;
  status: string;
  purpose: string;
  amount: string;
  currency: string;
  customer_name?: string | null;
  customer_mobile?: string | null;
  description?: string | null;
  merchant_name: string;
  upi_vpa: string;
  upi_uri?: string | null;
  qr_svg?: string | null;
  expires_at?: string | null;
  instructions?: string | null;
  allow_utr_submission: boolean;
  utr?: string | null;
  receipt_no?: string | null;
  paid_at?: string | null;
  wallet_transaction_no?: string | null;
  is_expired?: boolean;
};

const PENDING_STATUSES = ["CREATED", "PENDING", "VERIFYING"];

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function splitInstructions(instructions?: string | null): string[] {
  if (!instructions) return [];
  return instructions
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function useCountdown(expiresAt?: string | null, expired?: boolean) {
  const [seconds, setSeconds] = React.useState<number>(0);

  React.useEffect(() => {
    if (!expiresAt) {
      void Promise.resolve().then(() => setSeconds(0));
      return;
    }
    const target = new Date(expiresAt).getTime();
    if (Number.isNaN(target)) {
      void Promise.resolve().then(() => setSeconds(0));
      return;
    }
    const tick = () => setSeconds(Math.max(0, Math.floor((target - Date.now()) / 1000)));
    void Promise.resolve().then(tick);
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const remaining = expired ? 0 : seconds;
  const minutes = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return {
    remaining,
    label: `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    isExpired: expired || (Boolean(expiresAt) && remaining <= 0),
  };
}

export function UpiCheckout({ token }: { token: string }) {
  const [data, setData] = React.useState<UpiCheckoutPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [utr, setUtr] = React.useState("");
  const [utrError, setUtrError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const result = await api<{ data: UpiCheckoutPayload }>(
        `/upi/checkout/${encodeURIComponent(token)}`,
        { auth: false },
      );
      setData(result.data);
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof ApiRequestError
          ? error.message
          : "We could not load this payment link. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const status = (data?.status ?? "CREATED").toUpperCase();
  const isPaid = status === "PAID";
  const isPending = PENDING_STATUSES.includes(status);
  const countdown = useCountdown(data?.expires_at, data?.is_expired);

  // Poll while the order is still open so the customer sees the confirmation
  // as soon as the payment is independently verified.
  React.useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [isPending, load]);

  const copyUpiId = async () => {
    if (!data?.upi_vpa) return;
    try {
      await navigator.clipboard.writeText(data.upi_vpa);
      setCopied(true);
      toast.success("UPI ID copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy the UPI ID manually.");
    }
  };

  const downloadQr = () => {
    if (!data?.qr_svg) return;
    const blob = new Blob([data.qr_svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `setuserve-${data.order_no}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const openUpiApp = () => {
    if (!data?.upi_uri) return;
    window.location.href = data.upi_uri;
  };

  const submitUtr = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = utr.trim().toUpperCase();

    if (!value) {
      setUtrError("Enter the UTR or transaction reference from your UPI app.");
      return;
    }

    if (!/^[A-Z0-9]{6,32}$/.test(value)) {
      setUtrError("A UTR is 6 to 32 letters or digits, with no spaces or symbols.");
      return;
    }

    setUtrError(null);
    setSubmitting(true);

    try {
      const result = await api<{ data: { status: string; matched: boolean } }>(
        `/upi/checkout/${encodeURIComponent(token)}/utr`,
        { method: "POST", auth: false, body: { utr: value } },
      );
      setSubmitted(true);
      if (result.data.matched) {
        toast.success("Payment verified. Thank you!");
      } else {
        toast.success("UTR submitted. We are verifying it against our bank records.");
      }
      await load();
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.message
          : "We could not submit your reference. Please try again.";
      setUtrError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2Icon className="size-6 animate-spin" aria-hidden />
          <p className="text-sm">Loading your payment details…</p>
        </div>
      </main>
    );
  }

  if (loadError || !data) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <TriangleAlertIcon className="size-8 text-destructive" aria-hidden />
        <h1 className="text-xl font-semibold">This payment link is not available</h1>
        <p className="text-sm text-muted-foreground">
          {loadError ?? "The link may have expired. Please request a new payment link."}
        </p>
        <Button variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </main>
    );
  }

  const steps = splitInstructions(data.instructions);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/setuserve-mark.png" alt="" width={36} height={36} className="size-9" />
          <div>
            <p className="text-sm font-semibold text-brand-navy">SetuServe</p>
            <p className="text-xs text-muted-foreground">Secure UPI payment</p>
          </div>
        </div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            isPaid
              ? "bg-emerald-50 text-emerald-700"
              : countdown.isExpired
                ? "bg-red-50 text-red-700"
                : "bg-amber-50 text-amber-700"
          }`}
        >
          {isPaid ? (
            <CircleCheckIcon className="size-3.5" aria-hidden />
          ) : countdown.isExpired ? (
            <TriangleAlertIcon className="size-3.5" aria-hidden />
          ) : (
            <ClockIcon className="size-3.5" aria-hidden />
          )}
          {isPaid ? "Paid" : countdown.isExpired ? "Expired" : `Expires in ${countdown.label}`}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Amount payable
                </p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-navy">
                  {formatINR(data.amount)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {data.description || "Payment to SetuServe"}
                </p>
              </div>
              <dl className="text-sm">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Order ID
                </dt>
                <dd className="font-medium">{data.order_no}</dd>
                <dt className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                  Reference
                </dt>
                <dd className="font-medium">{data.reference_no}</dd>
                {data.customer_name ? (
                  <>
                    <dt className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                      Customer
                    </dt>
                    <dd className="font-medium">{data.customer_name}</dd>
                  </>
                ) : null}
              </dl>
            </div>

            <Separator className="my-5" />

            {isPaid ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex items-start gap-3">
                  <CircleCheckIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-emerald-900">Payment verified</p>
                    <p className="text-emerald-800">
                      We received {formatINR(data.amount)} for order {data.order_no}.
                    </p>
                    {data.receipt_no ? (
                      <p className="text-emerald-800">Receipt: {data.receipt_no}</p>
                    ) : null}
                    {data.paid_at ? (
                      <p className="text-emerald-800">
                        Verified on {new Date(data.paid_at).toLocaleString("en-IN")}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : countdown.isExpired ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                <p className="font-semibold">This payment link has expired</p>
                <p className="mt-1">
                  If you already paid, submit your UTR below — we will still verify it against
                  our bank records.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                  <div className="rounded-xl border bg-white p-3">
                    {data.qr_svg ? (
                      // The SVG is generated server-side by our own QR service.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={svgDataUri(data.qr_svg)}
                        alt={`UPI QR code for order ${data.order_no}`}
                        width={220}
                        height={220}
                        className="size-52 sm:size-56"
                      />
                    ) : (
                      <div className="flex size-52 flex-col items-center justify-center gap-2 text-muted-foreground sm:size-56">
                        <QrCodeIcon className="size-8" aria-hidden />
                        <p className="text-xs">QR unavailable</p>
                      </div>
                    )}
                  </div>

                  <div className="w-full flex-1 space-y-4">
                    <div>
                      <Label htmlFor="upi-id">UPI ID</Label>
                      <div className="mt-2 flex gap-2">
                        <Input
                          id="upi-id"
                          readOnly
                          value={data.upi_vpa}
                          className="h-11 text-base"
                          aria-describedby="upi-id-hint"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 shrink-0"
                          onClick={() => void copyUpiId()}
                          aria-label="Copy UPI ID"
                        >
                          {copied ? (
                            <CircleCheckIcon className="size-4 text-emerald-600" aria-hidden />
                          ) : (
                            <CopyIcon className="size-4" aria-hidden />
                          )}
                          <span className="sr-only sm:not-sr-only">Copy</span>
                        </Button>
                      </div>
                      <p id="upi-id-hint" className="mt-1 text-xs text-muted-foreground">
                        Paying to {data.merchant_name}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={openUpiApp}
                        disabled={!data.upi_uri}
                        className="min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
                      >
                        <ExternalLinkIcon className="size-4" aria-hidden />
                        Open UPI app
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={downloadQr}
                        disabled={!data.qr_svg}
                        className="min-h-11"
                      >
                        <DownloadIcon className="size-4" aria-hidden />
                        Download QR
                      </Button>
                    </div>

                    {steps.length > 0 ? (
                      <ol className="space-y-1.5 text-sm text-muted-foreground">
                        {steps.map((step, index) => (
                          <li key={index} className="flex gap-2">
                            <span className="font-medium text-foreground">{index + 1}.</span>
                            <span>{step.replace(/^\d+[.)]\s*/, "")}</span>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                </div>
              </>
            )}

            {data.allow_utr_submission && !isPaid ? (
              <>
                <Separator className="my-5" />
                <form onSubmit={submitUtr} noValidate className="space-y-3">
                  <Label htmlFor="utr">
                    UTR / transaction reference
                    <span className="ml-0.5 text-destructive">*</span>
                  </Label>
                  <Input
                    id="utr"
                    name="utr"
                    value={utr}
                    onChange={(event) => {
                      setUtr(event.target.value.toUpperCase());
                      if (utrError) setUtrError(null);
                    }}
                    placeholder="e.g. 425678901234"
                    autoComplete="off"
                    inputMode="text"
                    maxLength={32}
                    aria-invalid={Boolean(utrError)}
                    aria-describedby={utrError ? "utr-error" : "utr-hint"}
                    className="h-11 text-base uppercase"
                  />
                  {utrError ? (
                    <p id="utr-error" role="alert" className="text-sm font-medium text-destructive">
                      {utrError}
                    </p>
                  ) : (
                    <p id="utr-hint" className="text-xs text-muted-foreground">
                      Your reference is checked against our bank statement. It is not a proof of
                      payment on its own.
                    </p>
                  )}
                  {submitted && !utrError ? (
                    <p className="flex items-start gap-1.5 text-sm text-emerald-700">
                      <CircleDashedIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                      Reference received. We will confirm once it is matched to a bank credit.
                    </p>
                  ) : null}
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="min-h-11 w-full sm:w-auto"
                  >
                    {submitting ? (
                      <>
                        <Loader2Icon className="size-4 animate-spin" aria-hidden />
                        Submitting…
                      </>
                    ) : (
                      "Submit reference"
                    )}
                  </Button>
                </form>
              </>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardContent className="p-5">
              <h2 className="text-sm font-semibold">Payment status</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="font-medium">{status.replace(/_/g, " ")}</dd>
                </div>
                {data.utr ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Your reference</dt>
                    <dd className="font-medium">{data.utr}</dd>
                  </div>
                ) : null}
                {data.wallet_transaction_no ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Credit reference</dt>
                    <dd className="font-medium">{data.wallet_transaction_no}</dd>
                  </div>
                ) : null}
                {data.expires_at ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Expires</dt>
                    <dd className="font-medium">
                      {new Date(data.expires_at).toLocaleString("en-IN")}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheckIcon className="size-4 text-brand-blue" aria-hidden />
                How verification works
              </h2>
              <Textarea
                readOnly
                value={`A payment is confirmed only after we independently match it against a bank statement credit. Scanning the QR, sending a UTR or sharing a screenshot does not mark the order as paid. Once matched, the wallet is credited exactly once and a receipt is issued.`}
                className="mt-3 min-h-28 resize-none text-sm text-muted-foreground"
                aria-label="Verification policy"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
