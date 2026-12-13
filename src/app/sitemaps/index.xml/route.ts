import { serverApiText } from "@/lib/server-api";

export const dynamic = "force-dynamic";

/**
 * The sitemap index, also reachable at `/sitemaps/index.xml`.
 */
export async function GET() {
  const body = await serverApiText("/public/seo/files/sitemap-index");

  if (body === null) {
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</sitemapindex>\n',
      { status: 200, headers: { "Content-Type": "application/xml; charset=UTF-8" } },
    );
  }

  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=UTF-8" },
  });
}
