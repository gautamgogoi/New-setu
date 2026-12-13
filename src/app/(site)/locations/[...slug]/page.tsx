import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MapPin, Phone } from "lucide-react";

import { serverApiGet, siteOrigin } from "@/lib/server-api";
import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";

type PublicLocation = {
  name: string;
  slug: string;
  kind: string;
  state: string | null;
  district: string | null;
  path: string;
  description: string | null;
  content: string | null;
  services: string[];
  service_mode: string;
  availability_note: string | null;
  contact_note: string | null;
  is_physical_office: boolean;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
};

type LocationResponse = {
  location?: PublicLocation;
  metadata?: { title?: string; description?: string; canonical_url?: string };
  faqs?: { question: string; answer: string }[];
  schema?: Record<string, unknown>;
};


export const dynamic = "force-dynamic";

const SERVICE_MODE_LABEL: Record<string, string> = {
  in_person: "Visits in person",
  remote: "Served remotely",
  partner_network: "Served through our partner network",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const segment = Array.isArray(slug) ? slug[slug.length - 1] : "";
  const data = await serverApiGet<LocationResponse>(`/public/seo/locations/${segment}`);
  const location = data?.location;

  if (!location) {
    return { title: "Location not found" };
  }

  const origin = await siteOrigin();
  const title = data?.metadata?.title || `${location.name} — SetuServe services`;
  const description =
    data?.metadata?.description ||
    location.description ||
    `SetuServe services in ${location.name}${location.state ? `, ${location.state}` : ""}.`;

  return {
    title,
    description,
    alternates: { canonical: location.path ? `${origin}${location.path}` : undefined },
    openGraph: {
      type: "website",
      url: `${origin}${location.path}`,
      title,
      description,
      siteName: "SetuServe",
      locale: "en_IN",
    },
  };
}

export default async function LocationDetailPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const segment = Array.isArray(slug) ? slug[slug.length - 1] : "";
  const data = await serverApiGet<LocationResponse>(`/public/seo/locations/${segment}`);
  const location = data?.location;

  if (!location) {
    return (
      <SiteSection>
        <SiteContainer>
          <div className="mx-auto max-w-xl text-center">
            <h1 className="text-2xl font-semibold">This location page is not published</h1>
            <p className="mt-3 text-muted-foreground">
              The location may have been renamed or removed. Browse the locations we currently serve.
            </p>
            <Button asChild className="mt-6 min-h-11">
              <Link href="/locations">See all locations</Link>
            </Button>
          </div>
        </SiteContainer>
      </SiteSection>
    );
  }

  const faqs = Array.isArray(data?.faqs) ? data.faqs : [];
  const schema = data?.schema;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema ?? {}) }}
      />

      <PageHero
        eyebrow={location.is_physical_office ? "Our office" : "Service area"}
        title={location.name}
        description={
          location.description ||
          `SetuServe services in ${location.name}${location.state ? `, ${location.state}` : ""}.`
        }
      >
        <Button asChild variant="outline" className="min-h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white">
          <Link href="/locations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            All locations
          </Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-brand-blue" aria-hidden="true" />
                  <p className="text-sm text-muted-foreground">
                    {[location.district, location.state].filter(Boolean).join(", ") || "India"}
                    {location.is_physical_office ? " — our own office" : " — served through our network"}
                  </p>
                </div>
                {location.phone ? (
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 size-5 shrink-0 text-brand-blue" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">{location.phone}</p>
                  </div>
                ) : null}
                <p className="text-sm text-muted-foreground">
                  {SERVICE_MODE_LABEL[location.service_mode] ?? "Served through our partner network"}
                </p>
                {location.availability_note ? (
                  <p className="text-sm text-muted-foreground">{location.availability_note}</p>
                ) : null}
                {location.contact_note ? (
                  <p className="text-sm text-muted-foreground">{location.contact_note}</p>
                ) : null}
              </div>

              {location.content ? (
                <div className="mt-8 space-y-4 text-sm leading-relaxed text-muted-foreground">
                  {location.content.split(/\n{2,}/).map((block, index) => (
                    <p key={index}>{block}</p>
                  ))}
                </div>
              ) : null}

              {location.services.length > 0 ? (
                <div className="mt-10">
                  <h2 className="text-lg font-semibold">Services available here</h2>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {location.services.map((service) => (
                      <li
                        key={service}
                        className="rounded-full border border-border bg-card px-3 py-1.5 text-sm"
                      >
                        {service}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-5">
              {faqs.length > 0 ? (
                <div className="rounded-2xl border border-border bg-white p-6 card-elevated">
                  <h2 className="text-base font-semibold">Questions about {location.name}</h2>
                  <dl className="mt-4 flex flex-col gap-5">
                    {faqs.map((faq) => (
                      <div key={faq.question}>
                        <dt className="text-sm font-medium">{faq.question}</dt>
                        <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{faq.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <div className="rounded-2xl border border-border bg-white p-6 card-elevated">
                  <h2 className="text-base font-semibold">Need a specific service?</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Browse the full catalogue and apply online. A partner near you will complete the
                    request.
                  </p>
                  <Button asChild className="mt-4 min-h-11">
                    <Link href="/services">Browse services</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
