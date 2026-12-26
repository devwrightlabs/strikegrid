// API client for StrikeGrid backend endpoints.

export interface LeaderboardEntry {
  rank: number;
  uid: string;
  username: string;
  kills: number;
  deaths: number;
  kd: number;
  wins: number;
  matchesPlayed: number;
  bestStreak: number;
  rankPoints: number;
  rankTier: string;
  tierColor: string;
}

export interface LeaderboardResponse {
  season: string;
  source: string;
  standings: LeaderboardEntry[];
}

export interface ShopCatalogItem {
  id: string;
  name: string;
  category: "skin" | "pass";
  weaponId: string | null;
  description: string;
  accent: string;
  badge: string;
  piAmount: number;
  pricePi: string;
  displayPrice: string;
}

export interface ShopCatalogResponse {
  items: ShopCatalogItem[];
  rateSource: string;
  transport: string;
  nonCustodial: boolean;
  attribution: string;
  quotedAt: string;
}

export interface MatchReportPayload {
  uid: string;
  username: string;
  roomCode: string;
  mode: "standard" | "blitz";
  team: "alpha" | "omega";
  won: boolean;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  topStreak: number;
}

export interface MatchReportResponse {
  recorded: boolean;
  mode: "standard" | "blitz";
  pointsDelta: number;
  blitzBonus: number;
  rankTier: string;
  tierColor: string;
}

export async function fetchLeaderboard(): Promise<LeaderboardResponse> {
  const resp = await fetch("/api/leaderboard", { headers: { Accept: "application/json" } });
  if (!resp.ok) throw new Error(`Leaderboard HTTP ${resp.status}`);
  return resp.json();
}

export async function fetchShopCatalog(): Promise<ShopCatalogResponse> {
  const resp = await fetch("/api/shop/catalog", { headers: { Accept: "application/json" } });
  if (!resp.ok) throw new Error(`Catalog HTTP ${resp.status}`);
  return resp.json();
}

export async function requestShopCheckout(itemId: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const resp = await fetch("/api/shop/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemId }),
  });
  const data = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, data };
}

export async function submitMatchReport(payload: MatchReportPayload): Promise<MatchReportResponse | null> {
  try {
    const resp = await fetch("/api/matches/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return null;
    return resp.json();
  } catch {
    return null;
  }
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SG-${suffix}`;
}
