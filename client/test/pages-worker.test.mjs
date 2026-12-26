import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pagesWorker from "../public/_worker.js";

const publicDir = path.resolve(import.meta.dirname, "../public");

function makeAssetsBinding() {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/index.html") {
        return new Response("<!doctype html><html><body>StrikeGrid</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      const filePath = path.join(publicDir, url.pathname.replace(/^\/+/, ""));
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return new Response(fs.readFileSync(filePath), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    },
  };
}

test("Pages _worker.js serves / with PiNet CSP, zero X-Frame-Options, and Permissions-Policy", async () => {
  const resp = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/"), {
    ASSETS: makeAssetsBinding(),
  });
  assert.equal(resp.status, 200);
  const csp = resp.headers.get("Content-Security-Policy") || "";
  assert.ok(csp.includes("frame-ancestors 'self' https://*.pinet.com https://*.minepi.com"));
  assert.equal(resp.headers.get("X-Frame-Options"), null);
  assert.equal(resp.headers.get("Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
});

test("Pages _worker.js serves /manifest.json, /sitemap.xml, and /robots.txt with proper MIME types", async () => {
  const env = { ASSETS: makeAssetsBinding() };

  const manifest = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/manifest.json"), env);
  assert.equal(manifest.status, 200);
  assert.ok((manifest.headers.get("Content-Type") || "").includes("application/manifest+json"));
  const manifestJson = await manifest.json();
  assert.equal(manifestJson.name, "StrikeGrid");
  assert.equal(manifestJson.icons.some((i) => i.src === "/icon-192.png"), true);
  assert.equal(manifestJson.icons.some((i) => i.src === "/icon-512.png"), true);

  const sitemap = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/sitemap.xml"), env);
  assert.equal(sitemap.status, 200);
  assert.ok((sitemap.headers.get("Content-Type") || "").includes("application/xml"));

  const robots = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/robots.txt"), env);
  assert.equal(robots.status, 200);
  const robotsText = await robots.text();
  assert.ok(robotsText.includes("Sitemap: https://strikegrid-app.pages.dev/sitemap.xml"));
});

test("Pages _worker.js proxies /api/* and /health to UPSTREAM service binding", async () => {
  let seenUrl = "";
  const env = {
    ASSETS: makeAssetsBinding(),
    UPSTREAM: {
      async fetch(req) {
        seenUrl = req.url;
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json", "X-Frame-Options": "DENY" },
        });
      },
    },
  };

  const resp = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/api/leaderboard"), env);
  assert.equal(resp.status, 200);
  assert.ok(seenUrl.endsWith("/api/leaderboard"));
  assert.equal(resp.headers.get("X-Frame-Options"), null);
});

test("Pages _worker.js returns real HTTP 404 + X-Robots-Tag: noindex, nofollow for unknown routes", async () => {
  const resp = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/nonexistent-sector"), {
    ASSETS: makeAssetsBinding(),
  });
  assert.equal(resp.status, 404);
  assert.equal(resp.headers.get("X-Robots-Tag"), "noindex, nofollow");
  const html = await resp.text();
  assert.ok(html.includes("<h1>Page not found</h1>"));
});

test("Pages _worker.js returns HTTP 404 text/plain for missing static assets", async () => {
  const env = {
    ASSETS: {
      async fetch() {
        return new Response("<!doctype html><html><body>StrikeGrid</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    },
  };
  for (const asset of ["/missing-asset.js", "/assets/does-not-exist.css", "/nope.png", "/foo.json", "/bar.wasm", "/test.map", "/bad.svg"]) {
    const resp = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev" + asset), env);
    assert.equal(resp.status, 404, asset);
    assert.equal(resp.headers.get("X-Robots-Tag"), "noindex, nofollow", asset);
    const ct = resp.headers.get("Content-Type") || "";
    assert.equal(ct.includes("text/plain"), true, asset);
    assert.equal(ct.includes("text/html"), false, asset);
  }
});

test("Pages _worker.js serves legal routes with unique titles and canonical links", async () => {
  const env = {
    ASSETS: {
      async fetch() {
        return new Response("<!doctype html><html><head><title>StrikeGrid</title></head><body>StrikeGrid</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    },
  };
  const terms = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/terms"), env);
  assert.equal(terms.status, 200);
  const termsHtml = await terms.text();
  assert.equal(termsHtml.includes("<title>Terms of Service — StrikeGrid</title>"), true);
  assert.equal(termsHtml.includes('rel="canonical" href="https://strikegrid-app.pages.dev/terms"'), true);

  const privacy = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/privacy"), env);
  const privacyHtml = await privacy.text();
  assert.equal(privacy.status, 200);
  assert.equal(privacyHtml.includes("<title>Privacy Policy — StrikeGrid</title>"), true);

  const refund = await pagesWorker.fetch(new Request("https://strikegrid-app.pages.dev/refund"), env);
  const refundHtml = await refund.text();
  assert.equal(refund.status, 200);
  assert.equal(refundHtml.includes("<title>Refund Policy — StrikeGrid</title>"), true);
});
