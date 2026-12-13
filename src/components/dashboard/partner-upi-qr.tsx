"use client";

import * as React from "react";
import { CircleCheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon, QrCodeIcon } from "lucide-react";
import { toast } from "sonner";

import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PartnerUpiOrder } from "@/components/dashboard/partner-types";

/**
 * The QR code is rendered by our own backend (BaconQrCode) and delivered as
 * an SVG document. It is inlined as a data URI so no external service is
 * contacted and nothing third party can rewrite the payload.
 */
function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function UpiQrCard({ order }: { order: PartnerUpiOrder }) {
  const [copied, setCopied] = React.useState(false);

  const copyUpiId = async () => {
    if (!order.upi_vpa) return;
    try {
      await navigator.clipboard.writeText(order.upi_vpa);
      setCopied(true);
      toast.success("UPI ID copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy the UPI ID manually.");
    }
  };

  const downloadQr = () => {
    if (!order.qr_svg) return;
    const blob = new Blob([order.qr_svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `setuserve-${order.order_no ?? "payment"}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Amount payable
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-brand-navy">
              {formatINR(order.amount ?? 0)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.description || "Payment to SetuServe"}
            </p>
          </div>
          <dl className="text-sm">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Order ID</dt>
            <dd className="font-medium">{order.order_no ?? "—"}</dd>
            <dt className="mt-2 text-xs uppercase tracking-wide text-muted-foreground">Reference</dt>
            <dd className="font-medium">{order.reference_no ?? "—"}</dd>
          </dl>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="rounded-xl border bg-white p-3">
            {order.qr_svg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={svgDataUri(order.qr_svg)}
                alt={`UPI QR code for order ${order.order_no ?? ""}`}
                width={200}
                height={200}
                className="size-48 sm:size-52"
              />
            ) : (
              <div className="flex size-48 flex-col items-center justify-center gap-2 text-muted-foreground sm:size-52">
                <QrCodeIcon className="size-8" aria-hidden />
                <p className="text-xs">QR unavailable</p>
              </div>
            )}
          </div>

          <div className="w-full flex-1 space-y-4">
            <div>
              <Label htmlFor="partner-upi-id">UPI ID</Label>
              <div className="mt-2 flex gap-2">
                <Input
                  id="partner-upi-id"
                  readOnly
                  value={order.upi_vpa ?? ""}
                  className="h-11 text-base"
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
              <p className="mt-1 text-xs text-muted-foreground">
                Paying to {order.merchant_name ?? "SetuServe"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => order.upi_uri && window.open(order.upi_uri, "_self")}
                disabled={!order.upi_uri}
                className="min-h-11"
              >
                <ExternalLinkIcon className="size-4" aria-hidden />
                Open UPI app
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={downloadQr}
                disabled={!order.qr_svg}
                className="min-h-11"
              >
                <DownloadIcon className="size-4" aria-hidden />
                Download QR
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
