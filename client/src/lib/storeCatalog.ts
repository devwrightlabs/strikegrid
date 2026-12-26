// CoD Mobile-inspired 3D Store catalog enrichment for StrikeGrid.
// Strictly Pi-only display pricing (zero USD/dollar signs) powered by PegPay live piUsdRate.

import type { WeaponId } from "../game/Weapons";
import type { ShopCatalogItem, ShopCatalogResponse } from "./api";
import type { WeaponAppearance } from "../game/AssetLoaders";

export type StoreCategory = "featured" | "blueprints" | "operators" | "bundles" | "passes";
export type StoreRarity = "rare" | "epic" | "legendary" | "mythic";

export interface StoreShowcaseItem {
  id: string;
  checkoutId: string;
  name: string;
  subtitle: string;
  category: Exclude<StoreCategory, "featured">;
  featured: boolean;
  hero?: boolean;
  rarity: StoreRarity;
  modelKind: "weapon" | "operator" | "bundle" | "pass";
  weaponId: WeaponId | null;
  pricePi: string;
  description: string;
  accent: string;
  appearance: WeaponAppearance;
  stats?: {
    damage: number;
    fireRate: number;
    range: number;
    mobility: number;
  };
  includes?: string[];
}

export const STORE_TABS: Array<{ id: StoreCategory; label: string }> = [
  { id: "featured", label: "Featured" },
  { id: "blueprints", label: "Weapon Blueprints" },
  { id: "operators", label: "Operators" },
  { id: "bundles", label: "Bundles" },
  { id: "passes", label: "Passes" },
];

export const RARITY_META: Record<
  StoreRarity,
  { label: string; badgeClass: string; borderClass: string; hex: string }
> = {
  rare: {
    label: "RARE",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-400/40",
    borderClass: "rarity-rare",
    hex: "#38bdf8",
  },
  epic: {
    label: "EPIC",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-400/45",
    borderClass: "rarity-epic",
    hex: "#c084fc",
  },
  legendary: {
    label: "LEGENDARY",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-400/50",
    borderClass: "rarity-legendary",
    hex: "#fbbf24",
  },
  mythic: {
    label: "MYTHIC",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-400/55",
    borderClass: "rarity-mythic",
    hex: "#f43f5e",
  },
};

function quotePiFromAnchor(anchor: number, piUsdRate: number): string {
  const safeRate = Number.isFinite(piUsdRate) && piUsdRate > 0 ? piUsdRate : 0.5;
  const val = Math.ceil((anchor / safeRate) * 100) / 100;
  return val.toFixed(2);
}

const WEAPON_STATS: Record<WeaponId, { damage: number; fireRate: number; range: number; mobility: number }> = {
  vx47: { damage: 72, fireRate: 76, range: 78, mobility: 78 },
  kestrel: { damage: 56, fireRate: 96, range: 52, mobility: 94 },
  breacher: { damage: 92, fireRate: 38, range: 34, mobility: 82 },
  longshot: { damage: 98, fireRate: 28, range: 98, mobility: 66 },
};

