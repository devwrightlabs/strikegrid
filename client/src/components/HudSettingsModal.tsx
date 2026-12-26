import { Volume2, VolumeX, X } from "lucide-react";
import type { Handedness, HudSettings, TouchScale } from "../lib/hudSettings";
import { sfx } from "../lib/sfx";

interface HudSettingsModalProps {
  settings: HudSettings;
  onChange: (next: HudSettings) => void;
  onClose: () => void;
}

const SCALES: TouchScale[] = ["compact", "standard", "large"];

export function HudSettingsModal({ settings, onChange, onClose }: HudSettingsModalProps) {
  const set = (patch: Partial<HudSettings>) => onChange({ ...settings, ...patch });

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hud-settings-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-cyan-500/35 bg-slate-900 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="hud-settings-title" className="text-lg font-black text-white">
            HUD &amp; Performance Settings
          </h2>
          <button
            type="button"
            aria-label="Close HUD settings"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          <fieldset>
            <legend className="text-xs font-bold tracking-[0.14em] text-cyan-300 uppercase">Touch control size</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {SCALES.map((scale) => (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={settings.touchScale === scale}
                  onClick={() => set({ touchScale: scale })}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold capitalize ${
                    settings.touchScale === scale
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-slate-700 bg-slate-950 text-slate-300"
                  }`}
                >
                  {scale}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-bold tracking-[0.14em] text-cyan-300 uppercase">Handedness</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["right", "left"] as Handedness[]).map((hand) => (
                <button
                  key={hand}
                  type="button"
                  aria-pressed={settings.handedness === hand}
                  onClick={() => set({ handedness: hand })}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold ${
                    settings.handedness === hand
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-slate-700 bg-slate-950 text-slate-300"
                  }`}
                >
                  {hand === "right" ? "Right-Handed" : "Left-Handed"}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="flex items-center justify-between text-xs font-bold tracking-[0.14em] text-cyan-300 uppercase">
              HUD opacity
              <span className="text-sm font-black text-white">{Math.round(settings.hudOpacity * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.55}
              max={1}
              step={0.05}
              value={settings.hudOpacity}
              aria-label="HUD opacity"
              onChange={(e) => set({ hudOpacity: Number(e.target.value) })}
              className="mt-3 h-11 w-full accent-cyan-400"
            />
          </label>

          <button
            type="button"
            aria-pressed={settings.sfxEnabled}
            data-testid="hud-sfx-toggle"
            onClick={() => {
              const nextEnabled = !settings.sfxEnabled;
              sfx.setEnabled(nextEnabled);
              set({ sfxEnabled: nextEnabled });
              if (nextEnabled) sfx.playUiClick();
            }}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-4 text-sm font-bold ${
              settings.sfxEnabled
                ? "border-emerald-400 bg-emerald-500/15 text-emerald-100"
                : "border-slate-700 bg-slate-950 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-2">
              {settings.sfxEnabled ? <Volume2 className="h-4 w-4 text-emerald-300" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
              Arcade Synth SFX
            </span>
            <span>{settings.sfxEnabled ? "SFX On" : "SFX Off"}</span>
          </button>

          <button
            type="button"
            aria-pressed={settings.autoFireDefault}
            onClick={() => set({ autoFireDefault: !settings.autoFireDefault })}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-4 text-sm font-bold ${
              settings.autoFireDefault
                ? "border-amber-400 bg-amber-500/15 text-amber-100"
                : "border-slate-700 bg-slate-950 text-slate-200"
            }`}
          >
            <span>Auto-Fire Assist by default</span>
            <span>{settings.autoFireDefault ? "On" : "Off"}</span>
          </button>

          <button
            type="button"
            aria-pressed={settings.performanceMode}
            onClick={() => set({ performanceMode: !settings.performanceMode })}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-4 text-sm font-bold ${
              settings.performanceMode
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-100"
                : "border-slate-700 bg-slate-950 text-slate-200"
            }`}
          >
            <span>60 FPS Performance Mode</span>
            <span>{settings.performanceMode ? "On" : "Off"}</span>
          </button>
          <p className="text-xs leading-relaxed text-slate-400">
            Performance Mode caps pixel ratio at 1, turns off antialiasing extras and shadows, and trims tracer bursts for smoother mobile play.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-cyan-400 px-4 text-sm font-black text-slate-950"
        >
          Done
        </button>
      </div>
    </div>
  );
}
