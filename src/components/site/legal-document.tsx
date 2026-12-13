import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import {
  fetchLegalContent,
  fetchLegalLocales,
  formatLegalDate,
  LEGAL_LOCALES,
  parseLegalBody,
} from "@/lib/legal";

export type LegalFallbackSection = {
  heading: string;
  body: string[];
};

/**
 * A policy page rendered from the CMS.
 *
 * The page is generated from the published policy, so an administrator can
 * change the wording, the effective date and the language of a policy
 * without touching the website code. When the API is not reachable the
 * page falls back to the text that ships with the website, so the policy is
 * never missing.
 */
export async function LegalDocument({
  slug,
  locale,
  basePath,
  eyebrow = "Legal",
  fallbackTitle,
  fallbackDescription,
  fallbackSections = [],
}: {
  slug: string;
  locale?: string;
  basePath: string;
  eyebrow?: string;
  fallbackTitle: string;
  fallbackDescription: string;
  fallbackSections?: LegalFallbackSection[];
}) {
  const [content, availableLocales] = await Promise.all([
    fetchLegalContent(slug, locale),
    fetchLegalLocales(slug),
  ]);

  const blocks = parseLegalBody(content?.body);
  const effectiveDate = formatLegalDate(content?.effective_date);
  const lastUpdated = formatLegalDate(content?.last_updated_at ?? content?.updated_display_at);

  const title = content?.title || fallbackTitle;
  const description = content?.excerpt || fallbackDescription;

  const rendered =
    blocks.length > 0
      ? blocks.map((block) =>
          block.heading ? (
            <section
              key={block.heading}
              className="border-t border-border pt-8 first:border-0 first:pt-0"
            >
              <h2 className="text-xl font-semibold tracking-tight">{block.heading}</h2>
              <div className="mt-3 space-y-3">
                {block.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ) : (
            <div key={block.paragraphs.join("-")} className="space-y-3">
              {block.paragraphs.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </div>
          ),
        )
      : fallbackSections.map((section) => (
          <section
            key={section.heading}
            className="border-t border-border pt-8 first:border-0 first:pt-0"
          >
            <h2 className="text-xl font-semibold tracking-tight">{section.heading}</h2>
            <div className="mt-3 space-y-3">
              {section.body.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ));

  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} description={description}>
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/contact">Contact us</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-white p-6 sm:p-10 card-elevated space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
              <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
                {effectiveDate ? (
                  <div className="flex gap-1.5">
                    <dt className="font-medium text-foreground">Effective date:</dt>
                    <dd>{effectiveDate}</dd>
                  </div>
                ) : null}
                {lastUpdated ? (
                  <div className="flex gap-1.5">
                    <dt className="font-medium text-foreground">Last updated:</dt>
                    <dd>{lastUpdated}</dd>
                  </div>
                ) : null}
              </dl>

              {availableLocales.length > 1 ? (
                <nav aria-label="Language" className="flex flex-wrap gap-1.5">
                  {LEGAL_LOCALES.filter((entry) => availableLocales.includes(entry.code)).map(
                    (entry) => {
                      const active = (content?.locale ?? "en") === entry.code;

                      return (
                        <Link
                          key={entry.code}
                          href={`${basePath}?locale=${entry.code}`}
                          aria-current={active ? "true" : undefined}
                          className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                            active
                              ? "border-brand-blue bg-brand-blue text-brand-blue-foreground"
                              : "border-border text-muted-foreground hover:border-brand-blue hover:text-brand-blue"
                          }`}
                        >
                          {entry.label}
                        </Link>
                      );
                    },
                  )}
                </nav>
              ) : null}
            </div>

            {rendered}

            <p className="text-xs text-muted-foreground">
              SetuServe is operated by Scorecare Solutions OPC Private Limited. This policy may be
              updated from time to time. Continued use of the platform after an update constitutes
              acceptance of the revised policy.
            </p>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
