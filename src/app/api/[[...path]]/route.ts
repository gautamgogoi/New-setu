import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "accept-encoding",
  "content-encoding",
]);

function targetBase(): string {
  const configured = process.env.LARAVEL_API_URL?.trim();
  if (configured) {
    // Accept either the Laravel origin or a versioned API base in hosting
    // configuration. The incoming Next.js request already contains
    // /api/v1, so retaining that suffix here would duplicate the path and
    // make every proxied login/public-service request fail.
    try {
      const parsed = new URL(configured);
      parsed.pathname = parsed.pathname.replace(/\/(?:api\/v1|api)\/?$/i, "");
      parsed.search = "";
      parsed.hash = "";
      return parsed.toString().replace(/\/$/, "");
    } catch {
      return configured.replace(/\/(?:api\/v1|api)\/?$/i, "").replace(/\/$/, "");
    }
  }
  if (process.env.NODE_ENV === "production") return "https://api.setuserve.com";
  const port = process.env.LARAVEL_API_PORT ?? "8000";
  return `http://127.0.0.1:${port}`;
}

function buildHeaders(source: Headers): Headers {
  const headers = new Headers();
  source.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key.toLowerCase())) headers.set(key, value);
  });
  headers.set("x-forwarded-host", source.get("host") ?? "");
  headers.set("x-forwarded-proto", source.get("x-forwarded-proto") ?? "https");
  return headers;
}

async function proxy(request: NextRequest) {
  const search = request.nextUrl.search;
  const target = `${targetBase()}${request.nextUrl.pathname}${search}`;

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: buildHeaders(request.headers),
      body,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return Response.json(
      { message: "The API service is currently unavailable. Please try again shortly." },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (HOP_BY_HOP.has(key.toLowerCase())) return;
    responseHeaders.set(key, value);
  });
  const cookies = upstream.headers.getSetCookie?.() ?? [];
  if (cookies.length > 0) {
    responseHeaders.delete("set-cookie");
    cookies.forEach((cookie) => responseHeaders.append("set-cookie", cookie));
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;
