import { serverApiText } from "@/lib/server-api";

export const dynamic = "force-dynamic";

/**
 * The categories sitemap. It lists only the pages that are published, canonical
 * and indexable.
 */
export async function GET() {
  const body = await serverApiText("/public/seo/files/sitemap/categories");

  if (body === null) {
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n',
      { status: 200, headers: { "Content-Type": "application/xml; charset=UTF-8" } },
    );
  }

  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=UTF-8" },
  });
}
