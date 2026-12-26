import {
  Crosshair,
  Flame,
  LogOut,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArenaEngine,
  type HudSnapshot,
  type MatchMode,
  type MatchResultSummary,
} from "../game/ArenaEngine";
import { ARENA_HALF } from "../game/ArenaMap";
import { MultiTouchController } from "../game/touchControls";
import { WEAPON_LIST, WEAPONS, type WeaponId } from "../game/Weapons";
import { submitMatchReport, type MatchReportResponse } from "../lib/api";
import { TOUCH_SCALE_PX, type HudSettings } from "../lib/hudSettings";
import { sfx } from "../lib/sfx";
import { HudSettingsModal } from "./HudSettingsModal";
import { MvpCard } from "./MvpCard";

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
  const touchCtrlRef = useRef<MultiTouchController>(new MultiTouchController({ maxRadius: 40, adsMode: "toggle" }));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; sprinting: boolean }>({
    x: 0,
    y: 0,
    sprinting: false,
  });
  const [firingUi, setFiringUi] = useState(false);
  const [matchSummary, setMatchSummary] = useState<MatchResultSummary | null>(null);
  const [matchReport, setMatchReport] = useState<MatchReportResponse | null>(null);
  const [matchKey, setMatchKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState(roomCode);

  const muted = !settings.sfxEnabled;

  const handleToggleMute = useCallback(() => {
    const cur = settingsRef.current;
    const next = { ...cur, sfxEnabled: !cur.sfxEnabled };
    sfx.setEnabled(next.sfxEnabled);
    onSettingsChange(next);
  }, [onSettingsChange]);

  const syncTouchToEngine = useCallback(() => {
    const snap = touchCtrlRef.current.getSnapshot();
    setJoyKnob({ x: snap.knobX, y: snap.knobY, sprinting: snap.sprinting });
    setFiringUi(snap.firing);
    engineRef.current?.setTouchMove(snap.moveX, snap.moveY, snap.sprinting);
    engineRef.current?.setTouchFire(snap.firing);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setMatchSummary(null);
    setMatchReport(null);
    touchCtrlRef.current.reset();

    const engine = new ArenaEngine({
      container: el,
      mode,
      roomCode: activeRoom,
      username,
      initialWeapon,
      onChallengeEvent,
      onToggleMute: handleToggleMute,
      onHud: (snapshot) => setHud(snapshot),
      onMatchEnd: async (summary) => {
        touchCtrlRef.current.reset();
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

    const handleGlobalRelease = (e: PointerEvent) => {
      const before = touchCtrlRef.current.getSnapshot();
      touchCtrlRef.current.releasePointer(e.pointerId);
      const after = touchCtrlRef.current.getSnapshot();
      if (
        before.movePointerId !== after.movePointerId ||
        before.firePointerId !== after.firePointerId
      ) {
        setJoyKnob({ x: after.knobX, y: after.knobY, sprinting: after.sprinting });
        setFiringUi(after.firing);
        engine.setTouchMove(after.moveX, after.moveY, after.sprinting);
        engine.setTouchFire(after.firing);
      }
    };

    window.addEventListener("pointerup", handleGlobalRelease);
    window.addEventListener("pointercancel", handleGlobalRelease);

    return () => {
      window.removeEventListener("pointerup", handleGlobalRelease);
      window.removeEventListener("pointercancel", handleGlobalRelease);
      engine.dispose();
      engineRef.current = null;
    };
  }, [mode, activeRoom, username, uid, initialWeapon, matchKey, handleToggleMute]);

  // --- Independent Multi-Touch Pointer Handlers ---
  const handleMoveDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic or unsupported pointer */ }
    if (touchCtrlRef.current.onMoveDown(e.pointerId, e.clientX, e.clientY)) {
      syncTouchToEngine();
    }
  };

  const handleMoveMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (touchCtrlRef.current.onMoveMove(e.pointerId, e.clientX, e.clientY)) {
      syncTouchToEngine();
    }
  };

  const handleMoveUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (touchCtrlRef.current.onMoveUp(e.pointerId)) {
      syncTouchToEngine();
    }
  };

  const handleLookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic or unsupported pointer */ }
    touchCtrlRef.current.onLookDown(e.pointerId, e.clientX, e.clientY);
  };

  const handleLookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const delta = touchCtrlRef.current.onLookMove(e.pointerId, e.clientX, e.clientY);
    if (delta) {
      engineRef.current?.addTouchLook(delta.dx, delta.dy);
    }
  };

  const handleLookUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    touchCtrlRef.current.onLookUp(e.pointerId);
  };

  const handleFireDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic or unsupported pointer */ }
    if (touchCtrlRef.current.onFireDown(e.pointerId)) {
      const snap = touchCtrlRef.current.getSnapshot();
      setFiringUi(snap.firing);
      engineRef.current?.setTouchFire(true);
    }
  };

  const handleFireUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (touchCtrlRef.current.onFireUp(e.pointerId)) {
      setFiringUi(false);
      engineRef.current?.setTouchFire(false);
    }
  };

  const handleAdsDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (touchCtrlRef.current.onAdsDown(e.pointerId)) {
      const snap = touchCtrlRef.current.getSnapshot();
      engineRef.current?.setAds(snap.ads);
    }
  };

  const handleAdsUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    touchCtrlRef.current.onAdsUp(e.pointerId);
  };

  const weaponCfg = WEAPONS[hud?.weaponId ?? initialWeapon];
  const ammoRatio = hud
    ? hud.reloading
      ? hud.reloadProgress
      : Math.max(0, Math.min(1, hud.ammo / Math.max(1, hud.magSize)))
    : 1;
  const arcRadius = 22;
  const arcCircumference = 2 * Math.PI * arcRadius;
  const arcDashOffset = arcCircumference * (1 - ammoRatio);

  const scalePx = TOUCH_SCALE_PX[settings.touchScale];
  const isLeftHanded = settings.handedness === "left";

  const damageGradient =
    hud && hud.damageFlash > 0.04
      ? hud.damageSide === "left"
        ? `radial-gradient(circle at 0% 50%, rgba(244,63,94,${hud.damageFlash * 0.55}), transparent 55%)`
        : hud.damageSide === "right"
          ? `radial-gradient(circle at 100% 50%, rgba(244,63,94,${hud.damageFlash * 0.55}), transparent 55%)`
          : hud.damageSide === "back"
            ? `radial-gradient(circle at 50% 100%, rgba(244,63,94,${hud.damageFlash * 0.55}), transparent 55%)`
            : `radial-gradient(circle at 50% 0%, rgba(244,63,94,${hud.damageFlash * 0.55}), transparent 55%)`
      : "none";

  return (
    <div
      className="arena-touch-surface relative h-[100dvh] w-screen overflow-hidden bg-[#070a10] text-slate-100"
      data-testid="arena-root"
    >
      {/* Full-bleed 3D WebGL2 Canvas */}
      <div
        ref={mountRef}
        onClick={() => engineRef.current?.requestPointerLock()}
        className="arena-touch-surface absolute inset-0 h-full w-full"
      />

      {/* Right-side Look/Aim Pointer Surface (independent of left stick & buttons) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        data-testid="arena-look-zone"
        className={`arena-touch-surface absolute inset-y-0 z-10 w-[58%] ${isLeftHanded ? "left-0" : "right-0"}`}
      />

      {/* Directional Damage Vignette */}
      {hud && hud.damageFlash > 0.04 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-75"
          style={{ background: damageGradient }}
        />
      )}

      {/* Sniper Scope Overlay when Longshot ADS active */}
      {hud?.scoped && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="h-64 w-64 rounded-full border-2 border-amber-400/80 shadow-[0_0_0_9999px_rgba(4,7,12,0.82)]">
            <div className="relative h-full w-full">
              <div className="absolute inset-x-0 top-1/2 h-px bg-amber-300/70" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-amber-300/70" />
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Crosshair + Hit-Marker */}
      {hud?.alive && !hud?.paused && !hud?.scoped && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span
              className="absolute h-2.5 w-0.5 bg-white/90 transition-transform duration-100"
              style={{ transform: `translateY(${hud.ads ? -6 : -11}px)` }}
            />
            <span
              className="absolute h-2.5 w-0.5 bg-white/90 transition-transform duration-100"
              style={{ transform: `translateY(${hud.ads ? 6 : 11}px)` }}
            />
            <span
              className="absolute h-0.5 w-2.5 bg-white/90 transition-transform duration-100"
              style={{ transform: `translateX(${hud.ads ? -6 : -11}px)` }}
            />
            <span
              className="absolute h-0.5 w-2.5 bg-white/90 transition-transform duration-100"
              style={{ transform: `translateX(${hud.ads ? 6 : 11}px)` }}
            />
            <span className="h-1 w-1 rounded-full bg-cyan-300" />

            {/* Directional X Hit-Marker */}
            {hud.hitMarker !== "none" && (
              <div
                className={`absolute h-6 w-6 ${
                  hud.hitMarker === "kill"
                    ? "text-rose-500"
                    : hud.hitMarker === "head"
                      ? "text-amber-400"
                      : "text-white"
                }`}
              >
                <span className="absolute left-1/2 top-1/2 h-0.5 w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-current" />
                <span className="absolute left-1/2 top-1/2 h-0.5 w-6 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-current" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Translucent Tactical HUD */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-2.5"
        style={{ opacity: settings.hudOpacity }}
      >
        {/* Top-Left: Compact Tactical Radar + Zone */}
        <div className="flex flex-col gap-1">
          <div className="relative h-16 w-16 overflow-hidden border border-slate-600/50 bg-slate-950/65 backdrop-blur-sm">
            {hud && (
              <>
                <span
                  className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-400/70 bg-cyan-400/15"
                  style={{
                    left: `${50 + (hud.sectorPos.x / ARENA_HALF) * 42}%`,
                    top: `${50 + (hud.sectorPos.z / ARENA_HALF) * 42}%`,
                  }}
                />
                {hud.minimapBlips.map((b, i) => (
                  <span
                    key={i}
                    className={`absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${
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
          <span className="bg-slate-950/70 px-1.5 py-0.5 text-center text-[9px] font-bold uppercase tracking-wider text-cyan-300">
            {hud?.inEnergyZone ? "ZONE HELD" : hud?.activeSectorName || "CORE"}
          </span>
        </div>

        {/* Top-Center: Scoreboard + Timer */}
        <div className="flex flex-col items-center gap-1">
          <div className="chamfer-sm flex items-center gap-2 border border-slate-600/50 bg-slate-950/75 px-3 py-1 backdrop-blur-sm">
            <span className="font-mono text-xs font-black text-cyan-400">
              A {hud?.alphaScore ?? 0}
            </span>
            <span className="bg-slate-800/90 px-2 py-0.5 font-mono text-xs font-black text-white">
              {formatTime(hud?.remainingSec ?? (mode === "blitz" ? 180 : 300))}
            </span>
            <span className="font-mono text-xs font-black text-amber-400">
              {hud?.omegaScore ?? 0} O
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-300/90">
            <span>{activeRoom}</span>
            <span>·</span>
            <span>
              {hud?.kills ?? 0}K / {hud?.deaths ?? 0}D
            </span>
            {hud?.sprinting && <span className="text-amber-300">SPRINT</span>}
          </div>
        </div>

        {/* Top-Right: 1-Tap Mute Toggle + Pause + Settings + Compact Killfeed */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleMute}
              data-testid="arena-mute-btn"
              aria-label={muted ? "Unmute audio (M)" : "Mute audio (M)"}
              title={muted ? "Unmute (M)" : "Mute (M)"}
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-600/60 bg-slate-950/75 text-slate-200 backdrop-blur-sm hover:border-cyan-400"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(!hud?.paused)}
              aria-label="Pause match"
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-600/60 bg-slate-950/75 text-slate-200 backdrop-blur-sm hover:border-amber-400"
            >
              <Pause className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="HUD settings"
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-600/60 bg-slate-950/75 text-slate-200 backdrop-blur-sm hover:border-slate-400"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          {/* Compact Translucent 3-Line Killfeed */}
          {hud && hud.killFeed.length > 0 && (
            <div className="pointer-events-none flex flex-col items-end gap-0.5">
              {hud.killFeed.slice(0, 3).map((kf) => (
                <div
                  key={kf.id}
                  className="bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm"
                >
                  <span className={kf.killerTeam === "alpha" ? "text-cyan-300" : "text-amber-400"}>
                    {kf.killer}
                  </span>
                  <span className="mx-1 text-slate-400">[{kf.weapon}]</span>
                  <span className="text-slate-200">{kf.victim}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Killstreak / Multi-Kill Announcer Banner */}
      {(hud?.announcer || hud?.bannerText) && (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
          <div className="chamfer-sm border border-amber-400/60 bg-slate-950/85 px-4 py-1.5 text-center backdrop-blur-md">
            <p className="tac-display text-sm font-black uppercase tracking-[0.2em] text-amber-300">
              {hud.announcer ? hud.announcer.headline : hud.bannerText}
            </p>
          </div>
        </div>
      )}

      {/* Respawn Overlay */}
      {hud && !hud.alive && !hud.matchEnded && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-rose-950/35">
          <div className="chamfer-md border border-rose-400/50 bg-slate-950/90 px-6 py-4 text-center">
            <p className="tac-display text-lg font-black uppercase tracking-widest text-rose-400">
              Eliminated
            </p>
            <p className="mt-1 font-mono text-xs text-slate-300">
              Redeploying in {hud.respawnSec}s...
            </p>
          </div>
        </div>
      )}

      {/* Bottom Translucent Combat HUD + Independent Multi-Touch Controls */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48"
        style={{ opacity: settings.hudOpacity }}
      >
        {/* Left/Right Thumbstick (anchored cleanly inside 390px viewport) */}
        <div
          className={`pointer-events-auto absolute bottom-5 ${isLeftHanded ? "right-3" : "left-3"}`}
        >
          <div
            onPointerDown={handleMoveDown}
            onPointerMove={handleMoveMove}
            onPointerUp={handleMoveUp}
            onPointerCancel={handleMoveUp}
            data-testid="arena-move-stick"
            style={{ width: scalePx.joystick, height: scalePx.joystick }}
            className="arena-touch-surface relative flex items-center justify-center rounded-full border-2 border-slate-400/45 bg-slate-950/50 backdrop-blur-sm"
          >
            <span className="pointer-events-none text-[9px] font-bold uppercase tracking-widest text-slate-300/80">
              {joyKnob.sprinting ? "SPRINT" : "MOVE"}
            </span>
            <div
              className={`pointer-events-none absolute h-11 w-11 rounded-full border-2 transition-colors ${
                joyKnob.sprinting
                  ? "border-amber-300 bg-amber-400/45"
                  : "border-cyan-300/85 bg-cyan-400/35"
              }`}
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>
        </div>

        {/* Center-Bottom: Compact HP/Shield + SVG Ammo Arc + Quick Weapon Strip */}
        <div className="pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
          {(hud?.uavReady || hud?.overdriveReady || hud?.orbitalReady) && (
            <div className="flex items-center gap-1">
              {hud.uavReady && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerKillstreak(3)}
                  className="chamfer-sm inline-flex items-center gap-1 border border-cyan-400/70 bg-cyan-500/20 px-2 py-0.5 text-[9px] font-black uppercase text-cyan-200"
                >
                  <Radar className="h-3 w-3" />
                  UAV
                </button>
              )}
              {hud.overdriveReady && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerKillstreak(5)}
                  className="chamfer-sm inline-flex items-center gap-1 border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[9px] font-black uppercase text-amber-200"
                >
                  <Zap className="h-3 w-3" />
                  OVR
                </button>
              )}
              {hud.orbitalReady && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerKillstreak(7)}
                  className="chamfer-sm inline-flex items-center gap-1 border border-rose-400/70 bg-rose-500/25 px-2 py-0.5 text-[9px] font-black uppercase text-rose-200"
                >
                  <Flame className="h-3 w-3" />
                  ORB
                </button>
              )}
            </div>
          )}

          {/* Compact HP / Shield + SVG Radial Ammo Arc */}
          <div className="flex items-center gap-2 border border-slate-700/50 bg-slate-950/75 px-2 py-1 backdrop-blur-sm">
            <div className="w-20 space-y-1">
              <div className="flex items-center justify-between font-mono text-[9px] font-bold">
                <span className="inline-flex items-center gap-0.5 text-cyan-300">
                  <Shield className="h-2.5 w-2.5" />
                  {hud?.shield ?? 50}
                </span>
                <span className="text-emerald-300">{hud?.hp ?? 100}</span>
              </div>
              <div className="h-1 w-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${((hud?.shield ?? 50) / (hud?.maxShield ?? 50)) * 100}%` }}
                />
              </div>
              <div className="h-1.5 w-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${((hud?.hp ?? 100) / (hud?.maxHp ?? 100)) * 100}%` }}
                />
              </div>
            </div>

            <div className="relative flex h-11 w-11 items-center justify-center">
              <svg className="h-11 w-11 -rotate-90" viewBox="0 0 52 52" aria-hidden="true">
                <circle
                  cx="26"
                  cy="26"
                  r={arcRadius}
                  fill="none"
                  stroke="rgba(51,65,85,0.65)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="26"
                  cy="26"
                  r={arcRadius}
                  fill="none"
                  stroke={hud?.reloading ? "#fbbf24" : "#38bdf8"}
                  strokeWidth="3.5"
                  strokeDasharray={arcCircumference}
                  strokeDashoffset={arcDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center font-mono leading-none">
                <span className="text-[11px] font-black text-white">
                  {hud?.reloading ? "RLD" : (hud?.ammo ?? weaponCfg.magSize)}
                </span>
                <span className="text-[7px] text-slate-400">/{hud?.magSize ?? weaponCfg.magSize}</span>
              </div>
            </div>
          </div>

          {/* Ultra-Compact 1-2-3-4 Weapon Pills */}
          <div className="flex items-center gap-1">
            {WEAPON_LIST.map((w) => {
              const active = (hud?.weaponId ?? initialWeapon) === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => engineRef.current?.selectWeapon(w.id)}
                  className={`px-1.5 py-0.5 font-mono text-[9px] font-black uppercase transition ${
                    active
                      ? "border border-amber-400/80 bg-amber-400/20 text-amber-200"
                      : "border border-slate-700/60 bg-slate-950/70 text-slate-400"
                  }`}
                >
                  {w.key}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right/Left Combat Action Cluster: ADS, Reload, Jump, and Hold-to-Fire */}
        <div
          className={`pointer-events-auto absolute bottom-5 flex flex-col gap-2 ${isLeftHanded ? "left-3 items-start" : "right-3 items-end"}`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={handleAdsDown}
              onPointerUp={handleAdsUp}
              onPointerCancel={handleAdsUp}
              data-testid="arena-ads-btn"
              className={`arena-touch-surface inline-flex h-10 w-10 items-center justify-center rounded-full border text-[10px] font-black uppercase backdrop-blur-sm ${
                hud?.ads
                  ? "border-amber-300 bg-amber-400/35 text-amber-100"
                  : "border-slate-500/60 bg-slate-950/70 text-slate-200"
              }`}
            >
              ADS
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.triggerReload()}
              aria-label="Reload weapon"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-500/60 bg-slate-950/70 text-slate-200 backdrop-blur-sm"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerJump()}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-500/60 bg-slate-950/70 text-[9px] font-black uppercase text-slate-200 backdrop-blur-sm"
            >
              JMP
            </button>
            <button
              type="button"
              onPointerDown={handleFireDown}
              onPointerUp={handleFireUp}
              onPointerCancel={handleFireUp}
              data-testid="arena-fire-btn"
              style={{ width: scalePx.fire, height: scalePx.fire }}
              className={`arena-touch-surface inline-flex items-center justify-center rounded-full border-2 text-xs font-black uppercase tracking-wider shadow-lg transition-transform ${
                firingUi
                  ? "scale-95 border-amber-200 bg-rose-500/95 text-white"
                  : "border-rose-400/85 bg-rose-600/80 text-white"
              }`}
            >
              <Crosshair className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {hud?.paused && !matchSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
          <div className="tac-panel chamfer-lg w-full max-w-xs space-y-2.5 border p-5 text-center">
            <h2 className="tac-display text-xl font-black uppercase tracking-widest text-white">
              Match Paused
            </h2>
            <p className="text-[11px] text-slate-400">
              WASD Strafe · Shift Sprint · Q/RMB ADS · R Reload · M Mute
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(false)}
              className="chamfer-sm inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-amber-400 px-4 text-xs font-black uppercase tracking-widest text-slate-950"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Match
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.endMatchEarly()}
              className="chamfer-sm inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold uppercase tracking-wider text-cyan-200"
            >
              Finish &amp; View MVP Card
            </button>
            <button
              type="button"
              onClick={onExit}
              className="chamfer-sm inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-slate-700 bg-slate-800 px-4 text-xs font-bold uppercase tracking-wider text-slate-200"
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
