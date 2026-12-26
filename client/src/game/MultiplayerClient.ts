// Optional WebSocket multiplayer sync client connecting to MatchRoomDO (/api/rooms/:code/ws).
// Probes GET /api/rooms/:code first and only opens WebSocket when wsReady is true,
// keeping local 4v4 AI bot matches completely clean with zero console errors.

export interface RoomPeerState {
  id: string;
  username: string;
  team: "alpha" | "omega";
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weapon: string;
  hp: number;
  shield: number;
}

export interface RoomSummary {
  roomCode: string;
  mode: string;
  wsReady?: boolean;
  humanCount: number;
  botSlots: number;
  alphaScore: number;
  omegaScore: number;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private closed = false;
  public connected = false;
  public peerId: string | null = null;
  public onSummary?: (summary: RoomSummary) => void;
  public onPeerState?: (peer: RoomPeerState) => void;
  public onPeerLeft?: (id: string) => void;

  async connect(roomCode: string, username: string, mode: "standard" | "blitz", weapon: string) {
    if (typeof window === "undefined") return;
    this.closed = false;
    try {
      const probe = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}?mode=${mode}`, {
        headers: { Accept: "application/json" },
      });
      if (!probe.ok || this.closed) return;
      const summary = (await probe.json()) as RoomSummary;
      this.onSummary?.(summary);
      if (!summary.wsReady || this.closed) return;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${proto}//${window.location.host}/api/rooms/${encodeURIComponent(roomCode)}/ws?username=${encodeURIComponent(username)}&mode=${mode}&weapon=${weapon}`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener("open", () => {
        this.connected = true;
      });
      ws.addEventListener("close", () => {
        this.connected = false;
      });
      ws.addEventListener("error", () => {
        this.connected = false;
      });
      ws.addEventListener("message", (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === "welcome") {
            this.peerId = msg.peerId;
            if (msg.summary) this.onSummary?.(msg.summary);
          } else if (msg.type === "room_update" && msg.summary) {
            this.onSummary?.(msg.summary);
          } else if (msg.type === "peer_state") {
            this.onPeerState?.(msg as RoomPeerState);
          } else if (msg.type === "peer_left") {
            this.onPeerLeft?.(msg.id);
            if (msg.summary) this.onSummary?.(msg.summary);
          }
        } catch {
          // ignore malformed frames
        }
      });
    } catch {
      this.connected = false;
    }
  }

  sendState(state: { x: number; y: number; z: number; yaw: number; pitch: number; weapon: string; hp: number; shield: number }) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify({ type: "state", ...state }));
    } catch {
      // ignore
    }
  }

  sendKill(victimName: string, weapon: string) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify({ type: "kill", victimName, weapon }));
    } catch {
      // ignore
    }
  }

  disconnect() {
    this.closed = true;
    this.connected = false;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
