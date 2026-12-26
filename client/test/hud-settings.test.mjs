import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_HUD_SETTINGS,
  HUD_SETTINGS_KEY,
  loadHudSettings,
  normalizeHudSettings,
  saveHudSettings,
} from "../src/lib/hudSettings.ts";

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

test("normalizeHudSettings clamps opacity and rejects unknown enums", () => {
  const normalized = normalizeHudSettings({
    touchScale: "huge",
    handedness: "sideways",
    hudOpacity: 0.2,
    autoFireDefault: 1,
    performanceMode: true,
  });
  assert.equal(normalized.touchScale, "standard");
  assert.equal(normalized.handedness, "right");
  assert.equal(normalized.hudOpacity, 0.55);
  assert.equal(normalized.autoFireDefault, true);
  assert.equal(normalized.performanceMode, true);
});

test("saveHudSettings persists strikegrid_hud_settings_v1 and loadHudSettings restores it", () => {
  const map = installMemoryStorage();
  const saved = saveHudSettings({
    touchScale: "large",
    handedness: "left",
    hudOpacity: 0.7,
    autoFireDefault: true,
    performanceMode: true,
  });
  assert.equal(saved.handedness, "left");
  assert.equal(map.has(HUD_SETTINGS_KEY), true);
  const loaded = loadHudSettings();
  assert.deepEqual(loaded, saved);
});

test("loadHudSettings falls back to defaults when storage is empty", () => {
  installMemoryStorage();
  assert.deepEqual(loadHudSettings(), DEFAULT_HUD_SETTINGS);
});
