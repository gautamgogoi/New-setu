"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, ExternalLink, Link2, Search } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SearchInput,
  SectionCard,
  useAction,
  useResource,
} from "@/components/dashboard/shared";
import { formatDate, formatINR } from "@/lib/format";
import type {
  ReferralLink,
  ReferralLinkPayload,
  ReferralService,
} from "@/components/dashboard/marketplace-types";
import { api, type Paginated } from "@/lib/api";

export default function PartnerReferralPage() {
  const [search, setSearch] = React.useState("");

  const services = useResource<{ data: ReferralService[] }>(
    "/partner/marketplace/referral-services",
  );
  const links = useResource<Paginated<ReferralLink>>("/partner/marketplace/referral-links");
  const action = useAction();

  const rows = services.data?.data ?? [];
  const filtered = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.service_name, row.provider_name, row.category, row.referral_code]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [rows, search]);

  const generate = async (settingId: number) => {
    await action.run(
      async () => {
        const result = await api<{ data: ReferralLinkPayload }>(
          "/partner/marketplace/referral-links",
          {
            method: "POST",
            body: { service_referral_setting_id: settingId },
          },
        );
        const payload = result.data;
        const share = payload.link.tracking_url ?? payload.link.url;
        try {
          await navigator.clipboard.writeText(
            new URL(share, window.location.origin).toString(),
          );
          toast.success("Referral link copied to your clipboard");
        } catch {
          toast.success("Referral link generated");
        }
        await links.reload();
        return payload;
      },
      { success: "Referral link generated" },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Referral Services"
        description="Share the provider link with a customer. Clicks are tracked; commission is credited only after the conversion is verified."
        actions={
          <RefreshButton
            onClick={() => {
              void services.reload();
              void links.reload();
            }}
            pending={services.loading}
          />
        }
      />

      {services.error ? (
        <ErrorBanner message={services.error} onRetry={() => void services.reload()} />
      ) : null}

      {services.loading && !rows.length ? <LoadingBlock label="Loading referral services…" /> : null}

      {!services.loading && !services.error && !rows.length ? (
        <EmptyState
          title="No referral services are available"
          description="The admin team has not configured any referral providers yet."
        />
      ) : null}

      {rows.length ? (
        <SectionCard
          title="Available referral services"
          description="Every provider, link and commission here is configured by the admin team."
        >
          <div className="space-y-3">
            <div className="max-w-sm">
              <Field label="Search" htmlFor="referral-search">
                <SearchInput
                  id="referral-search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search services or providers…"
                />
              </Field>
            </div>

            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No referral service matches your search.
              </p>
            ) : null}

            <ul className="space-y-3">
              {filtered.map((row) => (
                <li key={row.setting_id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{row.service_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.provider_name}
                        {row.category ? ` · ${row.category}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="min-h-11"
                      disabled={action.pending}
                      onClick={() => void generate(row.setting_id)}
                    >
                      <Link2 className="size-4" aria-hidden />
                      {row.has_link ? "Get link" : "Generate link"}
                    </Button>
                  </div>

                  {row.instructions ? (
                    <p className="mt-2 text-sm text-muted-foreground">{row.instructions}</p>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline">{row.link_type}</Badge>
                    {row.referral_code ? (
                      <span className="text-muted-foreground">
                        Referral code: <span className="font-mono">{row.referral_code}</span>
                      </span>
                    ) : null}
                    {row.coupon_code ? (
                      <span className="text-muted-foreground">
                        Coupon: <span className="font-mono">{row.coupon_code}</span>
                      </span>
                    ) : null}
                    {row.expiry_date ? (
                      <span className="text-muted-foreground">Expires {formatDate(row.expiry_date)}</span>
                    ) : null}
                  </div>

                  {row.commission ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Commission: {commissionText(row.commission)}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      No referral commission is configured for this provider.
                    </p>
                  )}

                  {row.provider_terms ? (
                    <p className="mt-2 text-xs text-muted-foreground">{row.provider_terms}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        title="My referral links"
        description="Share the tracking link so every click is recorded against your account."
        actions={
          <Button variant="outline" size="sm" onClick={() => void links.reload()}>
            Refresh
          </Button>
        }
      >
        {links.error ? (
          <ErrorBanner message={links.error} onRetry={() => void links.reload()} />
        ) : null}

        {links.loading && !(links.data?.data?.length ?? 0) ? (
          <LoadingBlock label="Loading your links…" />
        ) : null}

        {!links.loading && !(links.data?.data?.length ?? 0) ? (
          <EmptyState
            title="No referral links yet"
            description="Generate a link above to start tracking your referrals."
          />
        ) : null}

        {links.data?.data?.length ? (
          <ul className="space-y-3">
            {links.data.data.map((link) => (
              <li key={link.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{link.service_name ?? "Referral service"}</p>
                    <p className="text-xs text-muted-foreground">
                      {link.provider_name ?? "—"} · {link.clicks_count} click
                      {link.clicks_count === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Badge variant="outline">{link.status}</Badge>
                </div>

                <p className="mt-2 truncate font-mono text-xs text-muted-foreground">
                  {link.tracking_url ?? link.url}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => {
                      const share = link.tracking_url ?? link.url;
                      void navigator.clipboard
                        .writeText(new URL(share, window.location.origin).toString())
                        .then(() => toast.success("Link copied"))
                        .catch(() => toast.error("Could not copy the link"));
                    }}
                  >
                    <Copy className="size-4" aria-hidden />
                    Copy
                  </Button>
                  <Button asChild size="sm" variant="outline" className="min-h-11">
                    <a
                      href={new URL(link.tracking_url ?? link.url, window.location.origin).toString()}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-4" aria-hidden />
                      Open link
                    </a>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </SectionCard>

      <p className="text-xs text-muted-foreground">
        A click only records intent. Commission is credited after the admin team verifies the
        conversion.{" "}
        <Link href="/dashboard/partner/referral-tracking" className="underline">
          View referral tracking
        </Link>
      </p>
    </div>
  );
}

function commissionText(commission: NonNullable<ReferralService["commission"]>): string {
  if (commission.rate && commission.rate !== "0" && commission.rate !== "0.00") {
    return `${commission.rate}% of the eligible amount`;
  }

  if (commission.amount && commission.amount !== "0" && commission.amount !== "0.00") {
    return formatINR(commission.amount);
  }

  return "As configured by the admin team";
}
