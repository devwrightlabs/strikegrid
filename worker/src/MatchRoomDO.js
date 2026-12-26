// Cloudflare Durable Object for StrikeGrid 4v4 real-time multiplayer rooms.
// Manages WebSocket peers, team balancing (Alpha vs Omega), bot backfill counts,
// and match score/timer state sync.

const MAX_PLAYERS = 8;
const TEAM_SIZE = 4;

export class MatchRoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.peers = new Map(); // id -> { ws, id, username, team, weapon, hp, shield, kills, deaths, x, y, z, yaw, pitch }
    this.roomCode = "SG-0000";
    this.mode = "standard"; // "standard" (300s) | "blitz" (180s)
    this.alphaScore = 0;
    this.omegaScore = 0;
    this.matchEndsAt = Date.now() + 300_000;
  }

  getRoomSummary() {
    const players = Array.from(this.peers.values()).map((p) => ({
      id: p.id,
      username: p.username,
      team: p.team,
      weapon: p.weapon,
      kills: p.kills,
      deaths: p.deaths,
    }));
    const alphaHumans = players.filter((p) => p.team === "alpha").length;
    const omegaHumans = players.filter((p) => p.team === "omega").length;
    const humanCount = players.length;
    return {
      roomCode: this.roomCode,
      wsReady: true,
      mode: this.mode,
      humanCount,
      maxPlayers: MAX_PLAYERS,
      botSlots: Math.max(0, MAX_PLAYERS - humanCount),
      alphaBots: Math.max(0, TEAM_SIZE - alphaHumans),
      omegaBots: Math.max(0, TEAM_SIZE - omegaHumans),
      alphaScore: this.alphaScore,
      omegaScore: this.omegaScore,
      remainingSec: Math.max(0, Math.ceil((this.matchEndsAt - Date.now()) / 1000)),
      players,
    };
  }

  pickTeam() {
    let alpha = 0;
    let omega = 0;
    for (const p of this.peers.values()) {
      if (p.team === "alpha") alpha++;
      else omega++;
    }
    return alpha <= omega ? "alpha" : "omega";
  }

  broadcast(payload, excludeId = null) {
    const msg = JSON.stringify(payload);
    for (const [id, peer] of this.peers.entries()) {
      if (id === excludeId) continue;
      try {
        peer.ws?.send(msg);
      } catch {
        // Ignore broken sockets; close handler cleans up
      }
    }
  }

  handlePeerJoin(peerId, ws, meta = {}) {
    if (this.peers.size >= MAX_PLAYERS) {
      return { ok: false, error: "ROOM_FULL" };
    }
    const team = meta.team === "alpha" || meta.team === "omega" ? meta.team : this.pickTeam();
    const peer = {
      ws,
      id: peerId,
      username: String(meta.username || `Pilot-${peerId.slice(0, 4)}`).slice(0, 24),
      team,
      weapon: String(meta.weapon || "vx47"),
      hp: 100,
      shield: 50,
      kills: 0,
      deaths: 0,
      x: team === "alpha" ? -18 : 18,
      y: 1.7,
      z: 0,
      yaw: team === "alpha" ? -Math.PI / 2 : Math.PI / 2,
      pitch: 0,
    };
    this.peers.set(peerId, peer);
    const summary = this.getRoomSummary();
    this.broadcast({ type: "room_update", summary });
    return { ok: true, peer, summary };
  }

  handlePeerLeave(peerId) {
    if (!this.peers.has(peerId)) return;
    this.peers.delete(peerId);
    this.broadcast({ type: "peer_left", id: peerId, summary: this.getRoomSummary() });
  }

  handlePeerMessage(peerId, raw) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    let msg;
    try {
      msg = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== "string") return;

    switch (msg.type) {
      case "state": {
        if (Number.isFinite(msg.x)) peer.x = msg.x;
        if (Number.isFinite(msg.y)) peer.y = msg.y;
        if (Number.isFinite(msg.z)) peer.z = msg.z;
        if (Number.isFinite(msg.yaw)) peer.yaw = msg.yaw;
        if (Number.isFinite(msg.pitch)) peer.pitch = msg.pitch;
        if (typeof msg.weapon === "string") peer.weapon = msg.weapon;
        if (Number.isFinite(msg.hp)) peer.hp = msg.hp;
        if (Number.isFinite(msg.shield)) peer.shield = msg.shield;
        this.broadcast(
          {
            type: "peer_state",
            id: peer.id,
            username: peer.username,
            team: peer.team,
            x: peer.x,
            y: peer.y,
            z: peer.z,
            yaw: peer.yaw,
            pitch: peer.pitch,
            weapon: peer.weapon,
            hp: peer.hp,
            shield: peer.shield,
          },
          peerId
        );
        break;
      }
      case "fire": {
        this.broadcast({ type: "peer_fire", id: peer.id, weapon: peer.weapon, origin: msg.origin, dir: msg.dir }, peerId);
        break;
      }
      case "kill": {
        peer.kills += 1;
        if (peer.team === "alpha") this.alphaScore += 1;
        else this.omegaScore += 1;
        const victim = this.peers.get(msg.victimId);
        if (victim) victim.deaths += 1;
        this.broadcast({
          type: "kill_event",
          killerId: peer.id,
          killerName: peer.username,
          killerTeam: peer.team,
          victimName: msg.victimName || victim?.username || "Operator",
          weapon: msg.weapon || peer.weapon,
          alphaScore: this.alphaScore,
          omegaScore: this.omegaScore,
        });
        break;
      }
      case "ping": {
        try {
          peer.ws?.send(JSON.stringify({ type: "pong", ts: Date.now() }));
        } catch {
          // ignore
        }
        break;
      }
      default:
        break;
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const codeParam = url.searchParams.get("code");
    if (codeParam) this.roomCode = codeParam.toUpperCase().slice(0, 12);
    const modeParam = url.searchParams.get("mode");
    if (modeParam === "blitz" || modeParam === "standard") {
      if (this.peers.size === 0) {
        this.mode = modeParam;
        this.matchEndsAt = Date.now() + (modeParam === "blitz" ? 180_000 : 300_000);
      }
    }

    const rematchCode = url.searchParams.get("rematch");
    if (request.method === "POST" && rematchCode) {
      const nextCode = rematchCode.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
      this.broadcast({
        type: "rematch",
        roomCode: nextCode,
        fromRoom: this.roomCode,
        inviteUrl: `https://strikegrid-app.pages.dev/?room=${encodeURIComponent(nextCode)}`,
      });
      return new Response(
        JSON.stringify({ ok: true, roomCode: nextCode, fromRoom: this.roomCode, peers: this.peers.size }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      if (this.peers.size >= MAX_PLAYERS) {
        return new Response(JSON.stringify({ error: "ROOM_FULL" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      const peerId = crypto.randomUUID().slice(0, 8);
      const username = url.searchParams.get("username") || `Pilot-${peerId.slice(0, 4)}`;
      const weapon = url.searchParams.get("weapon") || "vx47";
      const joinResult = this.handlePeerJoin(peerId, server, { username, weapon });

      server.send(
        JSON.stringify({
          type: "welcome",
          peerId,
          team: joinResult.peer.team,
          summary: joinResult.summary,
        })
      );

      server.addEventListener("message", (evt) => {
        this.handlePeerMessage(peerId, evt.data);
      });
      server.addEventListener("close", () => {
        this.handlePeerLeave(peerId);
      });
      server.addEventListener("error", () => {
        this.handlePeerLeave(peerId);
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response(JSON.stringify(this.getRoomSummary()), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
}
