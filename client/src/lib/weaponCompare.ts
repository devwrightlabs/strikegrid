// Pure weapon comparison metrics and live range burst simulator for StrikeGrid Armory.

export interface WeaponStatsInput {
  id: string;
  name: string;
  shortName: string;
  role: string;
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  magSize: number;
  reloadMs: number;
  pellets: number;
  spread: number;
  range: number;
  moveSpeedMult: number;
  accentHex: string;
}

export interface WeaponMetrics {
  damagePerShot: number;
  fireRatePerSec: number;
  dps: number;
  headshotDps: number;
  range: number;
  mobilityPct: number;
  magSize: number;
  reloadSec: number;
  shotsToKill: number;
  ttkMs: number;
  spreadPct: number;
}

export interface WeaponStatComparison {
  key: "damage" | "fireRate" | "range" | "mobility";
  label: string;
  primaryValue: number;
  secondaryValue: number;
  primaryDisplay: string;
  secondaryDisplay: string;
  primaryBarPct: number;
  secondaryBarPct: number;
  deltaPct: number;
  deltaLabel: string;
  winner: "primary" | "secondary" | "tie";
}

export interface RangeBurstResult {
  roundsFired: number;
  pelletsFired: number;
  hits: number;
  headshots: number;
  totalDamage: number;
  effectiveDps: number;
  ttkMs: number;
  targetHpRemaining: number;
  eliminated: boolean;
  spreadOffsetPct: number;
  recoilKickPx: number;
  impactPoints: Array<{ x: number; y: number; headshot: boolean }>;
}

export const DEFAULT_TARGET_EHP = 150;

export function getWeaponMetrics(
  weapon: WeaponStatsInput,
  targetEhp: number = DEFAULT_TARGET_EHP
): WeaponMetrics {
  const safeFireRateMs = Math.max(1, weapon.fireRateMs);
  const damagePerShot = weapon.damage * Math.max(1, weapon.pellets);
  const fireRatePerSec = Number((1000 / safeFireRateMs).toFixed(2));
  const dps = Math.round(damagePerShot * (1000 / safeFireRateMs));
  const headshotDps = Math.round(dps * weapon.headshotMult);
  const shotsToKill = Math.max(1, Math.ceil(Math.max(1, targetEhp) / Math.max(1, damagePerShot)));
  const ttkMs = (shotsToKill - 1) * safeFireRateMs;
  const mobilityPct = Math.round(weapon.moveSpeedMult * 100);
  const reloadSec = Number((weapon.reloadMs / 1000).toFixed(2));
  const spreadPct = Number((weapon.spread * 100).toFixed(1));

  return {
    damagePerShot,
    fireRatePerSec,
    dps,
    headshotDps,
    range: weapon.range,
    mobilityPct,
    magSize: weapon.magSize,
    reloadSec,
    shotsToKill,
    ttkMs,
    spreadPct,
  };
}

