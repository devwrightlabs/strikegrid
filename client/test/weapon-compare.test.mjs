import test from "node:test";
import assert from "node:assert/strict";
import { WEAPON_LIST, WEAPONS } from "../src/game/Weapons.ts";
import {
  DEFAULT_TARGET_EHP,
  compareWeapons,
  getWeaponMetrics,
  simulateRangeBurst,
} from "../src/lib/weaponCompare.ts";

test("getWeaponMetrics computes accurate DPS, shotsToKill, and TTK", () => {
  const vx = getWeaponMetrics(WEAPONS.vx47, DEFAULT_TARGET_EHP);
  assert.equal(vx.damagePerShot, 24);
  assert.equal(vx.shotsToKill, 7);
  assert.equal(vx.ttkMs, 6 * WEAPONS.vx47.fireRateMs);
  assert.ok(vx.dps > 200);
  assert.equal(vx.mobilityPct, 100);

  const sg = getWeaponMetrics(WEAPONS.breacher, DEFAULT_TARGET_EHP);
  assert.equal(sg.damagePerShot, 96);
  assert.equal(sg.shotsToKill, 2);
});

test("compareWeapons produces signed percentage deltas and winners", () => {
  const rows = compareWeapons(WEAPONS.longshot, WEAPONS.kestrel, WEAPON_LIST);
  assert.equal(rows.length, 4);

  const dmg = rows.find((r) => r.key === "damage");
  assert.ok(dmg);
  assert.equal(dmg.winner, "primary");
  assert.ok(dmg.deltaLabel.startsWith("+"));

  const fireRate = rows.find((r) => r.key === "fireRate");
  assert.ok(fireRate);
  assert.equal(fireRate.winner, "secondary");
  assert.ok(fireRate.deltaLabel.startsWith("-"));

  const selfRows = compareWeapons(WEAPONS.vx47, WEAPONS.vx47, WEAPON_LIST);
  assert.ok(selfRows.every((r) => r.deltaPct === 0 && r.winner === "tie"));
});

test("simulateRangeBurst deals damage, tracks recoil/spread, and eliminates dummy", () => {
  const first = simulateRangeBurst(WEAPONS.vx47, DEFAULT_TARGET_EHP, 4, 1);
  assert.equal(first.roundsFired, 4);
  assert.ok(first.totalDamage > 0);
  assert.ok(first.effectiveDps > 0);
  assert.ok(first.targetHpRemaining < DEFAULT_TARGET_EHP);

  const finish = simulateRangeBurst(WEAPONS.longshot, 50, 1, 2);
  assert.equal(finish.eliminated, true);
  assert.equal(finish.targetHpRemaining, 0);
});
