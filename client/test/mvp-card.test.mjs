import test from "node:test";
import assert from "node:assert/strict";
import { formatMvpKd, formatMvpSummaryText } from "../src/lib/mvpCardCanvas.ts";

test("formatMvpKd uses at least 1 death and two decimals", () => {
  assert.equal(formatMvpKd(8, 2), "4.00");
  assert.equal(formatMvpKd(5, 0), "5.00");
});

test("formatMvpSummaryText includes victory, MVP stats, rank, and public host", () => {
  const text = formatMvpSummaryText({
    won: true,
    username: "GuestPilot",
    kills: 12,
    deaths: 3,
    accuracy: 41.6,
    topStreak: 5,
    rankTier: "Gold",
    mode: "blitz",
    roomCode: "SG-TEST",
  });
  assert.match(text, /StrikeGrid VICTORY/);
  assert.match(text, /MVP HIGHLIGHT/);
  assert.match(text, /GuestPilot/);
  assert.match(text, /Kills 12/);
  assert.match(text, /Deaths 3/);
  assert.match(text, /K\/D 4\.00/);
  assert.match(text, /Accuracy 42%/);
  assert.match(text, /Top Killstreak 5/);
  assert.match(text, /Rank Gold/);
  assert.match(text, /strikegrid-app\.pages\.dev/);
  assert.equal(text.includes("Pi "), false);
});