function computeDelta(primary: number, secondary: number): { deltaPct: number; deltaLabel: string; winner: "primary" | "secondary" | "tie" } {
  if (secondary <= 0 || Math.abs(primary - secondary) < 0.001) {
    return { deltaPct: 0, deltaLabel: "0%", winner: "tie" };
  }
  const deltaPct = Math.round(((primary - secondary) / secondary) * 100);
  if (deltaPct === 0) return { deltaPct: 0, deltaLabel: "0%", winner: "tie" };
  return {
    deltaPct,
    deltaLabel: deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`,
    winner: deltaPct > 0 ? "primary" : "secondary",
  };
}

export function compareWeapons(
  primary: WeaponStatsInput,
  secondary: WeaponStatsInput,
  allWeapons: WeaponStatsInput[] = [primary, secondary]
): WeaponStatComparison[] {
  const pm = getWeaponMetrics(primary);
  const sm = getWeaponMetrics(secondary);
  const poolMetrics = allWeapons.map((w) => getWeaponMetrics(w));

  const maxDamage = Math.max(1, ...poolMetrics.map((m) => m.damagePerShot));
  const maxFireRate = Math.max(1, ...poolMetrics.map((m) => m.fireRatePerSec));
  const maxRange = Math.max(1, ...poolMetrics.map((m) => m.range));
  const maxMobility = Math.max(1, ...poolMetrics.map((m) => m.mobilityPct));

  const rows: Array<{
    key: WeaponStatComparison["key"];
    label: string;
    pVal: number;
    sVal: number;
    pDisp: string;
    sDisp: string;
    max: number;
  }> = [
    {
      key: "damage",
      label: "Damage",
      pVal: pm.damagePerShot,
      sVal: sm.damagePerShot,
      pDisp: String(pm.damagePerShot),
      sDisp: String(sm.damagePerShot),
      max: maxDamage,
    },
    {
      key: "fireRate",
      label: "Fire Rate",
      pVal: pm.fireRatePerSec,
      sVal: sm.fireRatePerSec,
      pDisp: `${pm.fireRatePerSec.toFixed(1)}/s`,
      sDisp: `${sm.fireRatePerSec.toFixed(1)}/s`,
      max: maxFireRate,
    },
    {
      key: "range",
      label: "Range",
      pVal: pm.range,
      sVal: sm.range,
      pDisp: `${pm.range}m`,
      sDisp: `${sm.range}m`,
      max: maxRange,
    },
    {
      key: "mobility",
      label: "Mobility",
      pVal: pm.mobilityPct,
      sVal: sm.mobilityPct,
      pDisp: `${pm.mobilityPct}%`,
      sDisp: `${sm.mobilityPct}%`,
      max: maxMobility,
    },
  ];

  return rows.map((row) => {
    const delta = computeDelta(row.pVal, row.sVal);
    return {
      key: row.key,
      label: row.label,
      primaryValue: row.pVal,
      secondaryValue: row.sVal,
      primaryDisplay: row.pDisp,
      secondaryDisplay: row.sDisp,
      primaryBarPct: Math.max(10, Math.min(100, Math.round((row.pVal / row.max) * 100))),
      secondaryBarPct: Math.max(10, Math.min(100, Math.round((row.sVal / row.max) * 100))),
      deltaPct: delta.deltaPct,
      deltaLabel: delta.deltaLabel,
      winner: delta.winner,
    };
  });
}

export function simulateRangeBurst(
  weapon: WeaponStatsInput,
  currentTargetHp: number = DEFAULT_TARGET_EHP,
  burstRounds?: number,
  seed: number = 1
): RangeBurstResult {
  const metrics = getWeaponMetrics(weapon, DEFAULT_TARGET_EHP);
  const roundsFired =
    burstRounds ??
    (weapon.fireRateMs <= 90 ? 5 : weapon.fireRateMs <= 200 ? 4 : weapon.pellets > 1 ? 1 : 1);
  const pelletsFired = roundsFired * Math.max(1, weapon.pellets);

  // Deterministic pseudo-random scatter seeded by burst index so UI and tests are crisp and repeatable.
  let s = Math.max(1, Math.floor(seed * 9301 + weapon.damage * 37));
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  let totalDamage = 0;
  let hits = 0;
  let headshots = 0;
  const impactPoints: Array<{ x: number; y: number; headshot: boolean }> = [];

  const spreadRadius = Math.min(34, Math.max(4, weapon.spread * 480));
  for (let i = 0; i < pelletsFired; i++) {
    const angle = nextRand() * Math.PI * 2;
    const dist = nextRand() * spreadRadius;
    const x = Math.round(50 + Math.cos(angle) * dist);
    const y = Math.round(44 + Math.sin(angle) * dist);
    const isHit = dist <= 30;
    const isHead = isHit && y <= 34 && Math.abs(x - 50) <= 16;
    if (isHit) {
      hits += 1;
      if (isHead) {
        headshots += 1;
        totalDamage += Math.round(weapon.damage * weapon.headshotMult);
      } else {
        totalDamage += weapon.damage;
      }
      impactPoints.push({ x, y, headshot: isHead });
    }
  }

  const targetHpRemaining = Math.max(0, currentTargetHp - totalDamage);
  const eliminated = currentTargetHp > 0 && targetHpRemaining === 0;
  const burstDurationSec = Math.max(weapon.fireRateMs / 1000, ((roundsFired - 1) * weapon.fireRateMs) / 1000 || weapon.fireRateMs / 1000);
  const effectiveDps = Math.round(totalDamage / burstDurationSec);
  const spreadOffsetPct = Number((weapon.spread * 100).toFixed(1));
  const recoilKickPx = Math.min(18, Math.max(3, Math.round(weapon.damage * 0.16 + weapon.spread * 110)));

  return {
    roundsFired,
    pelletsFired,
    hits,
    headshots,
    totalDamage,
    effectiveDps,
    ttkMs: metrics.ttkMs,
    targetHpRemaining,
    eliminated,
    spreadOffsetPct,
    recoilKickPx,
    impactPoints,
  };
}
