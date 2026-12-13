"use client";

import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import {
  settingsToMap,
  usePublicResource,
  type PublicSetting,
} from "@/components/site/public-api";

export function ContactDetails() {
  const { data, loading, error } = usePublicResource<PublicSetting[]>("/public/settings");
  const settings = settingsToMap(data);
  const email = settings["contact.email"];
  const phone = settings["contact.phone"];
  const address = settings["contact.address"];
  const hours = settings["contact.hours"];

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {loading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading contact details…
        </p>
      ) : error ? (
        <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">
          Contact details are temporarily unavailable. Please try again shortly.
        </p>
      ) : (
        <>
          {email ? (
            <Card className="border-border shadow-sm">
              <CardContent className="p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
                  Email
                </h2>
                <a
                  href={`mailto:${email}`}
                  className="mt-2 block break-words text-sm font-medium hover:underline"
                >
                  {email}
                </a>
              </CardContent>
            </Card>
          ) : null}
          {phone ? (
            <Card className="border-border shadow-sm">
              <CardContent className="p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
                  Phone
                </h2>
                <a
                  href={`tel:${phone.replace(/\s+/g, "")}`}
                  className="mt-2 block text-sm font-medium hover:underline"
                >
                  {phone}
                </a>
                {hours ? <p className="mt-1 text-sm text-muted-foreground">{hours}</p> : null}
              </CardContent>
            </Card>
          ) : null}
          {address ? (
            <Card className="border-border shadow-sm">
              <CardContent className="p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
                  Office
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">{address}</p>
              </CardContent>
            </Card>
          ) : null}
          <Card className="border-border shadow-sm">
            <CardContent className="p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
                Quick links
              </h2>
              <ul className="mt-2 space-y-1 text-sm">
                <li>
                  <Link href="/become-a-partner" className="hover:underline">
                    Become a Partner
                  </Link>
                </li>
                <li>
                  <Link href="/become-a-field-agent" className="hover:underline">
                    Become a Field Agent
                  </Link>
                </li>
                <li>
                  <Link href="/track" className="hover:underline">
                    Track Service
                  </Link>
                </li>
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
