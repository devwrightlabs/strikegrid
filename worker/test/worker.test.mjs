import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { MatchRoomDO } from "../src/MatchRoomDO.js";
import { resetPegPayRateCache } from "../src/pegpay.js";
import { computeRankTier, normalizeLeaderboardRows } from "../src/leaderboard.js";

test("POST /api/auth/pi returns 400 when accessToken is missing", async () => {
  const resp = await worker.fetch(
    new Request("https://strikegrid.test/api/auth/pi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }),
    {}
  );
  assert.equal(resp.status, 400);
});

test("POST /api/auth/pi verifies token via /v2/me and ignores spoofed body fields", async () => {
  const origFetch = globalThis.fetch;
  let capturedAuth = "";
  let capturedUrl = "";
  globalThis.fetch = async (url, init) => {
    capturedUrl = String(url);
    capturedAuth = init?.headers?.Authorization || "";
    return new Response(JSON.stringify({ uid: "pi-uid-real-99", username: "RealPioneer" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    const resp = await worker.fetch(
      new Request("https://strikegrid.test/api/auth/pi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: "valid-token-xyz",
          uid: "spoofed-uid",
          username: "SpoofedAdmin",
        }),
      }),
      { PI_API_URL: "https://mock-pi.internal" }
    );
    assert.equal(resp.status, 200);
    assert.equal(capturedUrl, "https://mock-pi.internal/v2/me");
    assert.equal(capturedAuth, "Bearer valid-token-xyz");
    const data = await resp.json();
    assert.deepEqual(data.user, { uid: "pi-uid-real-99", username: "RealPioneer" });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("POST /api/pi/auth/v1/login returns 401 on invalid Pi token", async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("Unauthorized", { status: 401 });
  try {
    const resp = await worker.fetch(
      new Request("https://strikegrid.test/api/pi/auth/v1/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: "bad-token" }),
      }),
      { PI_API_URL: "https://mock-pi.internal" }
    );
    assert.equal(resp.status, 401);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("GET /api/shop/catalog uses env.PEGPAY Service Binding when present (Pi-only display, zero USD)", async () => {
  resetPegPayRateCache();
  let bindingUrl = "";
  const env = {
    PEGPAY: {
      async fetch(url) {
        bindingUrl = String(url);
        return new Response(JSON.stringify({ piUsdRate: 0.25 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  };
  const resp = await worker.fetch(new Request("https://strikegrid.test/api/shop/catalog"), env);
  assert.equal(resp.status, 200);
  assert.equal(bindingUrl, "https://pegpay.internal/v1/dashboard/price");
  const data = await resp.json();
  assert.equal(data.rateSource, "pegpay");
  assert.equal(data.transport, "service-binding");
  assert.equal(data.attribution, "Powered by PegPay");
  assert.equal(data.nonCustodial, true);
  assert.ok(data.items.length >= 5);
  for (const item of data.items) {
    assert.match(item.displayPrice, /^~\d+\.\d{2} Pi$/);
    assert.equal(item.displayPrice.includes("$"), false);
  }
});

test("GET /api/shop/catalog falls back gracefully when HTTP PegPay is unreachable", async () => {
  resetPegPayRateCache();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("Network down");
  };
  try {
    const resp = await worker.fetch(
      new Request("https://strikegrid.test/api/shop/catalog"),
      { PEGPAY_API_URL: "https://unreachable.pegpay.test" }
    );
    assert.equal(resp.status, 200);
    const data = await resp.json();
    assert.equal(data.rateSource, "fallback");
    assert.equal(data.transport, "http");
    assert.ok(data.items.length >= 5);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("POST /api/shop/checkout fails closed with 503 BILLING_RAIL_UNAVAILABLE when keys unset", async () => {
  const resp = await worker.fetch(
    new Request("https://strikegrid.test/api/shop/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: "season1_battle_pass" }),
    }),
    {}
  );
  assert.equal(resp.status, 503);
  const data = await resp.json();
  assert.equal(data.error, "BILLING_RAIL_UNAVAILABLE");
});

test("Leaderboard sorting, K/D math, and rank tier thresholds", () => {
  assert.equal(computeRankTier(200).tier, "Bronze");
  assert.equal(computeRankTier(450).tier, "Silver");
  assert.equal(computeRankTier(950).tier, "Gold");
  assert.equal(computeRankTier(1700).tier, "Platinum");
  assert.equal(computeRankTier(2600).tier, "Apex");

  const sorted = normalizeLeaderboardRows([
    { uid: "b", username: "Beta", kills: 20, deaths: 10, wins: 2, rankPoints: 500 },
    { uid: "a", username: "Alpha", kills: 50, deaths: 0, wins: 8, rankPoints: 1800 },
  ]);
  assert.equal(sorted[0].uid, "a");
  assert.equal(sorted[0].rank, 1);
  assert.equal(sorted[0].kd, 50);
  assert.equal(sorted[0].rankTier, "Platinum");
  assert.equal(sorted[1].kd, 2);
});

test("MatchRoomDO balances teams, computes 4v4 bot backfill, and syncs kills", () => {
  const room = new MatchRoomDO({}, {});
  room.roomCode = "SG-TEST";
  const sentA = [];
  const sentB = [];
  const wsA = { send: (m) => sentA.push(JSON.parse(m)) };
  const wsB = { send: (m) => sentB.push(JSON.parse(m)) };

  const join1 = room.handlePeerJoin("p1", wsA, { username: "PilotOne" });
  assert.equal(join1.ok, true);
  assert.equal(join1.peer.team, "alpha");
  assert.equal(join1.summary.humanCount, 1);
  assert.equal(join1.summary.botSlots, 7);
  assert.equal(join1.summary.alphaBots, 3);
  assert.equal(join1.summary.omegaBots, 4);

  const join2 = room.handlePeerJoin("p2", wsB, { username: "PilotTwo" });
  assert.equal(join2.peer.team, "omega");
  assert.equal(join2.summary.humanCount, 2);
  assert.equal(join2.summary.botSlots, 6);

  room.handlePeerMessage("p1", { type: "kill", victimId: "p2", weapon: "vx47" });
  const summary = room.getRoomSummary();
  assert.equal(summary.alphaScore, 1);
  assert.equal(sentB.some((m) => m.type === "kill_event" && m.alphaScore === 1), true);

  room.handlePeerLeave("p2");
  assert.equal(room.getRoomSummary().humanCount, 1);
  assert.equal(room.getRoomSummary().botSlots, 7);
});

test("POST /api/rooms/create and rematch return SG invite codes", async () => {
  const created = await worker.fetch(new Request("https://strikegrid.test/api/rooms/create", { method: "POST" }), {});
  assert.equal(created.status, 200);
  const createdData = await created.json();
  assert.match(createdData.roomCode, /^SG-[A-Z0-9]{4}$/);
  assert.equal(createdData.inviteUrl, "https://strikegrid-app.pages.dev/?room=" + createdData.roomCode);

  const rematch = await worker.fetch(
    new Request("https://strikegrid.test/api/rooms/SG-ABCD/rematch", { method: "POST" }),
    {}
  );
  assert.equal(rematch.status, 200);
  const rematchData = await rematch.json();
  assert.match(rematchData.roomCode, /^SG-[A-Z0-9]{4}$/);
  assert.equal(rematchData.fromRoom, "SG-ABCD");
  assert.equal(rematchData.inviteUrl.includes(rematchData.roomCode), true);
});

test("MatchRoomDO broadcasts rematch invite to connected squadmates", async () => {
  const room = new MatchRoomDO({}, {});
  room.roomCode = "SG-OLD1";
  const sent = [];
  room.handlePeerJoin("p1", { send: (m) => sent.push(JSON.parse(m)) }, { username: "PilotOne" });
  const resp = await room.fetch(new Request("https://match.internal/rematch?code=SG-OLD1&rematch=SG-NEW9", { method: "POST" }));
  assert.equal(resp.status, 200);
  assert.equal(sent.some((m) => m.type === "rematch" && m.roomCode === "SG-NEW9"), true);
});

test("POST /api/matches/report returns recorded false when D1 is unbound", async () => {
  const resp = await worker.fetch(
    new Request("https://strikegrid.test/api/matches/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: "pi-user-1",
        username: "Pilot",
        mode: "blitz",
        won: true,
        kills: 4,
        deaths: 1,
        shotsFired: 20,
        shotsHit: 8,
        topStreak: 3,
      }),
    }),
    {}
  );
  assert.equal(resp.status, 200);
  const data = await resp.json();
  assert.equal(data.recorded, false);
  assert.equal(data.persisted, false);
  assert.equal(data.mode, "local_only");
});
