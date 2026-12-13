"use client";

import Link from "next/link";
import {
  ChevronDownIcon,
  FacebookIcon,
  GlobeIcon,
  InstagramIcon,
  LinkedinIcon,
  MailIcon,
  PhoneIcon,
  YoutubeIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";

import { SiteContainer } from "@/components/site/site-container";
import {
  FOOTER_CONTACT,
  FOOTER_SECTIONS,
  FOOTER_SOCIAL_NETWORKS,
  LEGAL_FOOTER_CATEGORIES,
  type FooterLink,
  type FooterSection,
} from "@/components/site/site-nav";
import {
  settingValue,
  settingsToMap,
  usePublicResource,
  type PublicBusinessResponse,
  type PublicLegalLinksResponse,
  type PublicSetting,
  type PublicSocialProfile,
} from "@/components/site/public-api";
import { SiteLogo } from "@/components/site/site-header";

const SOCIAL_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  facebook: FacebookIcon,
  instagram: InstagramIcon,
  linkedin: LinkedinIcon,
  youtube: YoutubeIcon,
};

/**
 * The important disclaimer of the website.
 *
 * It is shown on every page, directly above the copyright line, because it
 * carries the limits of what SetuServe can promise.
 */
const IMPORTANT_DISCLAIMER = [
  "SetuServe is a service platform that connects customers with service centres, banking points, digital seva kendras, cyber cafes, loan agents and consultants. We facilitate the submission, tracking and settlement of service requests. SetuServe is not a lender, NBFC, banking correspondent or financial adviser, and we do not arrange or underwrite credit ourselves.",
  "We do not guarantee credit-score improvements, loan approvals or the grant of any financial product. Credit decisions, eligibility and terms are made solely by the relevant third-party lender or service provider under its own criteria. Nothing on this website is a promise of approval, an offer of credit or financial advice.",
  "Services listed on the platform are delivered by registered partners and third-party providers. Their availability, timelines, documents required and charges are determined by the provider and may change without notice. We verify partner identity and registration details but do not warrant the outcome, quality or continuity of any third-party service.",
  "We work to keep service descriptions, prices, eligibility and status information accurate, but details are provided without warranty and may change. Status timelines reflect information recorded on the platform at the time of update and may lag behind events happening offline at a service centre. We aim to keep the platform available at all times but do not guarantee uninterrupted access.",
  "To the extent permitted by law, SetuServe and its partners are not liable for indirect or consequential losses arising from use of the platform or reliance on information published here. Nothing here excludes liability that cannot lawfully be excluded. We may link to third-party websites for convenience; we do not control them and are not responsible for their content, accuracy or practices.",
];

function FooterLinkItem({ link }: { link: FooterLink }) {
  const className =
    "inline-flex min-h-11 items-center text-sm text-brand-navy-foreground/75 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  if (link.external) {
    return (
      <a href={link.href} className={className} target="_blank" rel="noopener noreferrer">
        {link.label}
      </a>
    );
  }

  return (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

function SectionLinks({ links }: { links: FooterLink[] }) {
  return (
    <ul className="space-y-1">
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <FooterLinkItem link={link} />
        </li>
      ))}
    </ul>
  );
}

function DesktopSection({ section }: { section: FooterSection }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
        {section.title}
      </h3>
      <div className="mt-4">
        <SectionLinks links={section.links} />
      </div>
    </div>
  );
}

function MobileSection({ section }: { section: FooterSection }) {
  return (
    <details className="group border-b border-brand-navy-foreground/15 py-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span>{section.title}</span>
        <ChevronDownIcon
          className="size-4 shrink-0 text-brand-orange transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="pb-4">
        <SectionLinks links={section.links} />
      </div>
    </details>
  );
}

