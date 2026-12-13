import { headers } from "next/headers";

/**
 * Absolute origin of the running site, derived from the incoming request so
 * canonical URLs, Open Graph tags and the sitemap always match the host the
 * visitor actually used (local dev, preview proxy or production domain).
 */
export async function siteOrigin(): Promise<string> {
  try {
    const list = await headers();
    const forwardedHost = list.get("x-forwarded-host");
    const host = forwardedHost ?? list.get("host");
    const forwardedProto = list.get("x-forwarded-proto");
    const proto =
      forwardedProto ?? (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");

    if (host) {
      return `${proto}://${host}`;
    }
  } catch {
    // headers() is unavailable outside a request scope (for example during a
    // static build). Fall through to the environment default.
  }

  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:4000";
}

/**
 * Server side fetch against the Laravel API.
 *
 * When `LARAVEL_API_URL` is set (development sandbox and the production VPS)
 * the backend is called directly. Otherwise the request goes through the
 * same-origin `/api/v1` path, which Next.js proxies to the backend.
 */
export async function serverApiGet<T>(path: string): Promise<T | null> {
  const direct = process.env.LARAVEL_API_URL?.replace(/\/$/, "");
  const origin = direct ?? (await siteOrigin());
  const url = `${origin}/api/v1${path.startsWith("/") ? path : `/${path}`}`;

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Server side fetch of a plain text endpoint, used for robots.txt, llms.txt
 * and the XML sitemaps. The body is returned untouched so the backend stays
 * the single source of the machine readable SEO files.
 */
export async function serverApiText(path: string): Promise<string | null> {
  const direct = process.env.LARAVEL_API_URL?.replace(/\/$/, "");
  const origin = direct ?? (await siteOrigin());
  const url = `${origin}/api/v1${path.startsWith("/") ? path : `/${path}`}`;

  try {
    const response = await fetch(url, {
      headers: { Accept: "text/plain, application/xml, */*" },
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      return null;
    }

    return await response.text();
  } catch {
    return null;
  }
}
