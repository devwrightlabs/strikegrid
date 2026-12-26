// Daily rotating match challenges & local mastery badges (localStorage only until D1 is bound).

export const DAILY_CHALLENGES_KEY = "strikegrid_daily_challenges_v1";

export type ChallengeEventType =
  | "range_burst"
  | "elimination"
  | "streak"
  | "match_deploy"
  | "loadout_compare"
  | "squad_share";

export interface DailyChallengeDef {
  id: string;
  title: string;
  description: string;
  eventType: ChallengeEventType;
  target: number;
  badgeTag: string;
}

export interface DailyChallengeProgress extends DailyChallengeDef {
  progress: number;
  completed: boolean;
}

export interface MasteryBadge {
  id: string;
  name: string;
  tier: "Bronze" | "Cyan" | "Gold";
  requirement: string;
  requiredCompleted: number;
  unlocked: boolean;
}

export interface DailyProgressState {
  dateKey: string;
  challenges: DailyChallengeProgress[];
  totalCompletedAllTime: number;
}

const CHALLENGE_POOL: DailyChallengeDef[] = [
  {
    id: "range_calibration",
    title: "Range Calibration",
    description: "Fire 3 test bursts in the Armory Live Range Tester.",
    eventType: "range_burst",
    target: 3,
    badgeTag: "Ballistics",
  },
  {
    id: "target_eliminations",
    title: "Target Eliminator",
    description: "Eliminate 2 range dummies or arena opponents.",
    eventType: "elimination",
    target: 2,
    badgeTag: "Striker",
  },
  {
    id: "tactical_analyst",
    title: "Tactical Analyst",
    description: "Compare 2 weapon loadouts side-by-side in the Armory.",
    eventType: "loadout_compare",
    target: 2,
    badgeTag: "Armorer",
  },
  {
    id: "squad_leader",
    title: "Squad Captain",
    description: "Generate or copy a 6-char Private Squad invite link.",
    eventType: "squad_share",
    target: 1,
    badgeTag: "Squad",
  },
  {
    id: "hot_streak",
    title: "Streak Igniter",
    description: "Trigger a Multi-Kill or 3x Killstreak callout.",
    eventType: "streak",
    target: 1,
    badgeTag: "Streak",
  },
  {
    id: "sector_deploy",
    title: "Sector Drop",
    description: "Deploy into a 4v4 Arena or 3-Min Blitz match.",
    eventType: "match_deploy",
    target: 1,
    badgeTag: "Vanguard",
  },
];

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getDailyChallengesForDate(dateKey: string): DailyChallengeDef[] {
  const seed = hashDateKey(dateKey);
  const pool = [...CHALLENGE_POOL];
  const selected: DailyChallengeDef[] = [];
  let cursor = seed;
  while (selected.length < 3 && pool.length > 0) {
    const idx = cursor % pool.length;
    selected.push(pool.splice(idx, 1)[0]);
    cursor = Math.abs(Math.imul(cursor + 17, 2654435761));
  }
  return selected;
}

export function createInitialDailyState(dateKey: string, totalCompletedAllTime = 0): DailyProgressState {
  return {
    dateKey,
    totalCompletedAllTime: Math.max(0, Math.floor(totalCompletedAllTime)),
    challenges: getDailyChallengesForDate(dateKey).map((def) => ({
      ...def,
      progress: 0,
      completed: false,
    })),
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadDailyState(dateKey: string = getUtcDateKey()): DailyProgressState {
  const store = getStorage();
  if (!store) return createInitialDailyState(dateKey);
  try {
    const raw = store.getItem(DAILY_CHALLENGES_KEY);
    if (!raw) return createInitialDailyState(dateKey);
    const parsed = JSON.parse(raw) as Partial<DailyProgressState>;
    const totalAll = Number.isFinite(parsed.totalCompletedAllTime)
      ? Math.max(0, Math.floor(Number(parsed.totalCompletedAllTime)))
      : 0;
    if (parsed.dateKey !== dateKey || !Array.isArray(parsed.challenges) || parsed.challenges.length !== 3) {
      return createInitialDailyState(dateKey, totalAll);
    }
    const defs = getDailyChallengesForDate(dateKey);
    const byId = new Map(parsed.challenges.map((c) => [c.id, c]));
    return {
      dateKey,
      totalCompletedAllTime: totalAll,
      challenges: defs.map((def) => {
        const saved = byId.get(def.id);
        const progress = Math.max(0, Math.min(def.target, Math.floor(Number(saved?.progress) || 0)));
        return {
          ...def,
          progress,
          completed: progress >= def.target,
        };
      }),
    };
  } catch {
    return createInitialDailyState(dateKey);
  }
}

export function saveDailyState(state: DailyProgressState): DailyProgressState {
  const store = getStorage();
  if (store) {
    try {
      store.setItem(DAILY_CHALLENGES_KEY, JSON.stringify(state));
    } catch {
      // Ignore private-mode storage errors
    }
  }
  return state;
}

export function recordChallengeEvent(
  prev: DailyProgressState,
  eventType: ChallengeEventType,
  amount = 1
): { state: DailyProgressState; newlyCompleted: string[] } {
  const step = Math.max(1, Math.floor(amount));
  const newlyCompleted: string[] = [];
  let addedCompletions = 0;

  const challenges = prev.challenges.map((c) => {
    if (c.eventType !== eventType || c.completed) return c;
    const nextProgress = Math.min(c.target, c.progress + step);
    const completed = nextProgress >= c.target;
    if (completed && !c.completed) {
      newlyCompleted.push(c.title);
      addedCompletions += 1;
    }
    return {
      ...c,
      progress: nextProgress,
      completed,
    };
  });

  const state: DailyProgressState = {
    dateKey: prev.dateKey,
    challenges,
    totalCompletedAllTime: prev.totalCompletedAllTime + addedCompletions,
  };

  return { state, newlyCompleted };
}

export function getUnlockedBadges(state: DailyProgressState): MasteryBadge[] {
  const completedToday = state.challenges.filter((c) => c.completed).length;
  const effectiveCount = Math.max(completedToday, state.totalCompletedAllTime);
  return [
    {
      id: "first_blood",
      name: "First Objective",
      tier: "Bronze",
      requirement: "Complete 1 daily challenge",
      requiredCompleted: 1,
      unlocked: effectiveCount >= 1,
    },
    {
      id: "tactical_specialist",
      name: "Tactical Specialist",
      tier: "Cyan",
      requirement: "Complete 2 daily challenges",
      requiredCompleted: 2,
      unlocked: effectiveCount >= 2,
    },
    {
      id: "grid_champion",
      name: "Grid Champion",
      tier: "Gold",
      requirement: "Complete all 3 daily challenges",
      requiredCompleted: 3,
      unlocked: completedToday >= 3 || state.totalCompletedAllTime >= 3,
    },
  ];
}

export function formatBadgeShareText(state: DailyProgressState, username = "GuestPilot"): string {
  const completedToday = state.challenges.filter((c) => c.completed).length;
  const badges = getUnlockedBadges(state)
    .filter((b) => b.unlocked)
    .map((b) => b.name);
  const badgeLine = badges.length > 0 ? badges.join(", ") : "Warming Up";
  return `StrikeGrid Daily Mastery (${state.dateKey}) · @${username} · ${completedToday}/3 Daily Objectives · Badges: ${badgeLine} · https://strikegrid-app.pages.dev`;
}
