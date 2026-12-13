"use client";

import * as React from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type PublicLocation = {
  name: string;
  slug: string;
  kind: string;
  state: string | null;
  district: string | null;
  path: string;
  description: string | null;
  services: string[];
  service_mode: string;
  availability_note: string | null;
  is_physical_office: boolean;
  canonical_url: string | null;
};

const KIND_LABEL: Record<string, string> = {
  state: "State",
  district: "District",
  city: "City",
  town: "Town",
  service_area: "Service area",
};

const MODE_LABEL: Record<string, string> = {
  in_person: "In person",
  remote: "Remote",
  partner_network: "Partner network",
};

/**
 * The published locations, filterable by state and by kind.
 */
export function LocationBrowser({ locations }: { locations: PublicLocation[] }) {
  const [state, setState] = React.useState("ALL");
  const [kind, setKind] = React.useState("ALL");

  const states = React.useMemo(() => {
    const set = new Set<string>();
    locations.forEach((location) => {
      if (location.state) set.add(location.state);
    });
    return Array.from(set).sort();
  }, [locations]);

  const visible = locations.filter((location) => {
    if (state !== "ALL" && location.state !== state) return false;
    if (kind !== "ALL" && location.kind !== kind) return false;
    return true;
  });

  if (locations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm font-semibold">No locations are published yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          We publish a location page only once the services there are genuinely available. Our
          own office is in Dhemaji, North Lakhimpur, Assam.
        </p>
        <Button asChild className="mt-5 min-h-11">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={state} onValueChange={setState}>
          <SelectTrigger className="h-11 w-[200px]" aria-label="Filter by state">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All states</SelectItem>
            {states.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="h-11 w-[190px]" aria-label="Filter by location type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All types</SelectItem>
            {Object.entries(KIND_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <p className="text-sm text-muted-foreground">
          {visible.length} location{visible.length === 1 ? "" : "s"}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No location matches this filter. Choose another state or type.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((location) => (
            <li key={location.slug} className="rounded-2xl border border-border bg-white p-5 card-elevated">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-surface text-brand-blue">
                  <MapPin className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{location.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[location.district, location.state].filter(Boolean).join(", ") || "India"}
                  </p>
                </div>
              </div>

              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {location.description ??
                  `${KIND_LABEL[location.kind] ?? location.kind} · ${MODE_LABEL[location.service_mode] ?? location.service_mode}`}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs">
                  {KIND_LABEL[location.kind] ?? location.kind}
                </span>
                <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs">
                  {MODE_LABEL[location.service_mode] ?? location.service_mode}
                </span>
              </div>

              <Button asChild variant="outline" className="mt-4 min-h-11 w-full">
                <Link href={location.path}>Open location page</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
