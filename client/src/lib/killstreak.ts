// Killstreak & Multi-Kill announcer state machine for StrikeGrid HUD.

export const MULTI_KILL_WINDOW_MS = 4500;

export type AnnouncerTier = "multi" | "streak" | "legendary";
export type AnnouncerAccent = "cyan" | "amber" | "rose";

export interface StreakCallout {
  headline: string;
  subtitle: string;
  tier: AnnouncerTier;
  accent: AnnouncerAccent;
  sfxType: "multikill" | "streak";
  streak: number;
  multiKill: number;
}

export interface StreakState {
  streak: number;
  bestStreak: number;
  multiKill: number;
  lastKillAt: number | null;
}

export function createStreakState(): StreakState {
  return {
    streak: 0,
    bestStreak: 0,
    multiKill: 0,
    lastKillAt: null,
  };
}

export function getMultiKillCallout(multiKill: number, streak: number): StreakCallout | null {
  if (multiKill === 2) {
    return {
      headline: "DOUBLE KILL",
      subtitle: "2 rapid eliminations",
      tier: "multi",
      accent: "cyan",
      sfxType: "multikill",
      streak,
      multiKill,
    };
  }
  if (multiKill === 3) {
    return {
      headline: "TRIPLE KILL",
      subtitle: "3 rapid eliminations",
      tier: "multi",
      accent: "amber",
      sfxType: "multikill",
      streak,
      multiKill,
    };
  }
  if (multiKill === 4) {
    return {
      headline: "QUADRA KILL",
      subtitle: "Squad wipe tempo",
      tier: "legendary",
      accent: "rose",
      sfxType: "multikill",
      streak,
      multiKill,
    };
  }
  if (multiKill >= 5) {
    return {
      headline: "MEGA KILL",
      subtitle: `${multiKill}x rapid chain`,
      tier: "legendary",
      accent: "rose",
      sfxType: "streak",
      streak,
      multiKill,
    };
  }
  return null;
}

export function getStreakCallout(streak: number, multiKill: number): StreakCallout | null {
  if (streak === 3) {
    return {
      headline: "3x STREAK",
      subtitle: "UAV Radar Ping Ready [E]",
      tier: "streak",
      accent: "cyan",
      sfxType: "streak",
      streak,
      multiKill,
    };
  }
  if (streak === 5) {
    return {
      headline: "UNSTOPPABLE",
      subtitle: "5x Streak · Speed Overdrive Ready [F]",
      tier: "streak",
      accent: "amber",
      sfxType: "streak",
      streak,
      multiKill,
    };
  }
  if (streak === 7) {
    return {
      headline: "7x DOMINATING",
      subtitle: "Orbital Pulse Airstrike Ready [G]",
      tier: "legendary",
      accent: "rose",
      sfxType: "streak",
      streak,
      multiKill,
    };
  }
  if (streak >= 10 && streak % 5 === 0) {
    return {
      headline: `${streak}x GODLIKE`,
      subtitle: "Unbroken arena dominance",
      tier: "legendary",
      accent: "rose",
      sfxType: "streak",
      streak,
      multiKill,
    };
  }
  return null;
}

export function registerElimination(
  prev: StreakState,
  nowMs: number,
  windowMs: number = MULTI_KILL_WINDOW_MS
): { state: StreakState; callout: StreakCallout | null } {
  const streak = prev.streak + 1;
  const bestStreak = Math.max(prev.bestStreak, streak);
  const withinWindow = prev.lastKillAt !== null && nowMs - prev.lastKillAt <= windowMs;
  const multiKill = withinWindow ? prev.multiKill + 1 : 1;

  const state: StreakState = {
    streak,
    bestStreak,
    multiKill,
    lastKillAt: nowMs,
  };

  // Prioritize milestone streak callouts on exact streak tiers (3, 5, 7, 10+),
  // unless the player hits a Quadra/Mega multi-kill.
  const multiCallout = getMultiKillCallout(multiKill, streak);
  const streakCallout = getStreakCallout(streak, multiKill);
  const callout =
    multiKill >= 4
      ? multiCallout
      : streakCallout ?? multiCallout;

  return { state, callout };
}

export function resetStreakOnDeath(prev: StreakState): StreakState {
  return {
    streak: 0,
    bestStreak: prev.bestStreak,
    multiKill: 0,
    lastKillAt: null,
  };
}
