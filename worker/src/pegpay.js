// Public PegPay SDK / API client for StrikeGrid Cloudflare Worker.
// Uses Service Binding env.PEGPAY (https://pegpay.internal) when present to avoid
// Cloudflare pages.dev -> pages.dev 1042 loopback issues, with HTTP fallback.

export const DEFAULT_PEGPAY_API_URL = "https://pi-gateway-app.pages.dev";
export const DEFAULT_FALLBACK_PI_USD_RATE = 0.5;
const PEGPAY_TIMEOUT_MS = 4500;
const LAST_KNOWN_TTL_MS = 15 * 60 * 1000;
const PEGPAY_SERVICE_ORIGIN = "https://pegpay.internal";
const PEGPAY_SERVICE_CACHE_KEY = "service:PEGPAY";

const lastKnownRates = new Map();

export function resetPegPayRateCache() {
  lastKnownRates.clear();
}

export const SHOP_CATALOG_ITEMS = [
  {
    id: "skin_solar_flare_ar",
    name: "Solar Flare VX-47",
    category: "skin",
    weaponId: "vx47",
    usdAnchor: 4.99,
    description: "Animated amber-core finish with custom solar tracer trail for the VX-47 Assault Rifle.",
    accent: "#f59e0b",
    badge: "Cosmetic Skin",
  },
  {
    id: "skin_obsidian_pulse_smg",
    name: "Obsidian Pulse Kestrel",
    category: "skin",
    weaponId: "kestrel",
    usdAnchor: 4.99,
    description: "Stealth matte chassis with cyan pulse telemetry rails for the Kestrel SMG.",
    accent: "#06b6d4",
    badge: "Cosmetic Skin",
  },
  {
    id: "skin_neon_grid_sniper",
    name: "Neon Grid Longshot",
    category: "skin",
    weaponId: "longshot",
    usdAnchor: 6.99,
    description: "Holographic rangefinder barrel and electric cyan beam for the Longshot Rail-Sniper.",
    accent: "#38bdf8",
    badge: "Mythic Skin",
  },
  {
    id: "season1_battle_pass",
    name: "Season 1 Apex Pass",
    category: "pass",
    weaponId: null,
    usdAnchor: 9.99,
    description: "Unlock 30 cosmetic tiers, operator visor tints, killfeed emblems, and seasonal rank badges.",
    accent: "#22d3ee",
    badge: "Season Pass",
  },
  {
    id: "private_squad_pass",
    name: "Private Squad Room Pass",
    category: "pass",
    weaponId: null,
    usdAnchor: 2.99,
    description: "Host password-locked 4v4 scrimmage rooms with custom match timers and spectator slots.",
    accent: "#fbbf24",
    badge: "Squad Hosting",
  },
];

function decimalToScaled(value, scale) {
  let s = typeof value === "number" ? String(value) : String(value).trim();
  if (/e/i.test(s)) s = Number(value).toFixed(scale + 6);
  let neg = false;
  if (s.startsWith("-")) {
    neg = true;
    s = s.slice(1);
  }
  if (!/^\d*(\.\d*)?$/.test(s) || s === "" || s === ".") {
    throw new RangeError("Invalid decimal: " + value);
  }
  const parts = s.split(".");
  const w = parts[0];
  const f = parts[1] || "";
  const frac = (f + "0".repeat(scale)).slice(0, scale);
  let n = BigInt(w || "0") * 10n ** BigInt(scale) + BigInt(frac || "0");
  if (f.length > scale && Number(f[scale]) >= 5) n += 1n;
  return neg ? -n : n;
}

function ceilDivBig(a, b) {
  return (a + b - 1n) / b;
}

function scaledToNumber(n, scale) {
  const neg = n < 0n;
  const a = neg ? -n : n;
  const base = 10n ** BigInt(scale);
  const v = Number(a / base) + Number(a % base) / Number(base);
  return neg ? -v : v;
}

export function formatPi2(n) {
  if (!Number.isFinite(n) || n < 0) return "0.00";
  return (Math.round(n * 100) / 100).toFixed(2);
}

export function quoteUsdInPi(usdAmount, piUsdRate, buffer = 0) {
  const cents = decimalToScaled(usdAmount, 2);
  const rate = decimalToScaled(piUsdRate, 12);
  const buf = decimalToScaled(buffer, 6);
  if (rate <= 0n) throw new RangeError("piUsdRate must be positive");
  const numerator = cents * (1_000_000n + buf) * 1_000_000_000_000n;
  const denominator = 100n * rate;
  const microPi = ceilDivBig(numerator, denominator);
  const piAmount = scaledToNumber(microPi, 6);
  return { piAmount, pricePi: formatPi2(piAmount), stroops: (microPi * 10n).toString() };
}

