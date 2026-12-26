import { Crosshair, Flame, RotateCcw, Sparkles, Target, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WEAPON_LIST, WEAPONS, type WeaponId } from "../game/Weapons";
import {
  createStreakState,
  registerElimination,
  type StreakCallout,
  type StreakState,
} from "../lib/killstreak";
import { sfx } from "../lib/sfx";
import {
  compareWeapons,
  DEFAULT_TARGET_EHP,
  getWeaponMetrics,
  simulateRangeBurst,
  type RangeBurstResult,
} from "../lib/weaponCompare";

interface ArmoryRangePanelProps {
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onChallengeEvent: (event: "range_burst" | "elimination" | "streak" | "loadout_compare") => void;
}

export function ArmoryRangePanel({
  selectedWeapon,
  onSelectWeapon,
  onChallengeEvent,
}: ArmoryRangePanelProps) {
  const [compareId, setCompareId] = useState<WeaponId>(() =>
    selectedWeapon === "kestrel" ? "vx47" : "kestrel"
  );
  const [dummyHp, setDummyHp] = useState<number>(DEFAULT_TARGET_EHP);
  const [burstCount, setBurstCount] = useState<number>(0);
  const [lastBurst, setLastBurst] = useState<RangeBurstResult | null>(null);
  const [hitFlash, setHitFlash] = useState(false);
  const [streakState, setStreakState] = useState<StreakState>(() => createStreakState());
  const [announcer, setAnnouncer] = useState<StreakCallout | null>(null);
  const announcerTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (announcerTimer.current !== null) window.clearTimeout(announcerTimer.current);
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const primary = WEAPONS[selectedWeapon];
  const secondary = WEAPONS[compareId];
  const comparisons = compareWeapons(primary, secondary, WEAPON_LIST);
  const primaryMetrics = getWeaponMetrics(primary, DEFAULT_TARGET_EHP);

  const handlePrimaryPick = (id: WeaponId) => {
    onSelectWeapon(id);
    if (id === compareId) {
      const alt = WEAPON_LIST.find((w) => w.id !== id)?.id ?? "kestrel";
      setCompareId(alt);
    }
    sfx.playUiClick();
    onChallengeEvent("loadout_compare");
  };

  const handleSecondaryPick = (id: WeaponId) => {
    setCompareId(id);
    sfx.playUiClick();
    onChallengeEvent("loadout_compare");
  };

  const fireTestBurst = () => {
    const nextSeed = burstCount + 1;
    const hpBefore = dummyHp <= 0 ? DEFAULT_TARGET_EHP : dummyHp;
    const result = simulateRangeBurst(primary, hpBefore, undefined, nextSeed);
    setBurstCount(nextSeed);
    setLastBurst(result);
    setDummyHp(result.eliminated ? DEFAULT_TARGET_EHP : result.targetHpRemaining);
    setHitFlash(true);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setHitFlash(false), 180);

    sfx.playShot(primary.id);
    if (result.hits > 0) {
      sfx.playHit(result.headshots > 0, result.eliminated);
    }
    onChallengeEvent("range_burst");

    if (result.eliminated) {
      onChallengeEvent("elimination");
      const { state: nextStreak, callout } = registerElimination(streakState, Date.now());
      setStreakState(nextStreak);
      if (callout) {
        setAnnouncer(callout);
        onChallengeEvent("streak");
        if (callout.sfxType === "streak") {
          sfx.playStreakFanfare(callout.streak);
        } else {
          sfx.playMultiKill(callout.multiKill);
        }
        if (announcerTimer.current !== null) window.clearTimeout(announcerTimer.current);
        announcerTimer.current = window.setTimeout(() => setAnnouncer(null), 2600);
      }
    }
  };

  const resetRange = () => {
    setDummyHp(DEFAULT_TARGET_EHP);
    setLastBurst(null);
    setStreakState(createStreakState());
    setAnnouncer(null);
    sfx.playUiClick();
  };

  const shieldRemaining = Math.max(0, dummyHp - 100);
  const healthRemaining = Math.min(100, dummyHp);

  return (
    <div
      className="grid gap-4 lg:grid-cols-12"
      data-testid="armory-loadout-compare-range"
    >
      {/* Side-by-Side Weapon Loadout Compare */}
      <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-black text-white">Weapon Loadout Compare</h3>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs font-bold text-cyan-300">
            Delta vs. Rival
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="min-w-0">
            <span className="block text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              Primary (A)
            </span>
            <select
              aria-label="Primary weapon to compare"
              value={selectedWeapon}
              onChange={(e) => handlePrimaryPick(e.target.value as WeaponId)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-cyan-500/40 bg-slate-950 px-2.5 text-xs font-extrabold text-white focus:border-cyan-400 focus:outline-none"
            >
              {WEAPON_LIST.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.shortName}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className="block text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              Compare (B)
            </span>
            <select
              aria-label="Secondary weapon to compare"
              value={compareId}
              onChange={(e) => handleSecondaryPick(e.target.value as WeaponId)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-amber-500/40 bg-slate-950 px-2.5 text-xs font-extrabold text-white focus:border-amber-400 focus:outline-none"
            >
              {WEAPON_LIST.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.shortName}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 space-y-3" data-testid="weapon-compare-bars">
          {comparisons.map((row) => (
            <div key={row.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-200">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-cyan-300">{row.primaryDisplay}</span>
                  <span className="text-slate-500">vs</span>
                  <span className="font-bold text-amber-300">{row.secondaryDisplay}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-black ${
                      row.winner === "primary"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : row.winner === "secondary"
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {row.deltaLabel}
                  </span>
                </div>
              </div>
              <div className="space-y-1" aria-hidden="true">
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400 transition-all duration-200"
                    style={{ width: `${row.primaryBarPct}%` }}
                  />
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-800/80">
                  <div
                    className="h-full rounded-full bg-amber-400/85 transition-all duration-200"
                    style={{ width: `${row.secondaryBarPct}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Base DPS</p>
            <p className="text-sm font-black text-white">{primaryMetrics.dps}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Est. TTK</p>
            <p className="text-sm font-black text-cyan-300">{primaryMetrics.ttkMs}ms</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Mag / Reload</p>
            <p className="text-sm font-black text-amber-300">
              {primaryMetrics.magSize} / {primaryMetrics.reloadSec}s
            </p>
          </div>
        </div>
      </div>

      {/* Live Target-Dummy Range Tester */}
      <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-black text-white">Live Range Tester</h3>
          </div>
          <button
            type="button"
            onClick={resetRange}
            aria-label="Reset range dummy"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs font-bold text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {/* Killstreak / Multi-Kill Range Callout */}
        {announcer && (
          <div
            role="status"
            data-testid="range-streak-banner"
            className={`mt-2.5 rounded-xl border px-3 py-2 text-center ${
              announcer.accent === "rose"
                ? "border-rose-400/60 bg-rose-500/15 text-rose-200"
                : announcer.accent === "amber"
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                  : "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
            }`}
          >
            <p className="text-xs font-black tracking-widest uppercase">{announcer.headline}</p>
            <p className="text-[11px] font-semibold opacity-90">{announcer.subtitle}</p>
          </div>
        )}

        {/* Interactive Target Dummy Bay */}
        <button
          type="button"
          onClick={fireTestBurst}
          aria-label="Target dummy — tap to fire test burst"
          data-testid="range-target-dummy"
          className={`relative mt-3 flex h-36 w-full flex-col items-center justify-center overflow-hidden rounded-xl border transition ${
            hitFlash
              ? "border-amber-400 bg-amber-500/15"
              : "border-slate-700/80 bg-slate-950/90 hover:border-cyan-500/50"
          }`}
        >
          {/* Cyber Target Silhouette */}
          <div
            className="relative flex flex-col items-center transition-transform duration-100"
            style={{
              transform: hitFlash && lastBurst ? `translateY(-${Math.min(8, Math.round(lastBurst.recoilKickPx / 2))}px)` : "none",
            }}
          >
            <div className="h-7 w-7 rounded-full border-2 border-cyan-400/80 bg-cyan-500/15" />
            <div className="mt-1 h-12 w-12 rounded-xl border-2 border-cyan-400/70 bg-slate-900/90" />
          </div>

          {/* Impact Spread Reticle Dots */}
          {(lastBurst?.impactPoints ?? []).map((pt, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                pt.headshot ? "bg-amber-300 ring-2 ring-amber-400/50" : "bg-cyan-300"
              }`}
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
            />
          ))}

          <span className="mt-2 text-[11px] font-bold text-slate-400">
            Tap dummy or Fire Test Burst · {primary.shortName}
          </span>
        </button>

        {/* Dummy Shield & HP Bar */}
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-300">Target Dummy EHP</span>
            <span className="text-cyan-300">
              {healthRemaining} HP · {shieldRemaining} SHD
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1" aria-hidden="true">
            <div className="col-span-2 h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${healthRemaining}%` }}
              />
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${Math.round((shieldRemaining / 50) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Burst Telemetry Readout */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-2 text-center text-xs" data-testid="range-telemetry">
          <div>
            <p className="text-[11px] text-slate-400">Burst DMG</p>
            <p className="font-black text-white">{lastBurst ? lastBurst.totalDamage : 0}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Live DPS</p>
            <p className="font-black text-cyan-300">{lastBurst ? lastBurst.effectiveDps : primaryMetrics.dps}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Spread</p>
            <p className="font-black text-amber-300">{primaryMetrics.spreadPct}%</p>
          </div>
        </div>

        <button
          type="button"
          onClick={fireTestBurst}
          data-testid="fire-test-burst"
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-black text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-300"
        >
          <Flame className="h-4 w-4" />
          Fire Test Burst ({primary.shortName})
        </button>

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3 w-3 text-cyan-400" />
            Bursts: {burstCount}
          </span>
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-amber-400" />
            Dummy Streak: {streakState.streak} (Best {streakState.bestStreak})
          </span>
        </div>
      </div>
    </div>
  );
}
