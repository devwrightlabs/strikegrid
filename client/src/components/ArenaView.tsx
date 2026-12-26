import {
  Crosshair,
  Flame,
  LogOut,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Shield,
  Settings,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import {
  ArenaEngine,
  type HudSnapshot,
  type MatchMode,
  type MatchResultSummary,
} from "../game/ArenaEngine";
import { ARENA_HALF } from "../game/ArenaMap";
import { WEAPON_LIST, WEAPONS, type WeaponId } from "../game/Weapons";
import { submitMatchReport, type MatchReportResponse } from "../lib/api";
import { sfx } from "../lib/sfx";
import { MvpCard } from "./MvpCard";
import { HudSettingsModal } from "./HudSettingsModal";
import { TOUCH_SCALE_PX, type HudSettings } from "../lib/hudSettings";

interface ArenaViewProps {
  mode: MatchMode;
  roomCode: string;
  username: string;
  uid: string;
  initialWeapon: WeaponId;
  settings: HudSettings;
  onSettingsChange: (next: HudSettings) => void;
  onExit: () => void;
  onJoinRoom: (code: string, mode: MatchMode) => void;
  onChallengeEvent?: (event: "elimination" | "streak") => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ArenaView({
  mode,
  roomCode,
  username,
  uid,
  initialWeapon,
  settings,
  onSettingsChange,
  onExit,
  onJoinRoom,
  onChallengeEvent,
}: ArenaViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const muted = !settings.sfxEnabled;
  const [matchSummary, setMatchSummary] = useState<MatchResultSummary | null>(null);
  const [matchReport, setMatchReport] = useState<MatchReportResponse | null>(null);
  const [matchKey, setMatchKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState(roomCode);

  // Dual-stick mobile touch state
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setMatchSummary(null);
    setMatchReport(null);

    const engine = new ArenaEngine({
      container: el,
      mode,
      roomCode: activeRoom,
      username,
      initialWeapon,
      onChallengeEvent,
      onHud: (snapshot) => setHud(snapshot),
      onMatchEnd: async (summary) => {
        setMatchSummary(summary);
        const rep = await submitMatchReport({
          uid,
          username,
          roomCode: summary.roomCode,
          mode: summary.mode,
          team: "alpha",
          won: summary.won,
          kills: summary.kills,
          deaths: summary.deaths,
          shotsFired: summary.shotsFired,
          shotsHit: summary.shotsHit,
          topStreak: summary.topStreak,
        });
        setMatchReport(rep);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [mode, activeRoom, username, uid, initialWeapon, matchKey]);

  const handleJoyStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    joyOrigin.current = { x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t || !joyOrigin.current) return;
    const maxR = 38;
    const dx = Math.max(-maxR, Math.min(maxR, t.clientX - joyOrigin.current.x));
    const dy = Math.max(-maxR, Math.min(maxR, t.clientY - joyOrigin.current.y));
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setTouchMove(dx / maxR, dy / maxR);
  };

  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchMove(0, 0);
  };

  const handleLookStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t || !lookLast.current) return;
    const dx = t.clientX - lookLast.current.x;
    const dy = t.clientY - lookLast.current.y;
    lookLast.current = { x: t.clientX, y: t.clientY };
    engineRef.current?.addTouchLook(dx, dy);
  };

  const handleLookEnd = () => {
    lookLast.current = null;
  };

  const activeWeapon = hud ? WEAPONS[hud.weaponId] : WEAPONS[initialWeapon];

  return (
    <div className="fixed inset-0 h-full w-full overflow-hidden bg-[#070B14] select-none touch-none">
      {/* 3D WebGL2 Mount */}
      <div
        ref={mountRef}
        onClick={() => engineRef.current?.requestPointerLock()}
        className="absolute inset-0 h-full w-full"
      />

      {/* Sniper Scope Vignette */}
      {hud?.scoped && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/70">
          <div className="relative h-64 w-64 rounded-full border-2 border-amber-400/80 bg-transparent shadow-[0_0_0_9999px_rgba(2,6,23,0.82)]">
            <div className="absolute inset-x-0 top-1/2 h-px bg-amber-400/70" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-amber-400/70" />
          </div>
        </div>
      )}

      {/* Center Crosshair + Hit Marker */}
      {hud?.alive && !hud.paused && !hud.matchEnded && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="relative h-8 w-8">
            <span className="absolute left-1/2 top-0 h-2.5 w-0.5 -translate-x-1/2 bg-cyan-300" />
            <span className="absolute bottom-0 left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-cyan-300" />
            <span className="absolute left-0 top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-cyan-300" />
            <span className="absolute right-0 top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-cyan-300" />
            <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400" />

            {hud.hitMarker !== "none" && (
              <div
                className={`absolute inset-0 flex items-center justify-center text-lg font-black ${
                  hud.hitMarker === "kill"
                    ? "text-rose-500"
                    : hud.hitMarker === "head"
                      ? "text-amber-300"
                      : "text-white"
                }`}
              >
                ×
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3">
        {/* Radar Minimap */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div
            aria-label="Tactical Radar Minimap"
            className={`relative h-20 w-20 overflow-hidden rounded-full border-2 bg-slate-950/80 backdrop-blur-sm sm:h-24 sm:w-24 ${
              hud?.uavActive ? "border-amber-400 shadow-lg shadow-amber-500/30" : "border-cyan-500/50"
            }`}
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-cyan-500/20" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-500/20" />
            {hud && (
              <>
                <span
                  className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-400/70 bg-cyan-400/20"
                  style={{
                    left: `${50 + (hud.sectorPos.x / ARENA_HALF) * 42}%`,
                    top: `${50 + (hud.sectorPos.z / ARENA_HALF) * 42}%`,
                  }}
                />
                {hud.minimapBlips.map((b, i) => (
                  <span
                    key={i}
                    className={`absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      b.isPlayer
                        ? "bg-white ring-2 ring-cyan-400"
                        : b.team === "alpha"
                          ? "bg-cyan-400"
                          : "bg-orange-500"
                    }`}
                    style={{
                      left: `${50 + (b.x / ARENA_HALF) * 42}%`,
                      top: `${50 + (b.z / ARENA_HALF) * 42}%`,
                    }}
                  />
                ))}
              </>
            )}
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1 text-center text-xs font-bold text-cyan-300">
            {hud?.inEnergyZone ? "ZONE SECURED" : hud?.activeSectorName || "Center Core"}
          </div>
        </div>

        {/* Center Match Scoreboard + Timer */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 backdrop-blur-md">
            <span className="text-xs font-black text-cyan-400">ALPHA {hud?.alphaScore ?? 0}</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs font-black text-white">
              {formatTime(hud?.remainingSec ?? (mode === "blitz" ? 180 : 300))}
            </span>
            <span className="text-xs font-black text-amber-400">{hud?.omegaScore ?? 0} OMEGA</span>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-slate-300">
            <span>{activeRoom}</span>
            <span>·</span>
            <span>
              K {hud?.kills ?? 0} / D {hud?.deaths ?? 0}
            </span>
          </div>
          {settings.performanceMode && (
            <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-xs font-bold text-cyan-200">
              60 FPS Perf
            </span>
          )}
        </div>

        {/* Top-Right Controls & Kill Feed */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={muted ? "Unmute sound" : "Mute sound"}
              onClick={() => {
                const nextEnabled = muted;
                sfx.setEnabled(nextEnabled);
                onSettingsChange({ ...settings, sfxEnabled: nextEnabled });
                if (nextEnabled) sfx.playUiClick();
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-label="Pause match"
              onClick={() => engineRef.current?.setPaused(!hud?.paused)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            aria-label="HUD and performance settings"
            onClick={() => {
              engineRef.current?.setPaused(true);
              setSettingsOpen(true);
            }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Floating Kill Feed */}
          <div className="hidden flex-col items-end gap-1 sm:flex">
            {(hud?.killFeed ?? []).map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 text-xs font-semibold"
              >
                <span className={item.killerTeam === "alpha" ? "text-cyan-300" : "text-orange-400"}>
                  {item.killer}
                </span>{" "}
                <span className="text-slate-400">[{item.weapon}]</span>{" "}
                <span className="text-slate-200">{item.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Killstreak & Multi-Kill Announcer Banner (non-blocking at 390x844) */}
      {hud?.announcer && (
        <div
          role="status"
          data-testid="arena-streak-banner"
          className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-4"
        >
          <div
            className={`rounded-2xl border px-4 py-2 text-center shadow-xl backdrop-blur-md ${
              hud.announcer.accent === "rose"
                ? "border-rose-400/70 bg-rose-950/90 text-rose-200"
                : hud.announcer.accent === "amber"
                  ? "border-amber-400/70 bg-amber-950/90 text-amber-200"
                  : "border-cyan-400/70 bg-cyan-950/90 text-cyan-200"
            }`}
          >
            <p className="text-sm font-black tracking-[0.16em] uppercase">{hud.announcer.headline}</p>
            <p className="text-[11px] font-semibold opacity-90">{hud.announcer.subtitle}</p>
          </div>
        </div>
      )}

      {/* Transient Overcharge / Utility Banner */}
      {hud?.bannerText && !hud?.announcer && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-4">
          <div className="rounded-xl border border-amber-400/50 bg-slate-950/90 px-4 py-2 text-center text-xs font-black tracking-wide text-amber-300 shadow-lg">
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Right-Side Touch Look Pad (Mobile/Tablet) */}
      <div
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        className={`absolute top-24 bottom-44 z-20 w-1/2 lg:hidden ${settings.handedness === "left" ? "left-0" : "right-0"}`}
        aria-label="Touch aim area"
      />

      {/* Killstreak Buttons (Right Edge) */}
      <div className="pointer-events-auto absolute right-3 top-32 z-30 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => engineRef.current?.triggerKillstreak(3)}
          disabled={!hud?.uavReady}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
            hud?.uavReady
              ? "border-cyan-400 bg-cyan-500/25 text-cyan-200 animate-pulse"
              : "border-slate-800 bg-slate-950/75 text-slate-400"
          }`}
        >
          <Radar className="h-4 w-4" />
          <span>3 · UAV</span>
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.triggerKillstreak(5)}
          disabled={!hud?.overdriveReady}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
            hud?.overdriveReady
              ? "border-amber-400 bg-amber-500/25 text-amber-200 animate-pulse"
              : "border-slate-800 bg-slate-950/75 text-slate-400"
          }`}
        >
          <Zap className="h-4 w-4" />
          <span>5 · DRIVE</span>
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.triggerKillstreak(7)}
          disabled={!hud?.orbitalReady}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
            hud?.orbitalReady
              ? "border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse"
              : "border-slate-800 bg-slate-950/75 text-slate-400"
          }`}
        >
          <Flame className="h-4 w-4" />
          <span>7 · PULSE</span>
        </button>
      </div>

      {/* Mobile Dual-Stick Controls + Action Cluster (<1024px) */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-44 z-30 flex items-end justify-between px-4 lg:hidden ${
          settings.handedness === "left" ? "flex-row-reverse" : ""
        }`}
        style={{ opacity: settings.hudOpacity }}
        data-handedness={settings.handedness}
      >
        {/* Left Virtual Joystick */}
        <div
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          aria-label="Movement joystick"
          className="pointer-events-auto relative flex items-center justify-center rounded-full border-2 border-cyan-500/40 bg-slate-950/60 backdrop-blur-sm"
          style={{ width: TOUCH_SCALE_PX[settings.touchScale].joystick, height: TOUCH_SCALE_PX[settings.touchScale].joystick, minWidth: 44, minHeight: 44 }}
        >
          <div
            className="rounded-full bg-cyan-400/80 shadow-lg"
            style={{
              width: TOUCH_SCALE_PX[settings.touchScale].knob,
              height: TOUCH_SCALE_PX[settings.touchScale].knob,
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
          />
        </div>

        {/* Right Action Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutoFire()}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold ${
                hud?.autoFire
                  ? "border-amber-400 bg-amber-500/25 text-amber-200"
                  : "border-slate-700 bg-slate-950/80 text-slate-300"
              }`}
            >
              {hud?.autoFire ? "AUTO: ON" : "AUTO: OFF"}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.triggerReload()}
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-bold text-slate-200"
              style={{ minHeight: TOUCH_SCALE_PX[settings.touchScale].action, minWidth: 44 }}
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerJump()}
              className="rounded-xl border border-cyan-500/40 bg-slate-950/80 px-3 text-xs font-extrabold text-cyan-200"
              style={{ minHeight: TOUCH_SCALE_PX[settings.touchScale].action, minWidth: 56 }}
            >
              JUMP
            </button>
            <button
              type="button"
              onTouchStart={() => engineRef.current?.setTouchFire(true)}
              onTouchEnd={() => engineRef.current?.setTouchFire(false)}
              onClick={() => engineRef.current?.setTouchFire(true)}
              className="inline-flex items-center justify-center gap-1 rounded-2xl bg-amber-400 px-4 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/30"
              style={{ minHeight: TOUCH_SCALE_PX[settings.touchScale].fire, minWidth: 72 }}
            >
              <Crosshair className="h-4 w-4" />
              FIRE
            </button>
          </div>
        </div>
      </div>

      {/* Bottom HUD: Health/Shield + Weapon Switcher + Ammo */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent p-3 sm:flex-row sm:items-end sm:justify-between">
        {/* Vitals */}
        <div className="flex w-full max-w-[230px] flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1 text-cyan-300">
              <Shield className="h-3.5 w-3.5" /> SHD {hud?.shield ?? 50}
            </span>
            <span className="text-white">HP {hud?.hp ?? 100}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${((hud?.shield ?? 50) / (hud?.maxShield ?? 50)) * 100}%` }}
            />
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${((hud?.hp ?? 100) / (hud?.maxHp ?? 100)) * 100}%` }}
            />
          </div>
        </div>

        {/* 4-Slot Weapon Switcher */}
        <div className="pointer-events-auto grid grid-cols-4 gap-1.5">
          {WEAPON_LIST.map((w) => {
            const active = (hud?.weaponId ?? initialWeapon) === w.id;
            return (
              <button
                key={w.id}
                type="button"
                data-weapon={w.id}
                aria-pressed={active}
                onClick={() => engineRef.current?.selectWeapon(w.id)}
                className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-center text-xs font-extrabold transition ${
                  active
                    ? "border-cyan-400 bg-cyan-500/25 text-white"
                    : "border-slate-800 bg-slate-950/80 text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="block truncate">{w.shortName}</span>
              </button>
            );
          })}
        </div>

        {/* Active Weapon & Ammo */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/85 px-3 py-2 sm:min-w-[180px]">
          <div className="min-w-0">
            <p data-testid="active-weapon-name" className="truncate text-xs font-extrabold text-cyan-300">
              {activeWeapon.shortName}
            </p>
            {hud?.reloading ? (
              <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            ) : (
              <p className="text-xs text-slate-400">Streak: {hud?.streak ?? 0}</p>
            )}
          </div>
          <p className="font-mono text-lg font-black text-white">
            {hud?.ammo ?? activeWeapon.magSize}
            <span className="text-xs text-slate-400">/{hud?.magSize ?? activeWeapon.magSize}</span>
          </p>
        </div>
      </div>

      {/* Respawn Overlay with Instant Loadout Swap */}
      {hud && !hud.alive && !hud.matchEnded && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-slate-900/95 p-5 text-center">
            <p className="text-xs font-bold tracking-[0.2em] text-rose-400 uppercase">Eliminated</p>
            <h2 className="mt-1 text-2xl font-black text-white">Respawning in {hud.respawnSec}s</h2>
            <p className="mt-1 text-xs text-slate-400">Swap your weapon before redeploying:</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {WEAPON_LIST.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => engineRef.current?.selectWeapon(w.id)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-extrabold ${
                    hud.weaponId === w.id
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-slate-700 bg-slate-950 text-slate-300"
                  }`}
                >
                  {w.shortName}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pause Menu Overlay */}
      {hud?.paused && !matchSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center">
            <h2 className="text-xl font-black text-white">Match Paused</h2>
            <p className="text-xs text-slate-400">
              Desktop: WASD Move · Click Aim/Fire · R Reload · 1-4 Weapons · E/F/G Streaks
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(false)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 text-sm font-black text-slate-950"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Match
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.endMatchEarly()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 text-sm font-bold text-amber-200"
            >
              Finish &amp; View MVP Card
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 text-sm font-bold text-slate-200"
            >
              <LogOut className="h-4 w-4" />
              Return to Lobby
            </button>
          </div>
        </div>
      )}

      {settingsOpen && (
        <HudSettingsModal
          settings={settings}
          onChange={(next) => {
            onSettingsChange(next);
            engineRef.current?.applyPerformanceMode(next.performanceMode);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Post-Match MVP Highlight Card */}
      {matchSummary && (
        <MvpCard
          summary={{ ...matchSummary, roomCode: activeRoom }}
          report={matchReport}
          username={username}
          onPlayAgain={() => setMatchKey((k) => k + 1)}
          onReturnHome={onExit}
          onJoinRematch={(code) => {
            setActiveRoom(code);
            setMatchSummary(null);
            setMatchKey((k) => k + 1);
            onJoinRoom(code, mode);
          }}
        />
      )}
    </div>
  );
}
