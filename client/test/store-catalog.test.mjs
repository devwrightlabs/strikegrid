import test from "node:test";
import assert from "node:assert/strict";
import {
  STORE_TABS,
  RARITY_META,
  buildStoreShowcaseItems,
  filterStoreItems,
} from "../src/lib/storeCatalog.ts";

test("CoD Store populates all 5 category tabs and all 4 rarity tiers with zero USD/dollar signs", () => {
  const items = buildStoreShowcaseItems(null);
  assert.ok(items.length >= 8);

  for (const tab of STORE_TABS) {
    const filtered = filterStoreItems(items, tab.id);
    assert.ok(filtered.length >= 1, `expected items in tab ${tab.id}`);
  }

  const rarities = new Set(items.map((i) => i.rarity));
  for (const key of Object.keys(RARITY_META)) {
    assert.ok(rarities.has(key), `expected rarity tier ${key}`);
  }

  // Strict Pi-only pricing compliance (zero $ or USD)
  for (const item of items) {
    const combined = `${item.name} ${item.subtitle} ${item.description} ${item.pricePi}`;
    assert.equal(/\$\d|\bUSD\b/i.test(combined), false, `found USD/$ in ${item.id}: ${combined}`);
    assert.match(item.pricePi, /^\d+\.\d{2}$/);
  }
});

test("CoD Store adopts live PegPay catalog Pi prices when provided", () => {
  const mockCatalog = {
    items: [
      {
        id: "skin_solar_flare_ar",
        name: "Solar Flare VX-47",
        category: "skin",
        weaponId: "vx47",
        description: "Solar finish",
        accent: "#f59e0b",
        badge: "Cosmetic Skin",
        piAmount: 87.38,
        pricePi: "87.38",
        displayPrice: "87.38 Pi",
      },
    ],
    rateSource: "pegpay",
    transport: "service_binding",
    nonCustodial: true,
    attribution: "Powered by PegPay",
    quotedAt: new Date().toISOString(),
  };

  const items = buildStoreShowcaseItems(mockCatalog);
  const solar = items.find((i) => i.id === "skin_solar_flare_ar");
  assert.equal(solar?.pricePi, "87.38");
});

test("CoD Store copy never uses Draw or Crate wording for fixed-price cosmetics", async () => {
  const { readFileSync } = await import("node:fs");
  const items = buildStoreShowcaseItems(null);
  const banned = /\b(draw|draws|crate|crates)\b/i;
  for (const item of items) {
    for (const field of [item.name, item.subtitle, item.description, ...(item.includes ?? [])]) {
      assert.equal(banned.test(field), false, `loot-box wording in ${item.id}: ${field}`);
    }
  }
  const raider = items.find((i) => i.id === "bundle_cqb_raider");
  assert.equal(raider?.name, "CQB Raider Pack");
  const hero = items.find((i) => i.hero);
  assert.equal(hero?.subtitle, "Mythic Tactical Bundle");

  const storeSrc = readFileSync(new URL("../src/components/CodStoreSection.tsx", import.meta.url), "utf8");
  assert.equal(/Season 1 Draw/i.test(storeSrc), false);
  assert.ok(storeSrc.includes("Season 1 Drop"));
  assert.equal(/\b(draw|crate)s?\b/i.test(storeSrc.replace(/\/\*[\s\S]*?\*\//g, "")), false);
});
