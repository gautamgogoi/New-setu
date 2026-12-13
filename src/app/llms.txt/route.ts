import { serverApiText } from "@/lib/server-api";

export const dynamic = "force-dynamic";

/**
 * The llms.txt of the site.
 *
 * The file describes the business, the pages, the locations and the
 * published questions for a large language model. It lists only content the
 * backend has actually published.
 */
export async function GET() {
  const body = await serverApiText("/public/seo/files/llms");

  if (body === null) {
    return new Response("# SetuServe\n\n> Content is temporarily unavailable.\n", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=UTF-8" },
    });
  }

  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=UTF-8" },
  });
}
