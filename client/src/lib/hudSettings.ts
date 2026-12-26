// StrikeGrid HUD & Performance settings persisted in localStorage (no DB migration).

export const HUD_SETTINGS_KEY = "strikegrid_hud_settings_v1";

export type TouchScale = "compact" | "standard" | "large";
export type Handedness = "right" | "left";

export interface HudSettings {
  touchScale: TouchScale;
  handedness: Handedness;
  hudOpacity: number;
  autoFireDefault: boolean;
  performanceMode: boolean;
  sfxEnabled: boolean;
}

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  touchScale: "standard",
  handedness: "right",
  hudOpacity: 1,
  autoFireDefault: false,
  performanceMode: false,
  sfxEnabled: true,
};

export const TOUCH_SCALE_PX: Record<TouchScale, { joystick: number; knob: number; action: number; fire: number }> = {
  compact: { joystick: 88, knob: 36, action: 44, fire: 52 },
  standard: { joystick: 96, knob: 40, action: 48, fire: 56 },
  large: { joystick: 120, knob: 48, action: 56, fire: 68 },
};

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_HUD_SETTINGS.hudOpacity;
  const stepped = Math.round(value / 0.05) * 0.05;
  return Math.min(1, Math.max(0.55, Number(stepped.toFixed(2))));
}

export function normalizeHudSettings(input: unknown): HudSettings {
  const raw = input && typeof input === "object" ? (input as Partial<HudSettings>) : {};
  const touchScale: TouchScale =
    raw.touchScale === "compact" || raw.touchScale === "large" || raw.touchScale === "standard"
      ? raw.touchScale
      : DEFAULT_HUD_SETTINGS.touchScale;
  const handedness: Handedness = raw.handedness === "left" ? "left" : "right";
  const sfxEnabled = typeof raw.sfxEnabled === "boolean" ? raw.sfxEnabled : DEFAULT_HUD_SETTINGS.sfxEnabled;
  return {
    touchScale,
    handedness,
    hudOpacity: clampOpacity(typeof raw.hudOpacity === "number" ? raw.hudOpacity : Number(raw.hudOpacity)),
    autoFireDefault: Boolean(raw.autoFireDefault),
    performanceMode: Boolean(raw.performanceMode),
    sfxEnabled,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadHudSettings(): HudSettings {
  const store = getStorage();
  if (!store) return { ...DEFAULT_HUD_SETTINGS };
  try {
    const raw = store.getItem(HUD_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_HUD_SETTINGS };
    return normalizeHudSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_HUD_SETTINGS };
  }
}

export function saveHudSettings(next: HudSettings): HudSettings {
  const normalized = normalizeHudSettings(next);
  const store = getStorage();
  if (store) {
    try {
      store.setItem(HUD_SETTINGS_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota / private-mode failures; in-memory settings still apply.
    }
  }
  return normalized;
}
