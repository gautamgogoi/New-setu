import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";

import { serverApiGet, siteOrigin } from "@/lib/server-api";
import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { LocationBrowser } from "@/components/site/location-browser";

type PublicLocation = {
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

type LocationsResponse = { locations?: PublicLocation[] };


export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();
  const title = "Locations — services near you across India";
  const description =
    "Find the SetuServe service locations we serve, from our Dhemaji office in North Lakhimpur to partner-served districts and towns across India.";

  return {
    title,
    description,
    alternates: { canonical: `${origin}/locations` },
    openGraph: {
      type: "website",
      url: `${origin}/locations`,
      title,
      description,
      siteName: "SetuServe",
      locale: "en_IN",
    },
  };
}

export default async function LocationsPage() {
  const data = await serverApiGet<LocationsResponse>("/public/seo/locations");
  const locations = Array.isArray(data?.locations) ? data.locations : [];

  return (
    <>
      <PageHero
        eyebrow="Where we serve"
        title="A service point near you, in every district we work in"
        description="Our own office is in Dhemaji, North Lakhimpur, Assam. Every other location is served remotely or through our partner network — never presented as a branch we own."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <LocationBrowser locations={locations} />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
