// Cloudflare Pages advanced-mode worker for StrikeGrid.
// Proxies /api/* and /health to the StrikeGrid Worker (UPSTREAM service binding or workers.dev).
// Enforces PiNet framing CSP (zero X-Frame-Options), Permissions-Policy, and real HTTP 404s.

const UPSTREAM_ORIGIN = "https://strikegrid-worker.devwrightlabs.workers.dev";

const CSP =
  "default-src 'self'; script-src 'self' https://sdk.minepi.com; connect-src 'self' wss: https://socialchain.app https://sdk.minepi.com https://api.minepi.com; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' https://*.pinet.com https://*.minepi.com https://*.piappengine.com https://*.staging.piappengine.com; base-uri 'self'; form-action 'self'";

const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

const SPA_ROUTES = new Set(["/", "/arena", "/leaderboard", "/armory"]);

function isApiPath(pathname) {
  return pathname === "/api" || pathname.startsWith("/api/") || pathname === "/health" || pathname.startsWith("/health/");
}

function isAssetPath(pathname) {
  const last = pathname.split("/").pop() || "";
  return last.includes(".");
}

function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

function applySecurityHeaders(headers) {
  headers.delete("X-Frame-Options");
  headers.set("Content-Security-Policy", CSP);
  headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/validation-key.txt") {
      const key = typeof env?.PI_VALIDATION_KEY === "string" ? env.PI_VALIDATION_KEY.trim() : "";
      if (key) {
        return new Response(key, {
          status: 200,
          headers: applySecurityHeaders(new Headers({ "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" })),
        });
      }
      return new Response("Not Found", {
        status: 404,
        headers: applySecurityHeaders(new Headers({ "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" })),
      });
    }

    if (isApiPath(pathname)) {
      const upstreamUrl = new URL(pathname + url.search, UPSTREAM_ORIGIN);
      const upstreamReq = new Request(upstreamUrl.toString(), request);
      const upstreamResp = env?.UPSTREAM && typeof env.UPSTREAM.fetch === "function"
        ? await env.UPSTREAM.fetch(upstreamReq)
        : await fetch(upstreamReq);

      if (upstreamResp.status === 101) return upstreamResp;
      const headers = applySecurityHeaders(new Headers(upstreamResp.headers));
      return new Response(upstreamResp.body, {
        status: upstreamResp.status,
        statusText: upstreamResp.statusText,
        headers,
      });
    }

    if (isAssetPath(pathname)) {
      const assetResp = await env.ASSETS.fetch(request);
      const headers = applySecurityHeaders(new Headers(assetResp.headers));
      if (pathname === "/manifest.json") headers.set("Content-Type", "application/manifest+json; charset=utf-8");
      if (pathname === "/sitemap.xml") headers.set("Content-Type", "application/xml; charset=utf-8");
      if (pathname === "/robots.txt") headers.set("Content-Type", "text/plain; charset=utf-8");
      if (assetResp.status === 404) {
        headers.set("X-Robots-Tag", "noindex, nofollow");
      }
      return new Response(assetResp.body, {
        status: assetResp.status,
        statusText: assetResp.statusText,
        headers,
      });
    }

    const normalized = normalizePath(pathname);
    if (SPA_ROUTES.has(normalized)) {
      const indexReq = new Request(new URL("/index.html", url.origin).toString(), { method: "GET" });
      const indexResp = await env.ASSETS.fetch(indexReq);
      const headers = applySecurityHeaders(new Headers(indexResp.headers));
      headers.set("Content-Type", "text/html; charset=utf-8");
      return new Response(indexResp.body, { status: 200, headers });
    }

    const notFoundHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Page not found — StrikeGrid</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #070b14; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; padding: 24px; }
    main { max-width: 440px; text-align: center; }
    p.code { color: #22d3ee; font-weight: 700; letter-spacing: 0.2em; font-size: 13px; margin: 0 0 8px; }
    h1 { font-size: 28px; margin: 0 0 12px; }
    p.desc { color: #94a3b8; line-height: 1.5; margin: 0 0 24px; }
    a { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 10px; background: #06b6d4; color: #04101c; font-weight: 700; text-decoration: none; }
  </style>
</head>
<body>
  <main>
    <p class="code">404</p>
    <h1>Page not found</h1>
    <p class="desc">This sector does not exist on StrikeGrid. Return to base to deploy into a 4v4 arena match.</p>
    <a href="/">Return to StrikeGrid</a>
  </main>
</body>
</html>`;

    const headers = applySecurityHeaders(
      new Headers({
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-store",
      })
    );
    return new Response(notFoundHtml, { status: 404, headers });
  },
};
