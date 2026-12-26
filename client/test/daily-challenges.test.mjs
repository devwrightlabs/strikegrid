import test from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_CHALLENGES_KEY,
  createInitialDailyState,
  formatBadgeShareText,
  getDailyChallengesForDate,
  getUnlockedBadges,
  getUtcDateKey,
  loadDailyState,
  recordChallengeEvent,
  saveDailyState,
} from "../src/lib/dailyChallenges.ts";

function installMemoryStorage() {
  const map = new Map();
  globalThis.localStorage = {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
  return map;
}

test("getDailyChallengesForDate returns 3 deterministic distinct challenges per UTC day", () => {
  const dayA1 = getDailyChallengesForDate("2026-12-25");
  const dayA2 = getDailyChallengesForDate("2026-12-25");
  assert.equal(dayA1.length, 3);
  assert.deepEqual(
    dayA1.map((c) => c.id),
    dayA2.map((c) => c.id)
  );
  assert.equal(new Set(dayA1.map((c) => c.id)).size, 3);
  assert.equal(getUtcDateKey(new Date("2026-12-25T20:00:00Z")), "2026-12-25");
});

test("recordChallengeEvent tracks progress, unlocks mastery badges, and persists locally", () => {
  const store = installMemoryStorage();
  let state = createInitialDailyState("2026-12-25");
  const firstEvent = state.challenges[0].eventType;
  const firstTarget = state.challenges[0].target;

  const updated = recordChallengeEvent(state, firstEvent, firstTarget);
  state = updated.state;
  assert.equal(state.challenges[0].completed, true);
  assert.equal(updated.newlyCompleted.length, 1);
  assert.equal(state.totalCompletedAllTime, 1);

  const badges = getUnlockedBadges(state);
  assert.equal(badges[0].unlocked, true);
  assert.equal(badges[1].unlocked, false);

  saveDailyState(state);
  assert.equal(store.has(DAILY_CHALLENGES_KEY), true);
  const reloaded = loadDailyState("2026-12-25");
  assert.equal(reloaded.challenges[0].completed, true);
  assert.equal(reloaded.totalCompletedAllTime, 1);

  // Rolling over to a new UTC day resets daily challenges but preserves all-time completions
  const nextDay = loadDailyState("2026-12-26");
  assert.equal(nextDay.dateKey, "2026-12-26");
  assert.equal(nextDay.totalCompletedAllTime, 1);
  assert.ok(nextDay.challenges.every((c) => c.progress === 0));

  const shareText = formatBadgeShareText(state, "AcePilot");
  assert.ok(shareText.includes("@AcePilot"));
  assert.ok(shareText.includes("1/3 Daily Objectives"));
  assert.ok(shareText.includes("First Objective"));
});
