import { serverApiGet } from "@/lib/server-api";

/**
 * A legal policy that is published in the CMS.
 */
export type LegalContent = {
  content_type: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  body?: string | null;
  path: string;
  category?: string | null;
  locale?: string | null;
  effective_date?: string | null;
  published_at?: string | null;
  updated_display_at?: string | null;
  last_updated_at?: string | null;
};

/**
 * The languages a policy can be published in.
 *
 * A translated policy carries the language as a suffix of the base slug, so
 * `privacy-policy-hi` is the Hindi version of `privacy-policy`.
 */
export const LEGAL_LOCALES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "as", label: "অসমীয়া" },
] as const;

export type LegalBlock = {
  heading: string | null;
  paragraphs: string[];
};

/**
 * Fetch one published policy.
 *
 * When a language is requested the translated version is preferred and the
 * English version is used as the fallback, so a page is never empty.
 */
export async function fetchLegalContent(
  slug: string,
  locale?: string,
): Promise<LegalContent | null> {
  const query = locale && locale !== "en" ? `?locale=${encodeURIComponent(locale)}` : "";

  const data = await serverApiGet<{ content?: LegalContent }>(
    `/public/seo/contents/${encodeURIComponent(slug)}${query}`,
  );

  return data?.content ?? null;
}

/**
 * The languages a policy is actually published in.
 *
 * A language is only offered when the CMS really holds a translation, so
 * the switcher never leads to a page that silently falls back to English.
 */
export async function fetchLegalLocales(slug: string): Promise<string[]> {
  const available: string[] = ["en"];

  const translations = await Promise.all(
    LEGAL_LOCALES.filter((locale) => locale.code !== "en").map(async (locale) => {
      const content = await fetchLegalContent(slug, locale.code);
      return content?.locale === locale.code ? locale.code : null;
    }),
  );

  translations.forEach((code) => {
    if (code) available.push(code);
  });

  return available;
}

/**
 * Split the body of a policy into its headings and paragraphs.
 *
 * The body is written with `##` headings, which is the format the Admin
 * Panel editor produces for a policy page.
 */
export function parseLegalBody(body?: string | null): LegalBlock[] {
  if (!body) return [];

  const blocks: LegalBlock[] = [];

  body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .forEach((block) => {
      if (block.startsWith("## ")) {
        blocks.push({
          heading: block.replace(/^##\s+/, "").trim(),
          paragraphs: [],
        });
        return;
      }

      const last = blocks[blocks.length - 1];

      if (last && last.heading) {
        last.paragraphs.push(block);
        return;
      }

      blocks.push({ heading: null, paragraphs: [block] });
    });

  return blocks;
}

/**
 * Format a date for the legal pages.
 */
export function formatLegalDate(value?: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}