export function getPegPayConfig(env) {
  const rawUrl = typeof env?.PEGPAY_API_URL === "string" ? env.PEGPAY_API_URL.trim() : "";
  const baseUrl = (rawUrl || DEFAULT_PEGPAY_API_URL).replace(/\/+$/, "");
  const apiKey = typeof env?.PEGPAY_API_KEY === "string" ? env.PEGPAY_API_KEY.trim() : "";
  const useBinding = Boolean(env?.PEGPAY && typeof env.PEGPAY.fetch === "function");
  return {
    baseUrl: useBinding ? PEGPAY_SERVICE_ORIGIN : baseUrl,
    cacheKey: useBinding ? PEGPAY_SERVICE_CACHE_KEY : baseUrl,
    apiKey,
    useBinding,
    binding: useBinding ? env.PEGPAY : null,
  };
}

function pegpayFetch(cfg, url, init) {
  if (cfg.useBinding) return cfg.binding.fetch(url, init);
  return fetch(url, init);
}

function extractPiUsdRate(payload) {
  if (!payload || typeof payload !== "object") return null;
  const candidates = [
    payload.piUsdRate,
    payload.price,
    payload.rate,
    payload.usdPerPi,
    payload.data?.piUsdRate,
    payload.data?.price,
    payload.data?.rate,
  ];
  for (const c of candidates) {
    const num = Number(c);
    if (Number.isFinite(num) && num > 0 && num < 10000) return num;
  }
  return null;
}

export async function fetchPegPayRate(env) {
  const cfg = getPegPayConfig(env);
  const url = `${cfg.baseUrl}/v1/dashboard/price`;
  try {
    const resp = await pegpayFetch(cfg, url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(PEGPAY_TIMEOUT_MS),
    });
    if (!resp.ok) {
      throw new Error(`PegPay HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const rate = extractPiUsdRate(data);
    if (!rate) {
      throw new Error("PegPay response missing valid Pi/USD rate");
    }
    lastKnownRates.set(cfg.cacheKey, { rate, fetchedAt: Date.now() });
    return {
      piUsdRate: rate,
      rateSource: "pegpay",
      transport: cfg.useBinding ? "service-binding" : "http",
    };
  } catch (err) {
    const cached = lastKnownRates.get(cfg.cacheKey);
    if (cached && Date.now() - cached.fetchedAt < LAST_KNOWN_TTL_MS) {
      return {
        piUsdRate: cached.rate,
        rateSource: "cached",
        transport: cfg.useBinding ? "service-binding" : "http",
        error: err instanceof Error ? err.message : String(err),
      };
    }
    return {
      piUsdRate: DEFAULT_FALLBACK_PI_USD_RATE,
      rateSource: "fallback",
      transport: cfg.useBinding ? "service-binding" : "http",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function createPegPayQuote(env, item) {
  const cfg = getPegPayConfig(env);
  const rateInfo = await fetchPegPayRate(env);
  const localQuote = quoteUsdInPi(item.usdAnchor, rateInfo.piUsdRate);

  if (cfg.apiKey) {
    try {
      const resp = await pegpayFetch(cfg, `${cfg.baseUrl}/v1/quotes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          amountUsd: item.usdAnchor,
          memo: `StrikeGrid: ${item.name}`,
          metadata: { itemId: item.id, app: "strikegrid" },
        }),
        signal: AbortSignal.timeout(PEGPAY_TIMEOUT_MS),
      });
      if (resp.ok) {
        const data = await resp.json();
        const piAmount = Number(data.piAmount ?? data.amountPi ?? localQuote.piAmount);
        if (Number.isFinite(piAmount) && piAmount > 0) {
          return {
            quoteId: data.quoteId || data.id || `sgq_${crypto.randomUUID().slice(0, 12)}`,
            piAmount,
            pricePi: formatPi2(piAmount),
            rateSource: "pegpay",
            transport: rateInfo.transport,
            expiresAt: data.expiresAt || new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          };
        }
      }
    } catch {
      // Fall through to rate-derived quote
    }
  }

  return {
    quoteId: `sgq_${crypto.randomUUID().slice(0, 12)}`,
    piAmount: localQuote.piAmount,
    pricePi: localQuote.pricePi,
    rateSource: rateInfo.rateSource,
    transport: rateInfo.transport,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };
}

export async function getQuotedCatalog(env) {
  const rateInfo = await fetchPegPayRate(env);
  const items = SHOP_CATALOG_ITEMS.map((item) => {
    const q = quoteUsdInPi(item.usdAnchor, rateInfo.piUsdRate);
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      weaponId: item.weaponId,
      description: item.description,
      accent: item.accent,
      badge: item.badge,
      piAmount: q.piAmount,
      pricePi: q.pricePi,
      displayPrice: `~${q.pricePi} Pi`,
    };
  });

  return {
    items,
    rateSource: rateInfo.rateSource,
    transport: rateInfo.transport,
    nonCustodial: true,
    attribution: "Powered by PegPay",
    quotedAt: new Date().toISOString(),
  };
}
