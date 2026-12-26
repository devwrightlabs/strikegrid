import test from "node:test";
import assert from "node:assert/strict";
import { MultiTouchController } from "../src/game/touchControls.ts";

test("simultaneous left-stick strafe + sprint + right look + fire + ADS stay active concurrently", () => {
  const ctrl = new MultiTouchController({ maxRadius: 40, sprintThreshold: 0.85, adsMode: "toggle" });

  // Pointer 101: Left thumbstick down at (60, 700), push diagonally up-right (strafe right + sprint)
  assert.equal(ctrl.onMoveDown(101, 60, 700), true);
  assert.equal(ctrl.onMoveMove(101, 90, 668), true); // dx=+30, dy=-32 -> mag=43.8 >= 40 -> sprint + strafe!

  // Pointer 102: Right look zone down and drag
  assert.equal(ctrl.onLookDown(102, 260, 420), true);
  const lookDelta = ctrl.onLookMove(102, 295, 405);
  assert.deepEqual(lookDelta, { dx: 35, dy: -15 });

  // Pointer 103: Hold-to-fire button down
  assert.equal(ctrl.onFireDown(103), true);

  // Pointer 104: ADS button tap
  assert.equal(ctrl.onAdsDown(104), true);

  const snap = ctrl.getSnapshot();
  assert.ok(snap.moveX > 0.5, `expected right strafe moveX > 0.5, got ${snap.moveX}`);
  assert.ok(snap.moveY < -0.5, `expected forward moveY < -0.5, got ${snap.moveY}`);
  assert.equal(snap.sprinting, true);
  assert.equal(snap.firing, true);
  assert.equal(snap.ads, true);
  assert.equal(snap.movePointerId, 101);
  assert.equal(snap.lookPointerId, 102);
  assert.equal(snap.firePointerId, 103);
  assert.equal(snap.adsPointerId, 104);
});

test("releasing fire or look pointer NEVER resets left-stick strafe or sprint", () => {
  const ctrl = new MultiTouchController({ maxRadius: 40 });

  ctrl.onMoveDown(1, 50, 700);
  ctrl.onMoveMove(1, 10, 700); // pure left strafe: moveX = -1, moveY = 0
  ctrl.onLookDown(2, 250, 400);
  ctrl.onFireDown(3);

  // Release fire (pointer 3) and look (pointer 2)
  ctrl.releasePointer(3);
  ctrl.releasePointer(2);

  const snap = ctrl.getSnapshot();
  assert.equal(snap.firing, false);
  assert.equal(snap.lookPointerId, null);
  assert.equal(snap.movePointerId, 1);
  assert.equal(snap.moveX, -1);
  assert.equal(snap.moveY, 0);
});

test("releasing left-stick move pointer NEVER cancels active fire or ADS", () => {
  const ctrl = new MultiTouchController({ maxRadius: 40, adsMode: "toggle" });

  ctrl.onMoveDown(11, 50, 700);
  ctrl.onMoveMove(11, 90, 700); // strafe right
  ctrl.onFireDown(12);
  ctrl.onAdsDown(13);

  // Release left stick only
  ctrl.releasePointer(11);

  const snap = ctrl.getSnapshot();
  assert.equal(snap.movePointerId, null);
  assert.equal(snap.moveX, 0);
  assert.equal(snap.moveY, 0);
  assert.equal(snap.firing, true);
  assert.equal(snap.firePointerId, 12);
  assert.equal(snap.ads, true);
});

test("deadzone suppresses micro-jitter and mismatched pointerIds are ignored", () => {
  const ctrl = new MultiTouchController({ maxRadius: 40, deadzone: 0.1 });

  ctrl.onMoveDown(21, 100, 100);
  ctrl.onMoveMove(21, 102, 101); // tiny move inside deadzone
  assert.equal(ctrl.getSnapshot().moveX, 0);
  assert.equal(ctrl.getSnapshot().moveY, 0);

  // Mismatched pointerId move/up must be ignored
  assert.equal(ctrl.onMoveMove(99, 140, 100), false);
  assert.equal(ctrl.onMoveUp(99), false);
  assert.equal(ctrl.getSnapshot().movePointerId, 21);
});