export function buildStoreShowcaseItems(catalog: ShopCatalogResponse | null): StoreShowcaseItem[] {
  // Derive implied rate from live PegPay catalog items (no USD exposed)
  const solarLive = catalog?.items?.find((i) => i.id === "skin_solar_flare_ar");
  const rate = solarLive && solarLive.piAmount > 0 ? 4.99 / solarLive.piAmount : 0.5;
  const liveById = new Map<string, ShopCatalogItem>();
  for (const item of catalog?.items ?? []) {
    liveById.set(item.id, item);
  }

  const priceFor = (id: string, fallbackAnchor: number) =>
    liveById.get(id)?.pricePi ?? quotePiFromAnchor(fallbackAnchor, rate);

  return [
    {
      id: "bundle_crimson_vanguard",
      checkoutId: "skin_neon_grid_sniper",
      name: "CRIMSON VANGUARD",
      subtitle: "Mythic Tactical Draw Bundle",
      category: "bundles",
      featured: true,
      hero: true,
      rarity: "mythic",
      modelKind: "weapon",
      weaponId: "vx47",
      pricePi: priceFor("skin_neon_grid_sniper", 6.99),
      description:
        "Signature brushed-carbon VX-47 blueprint with crimson ember rails, reactive kill counter glow, and matching tactical visor crest.",
      accent: "#f43f5e",
      appearance: { accentHex: "#f43f5e", bodyHex: "#151922", trimHex: "#3a252d", metalness: 0.88, roughness: 0.24 },
      stats: WEAPON_STATS.vx47,
      includes: ["Crimson Vanguard VX-47 Blueprint", "Ember Tracer Trail", "Vanguard Killfeed Crest"],
    },
    {
      id: "skin_solar_flare_ar",
      checkoutId: "skin_solar_flare_ar",
      name: liveById.get("skin_solar_flare_ar")?.name ?? "Solar Flare VX-47",
      subtitle: "VX-47 Assault Rifle Blueprint",
      category: "blueprints",
      featured: true,
      rarity: "legendary",
      modelKind: "weapon",
      weaponId: "vx47",
      pricePi: priceFor("skin_solar_flare_ar", 4.99),
      description:
        liveById.get("skin_solar_flare_ar")?.description ??
        "Animated amber-core finish with custom solar tracer trail for the VX-47 Assault Rifle.",
      accent: "#fbbf24",
      appearance: { accentHex: "#f59e0b", bodyHex: "#1c1f26", trimHex: "#544123", metalness: 0.86, roughness: 0.26 },
      stats: WEAPON_STATS.vx47,
    },
    {
      id: "skin_neon_grid_sniper",
      checkoutId: "skin_neon_grid_sniper",
      name: liveById.get("skin_neon_grid_sniper")?.name ?? "Neon Grid Longshot",
      subtitle: "Longshot Rail-Sniper Blueprint",
      category: "blueprints",
      featured: true,
      rarity: "mythic",
      modelKind: "weapon",
      weaponId: "longshot",
      pricePi: priceFor("skin_neon_grid_sniper", 6.99),
      description:
        liveById.get("skin_neon_grid_sniper")?.description ??
        "Holographic rangefinder barrel and electric cyan plasma core for the Longshot Rail-Sniper.",
      accent: "#38bdf8",
      appearance: { accentHex: "#38bdf8", bodyHex: "#121a28", trimHex: "#244361", metalness: 0.9, roughness: 0.22 },
      stats: WEAPON_STATS.longshot,
    },
    {
      id: "skin_obsidian_pulse_smg",
      checkoutId: "skin_obsidian_pulse_smg",
      name: liveById.get("skin_obsidian_pulse_smg")?.name ?? "Obsidian Pulse Kestrel",
      subtitle: "Kestrel SMG Blueprint",
      category: "blueprints",
      featured: true,
      rarity: "epic",
      modelKind: "weapon",
      weaponId: "kestrel",
      pricePi: priceFor("skin_obsidian_pulse_smg", 4.99),
      description:
        liveById.get("skin_obsidian_pulse_smg")?.description ??
        "Stealth matte obsidian chassis with violet-cyan pulse telemetry rails for the Kestrel SMG.",
      accent: "#c084fc",
      appearance: { accentHex: "#c084fc", bodyHex: "#141620", trimHex: "#322748", metalness: 0.84, roughness: 0.28 },
      stats: WEAPON_STATS.kestrel,
    },
    {
      id: "skin_iron_breacher_sg",
      checkoutId: "skin_solar_flare_ar",
      name: "Ironclad Breacher",
      subtitle: "Breacher Shotgun Blueprint",
      category: "blueprints",
      featured: false,
      rarity: "rare",
      modelKind: "weapon",
      weaponId: "breacher",
      pricePi: quotePiFromAnchor(3.99, rate),
      description: "Reinforced gunmetal twin-tube chassis with cobalt ghost-ring sight for close-quarters breaches.",
      accent: "#38bdf8",
      appearance: { accentHex: "#38bdf8", bodyHex: "#1f2733", trimHex: "#3c4b5e", metalness: 0.8, roughness: 0.34 },
      stats: WEAPON_STATS.breacher,
    },
    {
      id: "op_ghost_recon",
      checkoutId: "season1_battle_pass",
      name: "Specter-09 Recon",
      subtitle: "Alpha Recon Operator",
      category: "operators",
      featured: true,
      rarity: "legendary",
      modelKind: "operator",
      weaponId: null,
      pricePi: quotePiFromAnchor(5.99, rate),
      description: "Ballistic night-ops helmet with amber thermal visor and matte-titanium shoulder rig.",
      accent: "#fbbf24",
      appearance: { accentHex: "#fbbf24", bodyHex: "#191e26", trimHex: "#3b3424" },
      includes: ["Specter-09 Operator Rig", "Amber Thermal Visor", "Recon Comms Patch"],
    },
    {
      id: "op_cobalt_warden",
      checkoutId: "skin_obsidian_pulse_smg",
      name: "Cobalt Warden",
      subtitle: "Heavy Breach Operator",
      category: "operators",
      featured: false,
      rarity: "epic",
      modelKind: "operator",
      weaponId: null,
      pricePi: quotePiFromAnchor(4.49, rate),
      description: "Fortified composite helm with cyan HUD visor and reinforced breach chest plate.",
      accent: "#c084fc",
      appearance: { accentHex: "#c084fc", bodyHex: "#171c28", trimHex: "#2e2545" },
      includes: ["Cobalt Warden Rig", "Violet HUD Visor"],
    },
    {
      id: "bundle_cqb_raider",
      checkoutId: "skin_obsidian_pulse_smg",
      name: "CQB Raider Crate",
      subtitle: "SMG + Tactical Supply Bundle",
      category: "bundles",
      featured: false,
      rarity: "epic",
      modelKind: "bundle",
      weaponId: "kestrel",
      pricePi: quotePiFromAnchor(5.99, rate),
      description: "Compact Kestrel SMG blueprint paired with an armored supply crate drop and rapid-breach emblem.",
      accent: "#c084fc",
      appearance: { accentHex: "#c084fc", bodyHex: "#171b24", trimHex: "#362b4d" },
      stats: WEAPON_STATS.kestrel,
      includes: ["Kestrel Raider Blueprint", "Supply Crate Emblem", "CQB Calling Card"],
    },
    {
      id: "season1_battle_pass",
      checkoutId: "season1_battle_pass",
      name: liveById.get("season1_battle_pass")?.name ?? "Season 1 Apex Pass",
      subtitle: "30-Tier Tactical Season Pass",
      category: "passes",
      featured: true,
      rarity: "legendary",
      modelKind: "pass",
      weaponId: "vx47",
      pricePi: priceFor("season1_battle_pass", 9.99),
      description:
        liveById.get("season1_battle_pass")?.description ??
        "Unlock 30 cosmetic tiers, operator visor tints, killfeed emblems, and seasonal rank badges.",
      accent: "#fbbf24",
      appearance: { accentHex: "#fbbf24", bodyHex: "#1c222d", trimHex: "#51401e" },
      includes: ["30 Cosmetic Reward Tiers", "Apex Visor Tints", "Ranked Killfeed Emblems"],
    },
    {
      id: "private_squad_pass",
      checkoutId: "private_squad_pass",
      name: liveById.get("private_squad_pass")?.name ?? "Private Squad Room Pass",
      subtitle: "Custom 4v4 Scrimmage Pass",
      category: "passes",
      featured: false,
      rarity: "rare",
      modelKind: "pass",
      weaponId: null,
      pricePi: priceFor("private_squad_pass", 2.99),
      description:
        liveById.get("private_squad_pass")?.description ??
        "Host password-locked 4v4 scrimmage rooms with custom match timers and spectator slots.",
      accent: "#38bdf8",
      appearance: { accentHex: "#38bdf8", bodyHex: "#18202c", trimHex: "#273b52" },
      includes: ["Password-Locked 4v4 Rooms", "Custom Timers", "Spectator Slots"],
    },
  ];
}

export function filterStoreItems(items: StoreShowcaseItem[], tab: StoreCategory): StoreShowcaseItem[] {
  if (tab === "featured") return items.filter((i) => i.featured);
  return items.filter((i) => i.category === tab);
}