export function SiteFooter() {
  const { data: settingsData } = usePublicResource<PublicSetting[]>("/public/settings");
  const { data: legalData } = usePublicResource<PublicLegalLinksResponse>(
    "/public/seo/legal-links",
  );
  const { data: businessData } = usePublicResource<PublicBusinessResponse>(
    "/public/seo/business",
  );

  const settings = settingsToMap(settingsData);
  const phone = settingValue(settings, "contact.phone");
  const address = settingValue(settings, "contact.address");

  const legalLinks = legalData?.links ?? [];
  const socialProfiles: PublicSocialProfile[] = businessData?.social_profiles ?? [];

  const legalSections: FooterSection[] = LEGAL_FOOTER_CATEGORIES.map((category) => ({
    id: category.id,
    title: category.title,
    links: legalLinks
      .filter((link) => link.category === category.category)
      .map((link) => ({ href: link.path || `/legal/${link.slug}`, label: link.title })),
  })).filter((section) => section.links.length > 0);

  const policySections: FooterSection[] =
    legalSections.length > 0
      ? legalSections
      : [
          {
            id: "legal",
            title: "Legal & Compliance",
            links: [{ href: "/legal", label: "Legal Policy Index" }],
          },
        ];

  const sections: FooterSection[] = [
    ...FOOTER_SECTIONS.slice(0, 4),
    ...policySections,
    ...FOOTER_SECTIONS.slice(4),
  ];

  const socialNetworks = FOOTER_SOCIAL_NETWORKS.map((network) => ({
    ...network,
    profile: socialProfiles.find(
      (profile) => profile.network.toLowerCase() === network.network,
    ),
  }));

  return (
    <footer className="relative isolate overflow-hidden bg-brand-mesh text-brand-navy-foreground">
      <div className="absolute inset-0 bg-grid-lines-light opacity-50" aria-hidden="true" />
      <SiteContainer className="relative py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="inline-flex rounded-xl bg-white px-3 py-2 shadow-lg shadow-black/10">
              <SiteLogo />
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-brand-orange">
              Your Services. One Digital Platform.
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-brand-navy-foreground/80">
              Connecting people, businesses and service providers through a unified digital
              platform.
            </p>
            <p className="mt-4 text-xs leading-relaxed text-brand-navy-foreground/65">
              Operated by {FOOTER_CONTACT.operator}.
            </p>

            {phone || address ? (
              <ul className="mt-5 space-y-2 text-sm">
                {phone ? (
                  <li className="flex items-start gap-2">
                    <PhoneIcon
                      className="mt-0.5 size-4 shrink-0 text-brand-orange"
                      aria-hidden="true"
                    />
                    <a
                      href={`tel:${phone.replace(/\s+/g, "")}`}
                      className="min-h-11 break-words hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {phone}
                    </a>
                  </li>
                ) : null}
                {address ? (
                  <li className="text-xs leading-relaxed text-brand-navy-foreground/70">
                    {address}
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>

          <div className="lg:col-span-8">
            <div className="hidden gap-x-8 gap-y-10 md:grid md:grid-cols-2 xl:grid-cols-4">
              {sections.map((section) => (
                <DesktopSection key={section.id} section={section} />
              ))}
            </div>

            <div className="md:hidden">
              {sections.map((section) => (
                <MobileSection key={section.id} section={section} />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-8 border-t border-brand-navy-foreground/15 pt-10 lg:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
              Contact Information
            </h2>
            <ul className="mt-4 space-y-1">
              <li>
                <a
                  href={FOOTER_CONTACT.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy-foreground/75 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <GlobeIcon className="size-4 shrink-0 text-brand-orange" aria-hidden="true" />
                  {FOOTER_CONTACT.websiteLabel}
                </a>
              </li>
              {FOOTER_CONTACT.emails.map((email) => (
                <li key={email.value}>
                  <a
                    href={`mailto:${email.value}`}
                    className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy-foreground/75 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <MailIcon className="size-4 shrink-0 text-brand-orange" aria-hidden="true" />
                    <span className="break-all">{email.value}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-brand-navy-foreground/60">
              The dedicated mailboxes above are being activated. Until a mailbox is live, please
              use the contact page so your message reaches a person rather than an unattended
              inbox.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
              Social Media Links
            </h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {socialNetworks.map((network) => {
                const Icon = SOCIAL_ICONS[network.network] ?? GlobeIcon;
                const url = network.profile?.url;

                if (!url) {
                  return (
                    <li
                      key={network.network}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-navy-foreground/20 px-3 text-sm text-brand-navy-foreground/55"
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {network.label}
                    </li>
                  );
                }

                return (
                  <li key={network.network}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-navy-foreground/25 bg-white/5 px-3 text-sm text-brand-navy-foreground/85 transition-colors hover:border-brand-orange hover:text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <Icon className="size-4 text-brand-orange" aria-hidden="true" />
                      {network.profile?.label ?? network.label}
                    </a>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-brand-navy-foreground/60">
              The official profile addresses are published by the Admin Panel. A network without a
              published address is shown as a label, so no link here leads anywhere empty.
            </p>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-brand-navy-foreground/20 bg-white/5 p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Important Disclaimer
          </h2>
          <div className="mt-3 space-y-3">
            {IMPORTANT_DISCLAIMER.map((paragraph) => (
              <p key={paragraph} className="text-xs leading-relaxed text-brand-navy-foreground/75">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-brand-navy-foreground/15 pt-6 text-xs text-brand-navy-foreground/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SetuServe. All Rights Reserved.</p>
          <p>A digital services initiative by {FOOTER_CONTACT.operator}.</p>
        </div>
      </SiteContainer>
    </footer>
  );
}
