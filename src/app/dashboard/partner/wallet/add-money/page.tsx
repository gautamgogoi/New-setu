"use client";

import * as React from "react";
import Link from "next/link";
import { Info, Loader2, WalletCards } from "lucide-react";
import { toast } from "sonner";

import { createUpiOrder } from "@/components/dashboard/partner-api";
import type { PartnerUpiOrder } from "@/components/dashboard/partner-types";
import { UpiQrCard } from "@/components/dashboard/partner-upi-qr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorBanner, Field, InlineError, PageHeader } from "@/components/dashboard/shared";

const MIN_AMOUNT = 10;
const MAX_AMOUNT = 500000;

export default function PartnerAddMoneyPage() {
  const [amount, setAmount] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [order, setOrder] = React.useState<PartnerUpiOrder | null>(null);

  const amountError = React.useMemo(() => {
    const value = Number(amount);
    if (!amount.trim()) return undefined;
    if (!Number.isFinite(value) || value <= 0) return "Enter a valid amount.";
    if (value < MIN_AMOUNT) return `The minimum recharge amount is ₹${MIN_AMOUNT}.`;
    if (value > MAX_AMOUNT) return `The maximum recharge amount is ₹${MAX_AMOUNT}.`;
    return undefined;
  }, [amount]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const value = Number(amount);

    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount to recharge your wallet.");
      return;
    }
    if (value < MIN_AMOUNT || value > MAX_AMOUNT) {
      setError(`Enter an amount between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT}.`);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await createUpiOrder({
        purpose: "wallet_recharge",
        amount: value,
        description: "SetuServe Main Wallet recharge",
      });
      setOrder(result.data);
      toast.success("Payment QR generated");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not create the payment QR. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  };

  const reset = () => {
    setOrder(null);
    setAmount("");
    setReference("");
    setError(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add money to your wallet"
        description="Pay by UPI using the QR below. The wallet is credited only after the payment is independently verified against our bank records."
      />

      {error ? <ErrorBanner message={error} /> : null}

      {order ? (
        <div className="space-y-4">
          <UpiQrCard order={order} />

          <Alert>
            <Info className="size-4" aria-hidden />
            <AlertTitle>What happens next</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>
                Scan the QR with any UPI app and pay the exact amount shown. Keep the UTR or
                transaction reference — you will need it if the payment is not matched automatically.
              </p>
              <p>
                The wallet is credited once we match the credit in our bank statement. Share the
                payment link with the customer if they are paying from their own phone.
              </p>
            </AlertDescription>
          </Alert>

          {order.checkout_path ? (
            <Card>
              <CardContent className="flex flex-col gap-3 p-5">
                <p className="text-sm font-medium">Share the payment link</p>
                <p className="text-sm text-muted-foreground">
                  This link opens the same QR on the customer&rsquo;s device.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild className="min-h-11">
                    <Link href={order.checkout_path} target="_blank" rel="noreferrer">
                      <WalletCards className="size-4" aria-hidden />
                      Open payment page
                    </Link>
                  </Button>
                  <Button type="button" variant="outline" className="min-h-11" onClick={reset}>
                    Create another QR
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : (
        <Card className="max-w-xl">
          <CardContent className="p-5 sm:p-6">
            <h2 className="text-base font-semibold">Create a payment QR</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A unique QR with the exact amount is generated for every recharge.
            </p>

            <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
              <Field
                label="Amount (INR)"
                htmlFor="add-money-amount"
                required
                error={amountError}
                hint={`Between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT}.`}
              >
                <Input
                  id="add-money-amount"
                  type="number"
                  inputMode="numeric"
                  min={MIN_AMOUNT}
                  max={MAX_AMOUNT}
                  step="1"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="500"
                  className="h-11 text-base"
                />
              </Field>

              <Field
                label="Payment reference (optional)"
                htmlFor="add-money-reference"
                hint="A note that helps you identify this payment later."
              >
                <Input
                  id="add-money-reference"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="e.g. Top-up for August"
                  maxLength={120}
                  className="h-11 text-base"
                />
              </Field>

              <InlineError message={error} />

              <Button type="submit" disabled={pending} className="min-h-11 w-full sm:w-auto">
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Generating QR…
                  </>
                ) : (
                  "Generate payment QR"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
