import test from "node:test";
import assert from "node:assert/strict";
import {
  MULTI_KILL_WINDOW_MS,
  createStreakState,
  registerElimination,
  resetStreakOnDeath,
} from "../src/lib/killstreak.ts";

test("registerElimination triggers DOUBLE KILL, 3x STREAK, QUADRA KILL, and UNSTOPPABLE", () => {
  let state = createStreakState();

  let res = registerElimination(state, 1000);
  state = res.state;
  assert.equal(state.streak, 1);
  assert.equal(state.multiKill, 1);
  assert.equal(res.callout, null);

  res = registerElimination(state, 2200);
  state = res.state;
  assert.equal(state.streak, 2);
  assert.equal(state.multiKill, 2);
  assert.equal(res.callout?.headline, "DOUBLE KILL");
  assert.equal(res.callout?.sfxType, "multikill");

  res = registerElimination(state, 3500);
  state = res.state;
  assert.equal(state.streak, 3);
  assert.equal(state.multiKill, 3);
  assert.equal(res.callout?.headline, "3x STREAK");
  assert.equal(res.callout?.sfxType, "streak");

  res = registerElimination(state, 4800);
  state = res.state;
  assert.equal(state.streak, 4);
  assert.equal(state.multiKill, 4);
  assert.equal(res.callout?.headline, "QUADRA KILL");

  // After multi-kill window expires, 5th kill still triggers 5x UNSTOPPABLE streak
  res = registerElimination(state, 4800 + MULTI_KILL_WINDOW_MS + 500);
  state = res.state;
  assert.equal(state.streak, 5);
  assert.equal(state.multiKill, 1);
  assert.equal(res.callout?.headline, "UNSTOPPABLE");
  assert.equal(res.callout?.sfxType, "streak");
});

test("resetStreakOnDeath clears active streak while preserving bestStreak", () => {
  let state = createStreakState();
  state = registerElimination(state, 1000).state;
  state = registerElimination(state, 2000).state;
  state = registerElimination(state, 3000).state;
  assert.equal(state.bestStreak, 3);

  const afterDeath = resetStreakOnDeath(state);
  assert.equal(afterDeath.streak, 0);
  assert.equal(afterDeath.multiKill, 0);
  assert.equal(afterDeath.lastKillAt, null);
  assert.equal(afterDeath.bestStreak, 3);
});
