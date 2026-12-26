// Ranked Pi Leaderboards & Seasonal Rank Tier logic for StrikeGrid.

export function computeRankTier(rankPoints) {
  const pts = Number(rankPoints) || 0;
  if (pts >= 2500) return { tier: "Apex", color: "#f59e0b" };
  if (pts >= 1600) return { tier: "Platinum", color: "#38bdf8" };
  if (pts >= 900) return { tier: "Gold", color: "#fbbf24" };
  if (pts >= 400) return { tier: "Silver", color: "#cbd5e1" };
  return { tier: "Bronze", color: "#d97706" };
}

export function computeKd(kills, deaths) {
  const k = Math.max(0, Number(kills) || 0);
  const d = Math.max(0, Number(deaths) || 0);
  return Number((k / Math.max(1, d)).toFixed(2));
}

export function normalizeLeaderboardRows(rows) {
  return [...rows]
    .map((r) => {
      const kills = Math.max(0, Number(r.kills) || 0);
      const deaths = Math.max(0, Number(r.deaths) || 0);
      const wins = Math.max(0, Number(r.wins) || 0);
      const matchesPlayed = Math.max(wins, Number(r.matches_played ?? r.matchesPlayed) || 0);
      const rankPoints = Math.max(0, Number(r.rank_points ?? r.rankPoints) || 0);
      const bestStreak = Math.max(0, Number(r.best_streak ?? r.bestStreak) || 0);
      const tierInfo = computeRankTier(rankPoints);
      return {
        uid: String(r.uid),
        username: String(r.username),
        kills,
        deaths,
        kd: computeKd(kills, deaths),
        wins,
        matchesPlayed,
        bestStreak,
        rankPoints,
        rankTier: tierInfo.tier,
        tierColor: tierInfo.color,
      };
    })
    .sort((a, b) => {
      if (b.rankPoints !== a.rankPoints) return b.rankPoints - a.rankPoints;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return b.kd - a.kd;
    })
    .map((row, idx) => ({ rank: idx + 1, ...row }));
}

export const SEEDED_RIVAL_STANDINGS = [
  { uid: "seed-1", username: "ValkyrieNine", kills: 318, deaths: 112, wins: 29, matchesPlayed: 36, bestStreak: 11, rankPoints: 2680 },
  { uid: "seed-2", username: "KestrelPulse", kills: 274, deaths: 121, wins: 24, matchesPlayed: 33, bestStreak: 9, rankPoints: 2140 },
  { uid: "seed-3", username: "IonBreacher", kills: 229, deaths: 130, wins: 19, matchesPlayed: 30, bestStreak: 8, rankPoints: 1690 },
  { uid: "seed-4", username: "GridRunnerX", kills: 186, deaths: 119, wins: 15, matchesPlayed: 27, bestStreak: 7, rankPoints: 1280 },
  { uid: "seed-5", username: "NovaRail", kills: 142, deaths: 108, wins: 12, matchesPlayed: 23, bestStreak: 6, rankPoints: 940 },
  { uid: "seed-6", username: "TacticalEcho", kills: 105, deaths: 98, wins: 8, matchesPlayed: 19, bestStreak: 5, rankPoints: 620 },
  { uid: "seed-7", username: "VectorZero", kills: 78, deaths: 84, wins: 6, matchesPlayed: 16, bestStreak: 4, rankPoints: 340 },
];
