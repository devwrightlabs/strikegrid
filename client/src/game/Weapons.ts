// Weapon loadouts for StrikeGrid 4v4 Arena.

export type WeaponId = "vx47" | "kestrel" | "breacher" | "longshot";

export interface WeaponConfig {
  id: WeaponId;
  key: string;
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
  automatic: boolean;
  canScope: boolean;
  moveSpeedMult: number;
  tracerColor: number;
  accentHex: string;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  vx47: {
    id: "vx47",
    key: "1",
    name: "VX-47 Assault Rifle",
    shortName: "VX-47 AR",
    role: "Balanced Mid-Range",
    damage: 24,
    headshotMult: 1.65,
    fireRateMs: 115,
    magSize: 30,
    reloadMs: 1450,
    pellets: 1,
    spread: 0.012,
    range: 120,
    automatic: true,
    canScope: false,
    moveSpeedMult: 1.0,
    tracerColor: 0x38bdf8,
    accentHex: "#38bdf8",
  },
  kestrel: {
    id: "kestrel",
    key: "2",
    name: "Kestrel SMG",
    shortName: "Kestrel SMG",
    role: "Rapid CQB",
    damage: 16,
    headshotMult: 1.5,
    fireRateMs: 72,
    magSize: 36,
    reloadMs: 1150,
    pellets: 1,
    spread: 0.022,
    range: 75,
    automatic: true,
    canScope: false,
    moveSpeedMult: 1.12,
    tracerColor: 0x22d3ee,
    accentHex: "#22d3ee",
  },
  breacher: {
    id: "breacher",
    key: "3",
    name: "Breacher Shotgun",
    shortName: "Breacher SG",
    role: "6-Pellet Burst",
    damage: 16,
    headshotMult: 1.4,
    fireRateMs: 680,
    magSize: 8,
    reloadMs: 1700,
    pellets: 6,
    spread: 0.068,
    range: 42,
    automatic: false,
    canScope: false,
    moveSpeedMult: 1.04,
    tracerColor: 0xf59e0b,
    accentHex: "#f59e0b",
  },
  longshot: {
    id: "longshot",
    key: "4",
    name: "Longshot Rail-Sniper",
    shortName: "Longshot",
    role: "Precision Rail",
    damage: 88,
    headshotMult: 2.0,
    fireRateMs: 920,
    magSize: 5,
    reloadMs: 1850,
    pellets: 1,
    spread: 0.001,
    range: 180,
    automatic: false,
    canScope: true,
    moveSpeedMult: 0.94,
    tracerColor: 0xfbbf24,
    accentHex: "#fbbf24",
  },
};

export const WEAPON_LIST: WeaponConfig[] = [
  WEAPONS.vx47,
  WEAPONS.kestrel,
  WEAPONS.breacher,
  WEAPONS.longshot,
];
