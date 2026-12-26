// StrikeGrid Cloudflare Worker API + Durable Object Router.
import { MatchRoomDO } from "./MatchRoomDO.js";
import { SHOP_CATALOG_ITEMS, createPegPayQuote, getQuotedCatalog } from "./pegpay.js";
import { SEEDED_RIVAL_STANDINGS, computeRankTier, normalizeLeaderboardRows } from "./leaderboard.js";

export { MatchRoomDO };

const CSP =
  "default-src 'self'; script-src 'self' https://sdk.minepi.com; connect-src 'self' wss: https://socialchain.app https://sdk.minepi.com https://api.minepi.com; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' https://*.pinet.com https://*.minepi.com https://*.piappengine.com https://*.staging.piappengine.com; base-uri 'self'; form-action 'self'";

const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

function securityHeaders(extra = {}) {
  return {
    "Content-Security-Policy": CSP,
    "Permissions-Policy": PERMISSIONS_POLICY,
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...extra,
  };
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: securityHeaders({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }),
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function handlePiAuth(request, env) {
  const body = await readJsonBody(request);
  const accessToken = typeof body?.accessToken === "string" ? body.accessToken.trim() : "";
  if (!accessToken) {
    return json({ error: "MISSING_ACCESS_TOKEN", message: "Pi accessToken is required." }, 400);
  }

  const piApiBase = (typeof env?.PI_API_URL === "string" && env.PI_API_URL.trim()
    ? env.PI_API_URL.trim()
    : "https://api.minepi.com"
  ).replace(/\/+$/, "");

  let piRes;
  try {
    piRes = await fetch(`${piApiBase}/v2/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    return json(
      { error: "PI_AUTH_UPSTREAM_ERROR", message: err instanceof Error ? err.message : "Failed to reach Pi API." },
      502
    );
  }

  if (!piRes.ok) {
    return json({ error: "INVALID_PI_TOKEN", message: "Pi Network rejected the access token." }, 401);
  }

  let piUser;
  try {
    piUser = await piRes.json();
  } catch {
    return json({ error: "INVALID_PI_PROFILE", message: "Invalid JSON from Pi /v2/me." }, 401);
  }

  const uid = typeof piUser?.uid === "string" ? piUser.uid.trim() : "";
  const username = typeof piUser?.username === "string" ? piUser.username.trim() : "";
  if (!uid || !username) {
    return json({ error: "INVALID_PI_IDENTITY", message: "Pi /v2/me response missing uid or username." }, 401);
  }

  // Strictly trust ONLY Pi's returned uid & username (never client-supplied body fields).
  if (env?.DB) {
    try {
      await env.DB.prepare(
        "INSERT INTO players (uid, username, last_seen_at) VALUES (?, ?, datetime('now')) ON CONFLICT(uid) DO UPDATE SET username = excluded.username, last_seen_at = datetime('now')"
      )
        .bind(uid, username)
        .run();
    } catch {
      // Non-fatal if D1 migration is held
    }
  }

  return json({
    authenticated: true,
    user: { uid, username },
  });
}

async function handleLeaderboard(env) {
  if (env?.DB) {
    try {
      const res = await env.DB.prepare(
        "SELECT uid, username, kills, deaths, wins, matches_played, best_streak, rank_points FROM leaderboard_stats WHERE season = 'S1' ORDER BY rank_points DESC, kills DESC LIMIT 25"
      ).all();
      if (Array.isArray(res?.results) && res.results.length > 0) {
        return json({
          season: "S1",
          source: "d1",
          standings: normalizeLeaderboardRows(res.results),
        });
      }
    } catch {
      // Fall back to seeded standings when D1 table isn't migrated yet
    }
  }

  return json({
    season: "S1",
    source: "seeded",
    standings: normalizeLeaderboardRows(SEEDED_RIVAL_STANDINGS),
  });
}

async function handleMatchReport(request, env) {
  const body = await readJsonBody(request);
  if (!body || typeof body !== "object") {
    return json({ error: "INVALID_PAYLOAD" }, 400);
  }
  const uid = typeof body.uid === "string" && body.uid.trim() ? body.uid.trim().slice(0, 64) : "guest";
  const username = typeof body.username === "string" && body.username.trim() ? body.username.trim().slice(0, 32) : "GuestPilot";
  const mode = body.mode === "blitz" ? "blitz" : "standard";
  const won = Boolean(body.won);
  const kills = Math.max(0, Math.min(200, Math.floor(Number(body.kills) || 0)));
  const deaths = Math.max(0, Math.min(200, Math.floor(Number(body.deaths) || 0)));
  const shotsFired = Math.max(0, Math.min(5000, Math.floor(Number(body.shotsFired) || 0)));
  const shotsHit = Math.max(0, Math.min(shotsFired, Math.floor(Number(body.shotsHit) || 0)));
  const topStreak = Math.max(0, Math.min(50, Math.floor(Number(body.topStreak) || 0)));
  const roomCode = typeof body.roomCode === "string" ? body.roomCode.toUpperCase().slice(0, 12) : "SG-SOLO";

  const blitzBonus = mode === "blitz" ? 45 : 0;
  const pointsDelta = (won ? 85 : 25) + kills * 6 + topStreak * 8 + blitzBonus;

  let persisted = false;
  if (env?.DB && uid !== "guest") {
    try {
      const matchId = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO matches (id, room_code, mode, uid, username, team, won, kills, deaths, shots_fired, shots_hit, top_streak, points_delta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(matchId, roomCode, mode, uid, username, body.team === "omega" ? "omega" : "alpha", won ? 1 : 0, kills, deaths, shotsFired, shotsHit, topStreak, pointsDelta)
        .run();

      await env.DB.prepare(
        `INSERT INTO leaderboard_stats (uid, username, kills, deaths, wins, matches_played, best_streak, rank_points, season, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, 'S1', datetime('now'))
         ON CONFLICT(uid) DO UPDATE SET
           username = excluded.username,
           kills = kills + excluded.kills,
           deaths = deaths + excluded.deaths,
           wins = wins + excluded.wins,
           matches_played = matches_played + 1,
           best_streak = MAX(best_streak, excluded.best_streak),
           rank_points = rank_points + excluded.rank_points,
           updated_at = datetime('now')`
      )
        .bind(uid, username, kills, deaths, won ? 1 : 0, topStreak, 100 + pointsDelta)
        .run();
      persisted = true;
    } catch {
      persisted = false;
    }
  }

  const estimatedTotalPoints = 400 + pointsDelta;
  const tierInfo = computeRankTier(estimatedTotalPoints);

  return json({
    recorded: persisted,
    persisted,
    mode: persisted ? mode : "local_only",
    matchMode: mode,
    pointsDelta,
    blitzBonus,
    rankTier: tierInfo.tier,
    tierColor: tierInfo.color,
  });
}

async function handleShopCatalog(env) {
  const catalog = await getQuotedCatalog(env);
  return json(catalog);
}

async function handleShopCheckout(request, env) {
  const body = await readJsonBody(request);
  const itemId = typeof body?.itemId === "string" ? body.itemId.trim() : "";
  const item = SHOP_CATALOG_ITEMS.find((i) => i.id === itemId);
  if (!item) {
    return json({ error: "INVALID_ITEM", message: "Unknown armory item." }, 400);
  }

  const hasLivePiKey = typeof env?.PI_API_KEY === "string" && env.PI_API_KEY.trim().length > 0;
  const allowSimulated = env?.ALLOW_SIMULATED_BILLING === "true";

  // Fail closed when live Pi billing rail is not yet configured — never blocks gameplay.
  if (!hasLivePiKey && !allowSimulated) {
    return json(
      {
        error: "BILLING_RAIL_UNAVAILABLE",
        message: "Live Pi checkout is standing by until PI_API_KEY is configured. All 4v4 gameplay modes remain free to play.",
        nonCustodial: true,
        attribution: "Powered by PegPay",
      },
      503
    );
  }

  const quote = await createPegPayQuote(env, item);
  return json({
    status: "quoted",
    item: {
      id: item.id,
      name: item.name,
      category: item.category,
    },
    quote,
    nonCustodial: true,
    attribution: "Powered by PegPay",
  });
}


function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[bytes[i] % chars.length];
  return `SG-${suffix}`;
}

function rematchPayload(roomCode, fromRoom = null) {
  return {
    roomCode,
    fromRoom,
    inviteUrl: `https://strikegrid-app.pages.dev/?room=${encodeURIComponent(roomCode)}`,
    rematch: true,
  };
}

async function notifyRematch(env, fromCode, rematchCode) {
  if (!env?.MATCH_ROOMS) return false;
  try {
    const id = env.MATCH_ROOMS.idFromName(fromCode);
    const stub = env.MATCH_ROOMS.get(id);
    const res = await stub.fetch(
      new Request(
        `https://match.internal/rematch?code=${encodeURIComponent(fromCode)}&rematch=${encodeURIComponent(rematchCode)}`,
        { method: "POST" }
      )
    );
    return res.ok;
  } catch {
    return false;
  }
}

async function handleRoomCreate() {
  const roomCode = generateRoomCode();
  return json(rematchPayload(roomCode));
}

async function handleRematch(request, env, code) {
  const fromRoom = code.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) || "SG-MAIN";
  const roomCode = generateRoomCode();
  const notified = await notifyRematch(env, fromRoom, roomCode);
  return json({ ...rematchPayload(roomCode, fromRoom), notified });
}

async function handleRoomRoute(request, env, code, isWs) {
  const normalizedCode = code.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) || "SG-MAIN";
  if (env?.MATCH_ROOMS) {
    const id = env.MATCH_ROOMS.idFromName(normalizedCode);
    const stub = env.MATCH_ROOMS.get(id);
    const targetUrl = new URL(request.url);
    targetUrl.searchParams.set("code", normalizedCode);
    return stub.fetch(new Request(targetUrl.toString(), request));
  }

  if (isWs) {
    return json({ error: "MULTIPLAYER_DO_UNBOUND", message: "Durable Object MATCH_ROOMS is not bound in this preview." }, 503);
  }

  return json({
    roomCode: normalizedCode,
    wsReady: false,
    mode: "standard",
    humanCount: 1,
    maxPlayers: 8,
    botSlots: 7,
    alphaBots: 3,
    omegaBots: 4,
    alphaScore: 0,
    omegaScore: 0,
    remainingSec: 300,
    players: [],
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: securityHeaders() });
    }

    if (pathname === "/health") {
      return json({ ok: true, service: "strikegrid-worker", version: "1.0.0" });
    }

    if (request.method === "POST" && (pathname === "/api/auth/pi" || pathname === "/api/pi/auth/v1/login")) {
      return handlePiAuth(request, env);
    }

    if (request.method === "GET" && pathname === "/api/leaderboard") {
      return handleLeaderboard(env);
    }

    if (request.method === "POST" && pathname === "/api/matches/report") {
      return handleMatchReport(request, env);
    }

    if (request.method === "GET" && pathname === "/api/shop/catalog") {
      return handleShopCatalog(env);
    }

    if (request.method === "POST" && pathname === "/api/shop/checkout") {
      return handleShopCheckout(request, env);
    }

    if (request.method === "POST" && pathname === "/api/rooms/create") {
      return handleRoomCreate();
    }

    const rematchMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/rematch$/);
    if (rematchMatch && request.method === "POST") {
      return handleRematch(request, env, decodeURIComponent(rematchMatch[1]));
    }

    const roomWsMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/ws$/);
    if (roomWsMatch) {
      return handleRoomRoute(request, env, decodeURIComponent(roomWsMatch[1]), true);
    }

    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
    if (roomMatch && request.method === "GET") {
      return handleRoomRoute(request, env, decodeURIComponent(roomMatch[1]), false);
    }

    return json({ error: "NOT_FOUND", path: pathname }, 404);
  },
};
