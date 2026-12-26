import {
  Check,
  Copy,
  Crosshair,
  Flame,
  Play,
  Settings,
  Shield,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { WEAPON_LIST, WEAPONS, type WeaponId } from "../game/Weapons";
import type { MatchMode } from "../game/ArenaEngine";
import {
  fetchLeaderboard,
  fetchShopCatalog,
  requestShopCheckout,
  type LeaderboardEntry,
  type ShopCatalogResponse,
} from "../lib/api";
import type { ChallengeEventType, DailyProgressState } from "../lib/dailyChallenges";
import type { HudSettings } from "../lib/hudSettings";
import type { PiAuthUser } from "../lib/piSandbox";
import { sfx } from "../lib/sfx";
import {
  buildSquadInviteUrl,
  generateSquadCode,
  isValidSquadCode,
  normalizeSquadCode,
} from "../lib/squadCode";
import { CodStoreSection } from "./CodStoreSection";
import { DailyChallengesPanel } from "./DailyChallengesPanel";
import { StrikeGridLogo } from "./Logo";
import { WeaponTurntable3D } from "./WeaponTurntable3D";

interface HomeViewProps {
  currentPath: string;
  user: PiAuthUser | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  roomCode: string;
  joinedFromLink: boolean;
  onRoomCodeChange: (code: string) => void;
  onDeploy: (mode: MatchMode, roomCode: string) => void;
  settings: HudSettings;
  onSettingsChange: (next: HudSettings) => void;
  onOpenSettings: () => void;
  onNavigate: (path: string) => void;
  dailyState: DailyProgressState;
  onChallengeEvent: (event: ChallengeEventType) => void;
}

export function HomeView({
  currentPath,
  user,
  authLoading,
  authError,
  onSignIn,
  selectedWeapon,
  onSelectWeapon,
  roomCode,
  joinedFromLink,
  onRoomCodeChange,
  onDeploy,
  settings,
  onSettingsChange,
  onOpenSettings,
  onNavigate,
  dailyState,
  onChallengeEvent,
}: HomeViewProps) {
  const [standings, setStandings] = useState<LeaderboardEntry[]>([]);
  const [leaderboardSource, setLeaderboardSource] = useState<string>("seeded");
  const [leaderboardSettled, setLeaderboardSettled] = useState(false);
  const [catalog, setCatalog] = useState<ShopCatalogResponse | null>(null);
  const [catalogSettled, setCatalogSettled] = useState(false);
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState(roomCode);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutItemId, setCheckoutItemId] = useState<string | null>(null);
  const [opsTab, setOpsTab] = useState<"challenges" | "ranked">("challenges");

  useEffect(() => {
    setJoinInput(roomCode);
  }, [roomCode]);

  useEffect(() => {
    let active = true;
    fetchLeaderboard()
      .then((res) => {
        if (!active) return;
        setStandings(res.standings);
        setLeaderboardSource(res.source);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLeaderboardSettled(true);
      });

    fetchShopCatalog()
      .then((res) => {
        if (!active) return;
        setCatalog(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCatalogSettled(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Preserve Wave 3 direct route scrolling to #armory / #leaderboard after async settle
  useEffect(() => {
    const targetId =
      currentPath === "/leaderboard"
        ? "leaderboard"
        : currentPath === "/armory"
          ? "armory"
          : null;
    if (!targetId) return;
    if (targetId === "leaderboard") setOpsTab("ranked");

    const scrollTarget = () => {
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: "auto", block: "start" });
    };

    const raf1 = requestAnimationFrame(() => {
      scrollTarget();
      requestAnimationFrame(scrollTarget);
    });
    const timer = window.setTimeout(scrollTarget, 120);
    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [currentPath, catalogSettled, leaderboardSettled]);

  const activeWeaponCfg = WEAPONS[selectedWeapon];

  const handleCopyInvite = async () => {
    const url = buildSquadInviteUrl(window.location.origin, roomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleApplyJoinCode = () => {
    const norm = normalizeSquadCode(joinInput);
    if (isValidSquadCode(norm)) {
      onRoomCodeChange(norm);
    }
  };

  const handleToggleSfx = () => {
    const next = { ...settings, sfxEnabled: !settings.sfxEnabled };
    sfx.setEnabled(next.sfxEnabled);
    onSettingsChange(next);
  };

  const handleCheckout = async (checkoutId: string, displayName: string) => {
    setCheckoutItemId(checkoutId);
    setCheckoutNotice(null);
    const res = await requestShopCheckout(checkoutId);
    setCheckoutItemId(null);
    if (!res.ok) {
      setCheckoutNotice(
        `${displayName}: ${(typeof res.data?.message === "string" && res.data.message) || "PegPay checkout rail is currently offline (503 BILLING_RAIL_UNAVAILABLE). No Pi was charged."}`
      );
      return;
    }
    setCheckoutNotice(`${displayName}: Checkout rail ready (${typeof res.data?.pricePi === "string" ? res.data.pricePi : ""} Pi).`);
  };

  return (
    <div className="tac-bg min-h-screen text-slate-100">
      {/* Military-Minimalist Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090c11]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="flex items-center gap-2 text-left"
          >
            <StrikeGridLogo size={32} />
            <div>
              <span className="tac-display block text-base font-black uppercase leading-none tracking-widest text-white">
                STRIKEGRID
              </span>
              <span className="block text-[9px] font-bold uppercase tracking-[0.22em] text-amber-400">
                4V4 TACTICAL OPS
              </span>
            </div>
          </button>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            {[
              { path: "/", label: "Lobby" },
              { path: "/armory", label: "Store" },
              { path: "/leaderboard", label: "Ranked" },
            ].map((nav) => (
              <button
                key={nav.path}
                type="button"
                onClick={() => onNavigate(nav.path)}
                className={`chamfer-sm px-3 py-1.5 text-xs font-black uppercase tracking-wider transition ${
                  currentPath === nav.path
                    ? "bg-amber-400/15 text-amber-300 border border-amber-400/40"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSfx}
              aria-label={settings.sfxEnabled ? "Mute audio" : "Unmute audio"}
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white"
            >
              {settings.sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-rose-400" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open HUD settings"
              className="inline-flex h-9 w-9 items-center justify-center border border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </button>
            {user ? (
              <span className="chamfer-sm border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-1.5 font-mono text-[11px] font-bold text-cyan-200">
                @{user.username}
              </span>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="chamfer-sm inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap bg-amber-400 px-2 text-[10px] font-black uppercase tracking-wide text-slate-950 hover:bg-amber-300 disabled:opacity-60 sm:gap-1.5 sm:px-3 sm:text-[11px] sm:tracking-wider"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">{authLoading ? "Signing in..." : "Sign in with Pi"}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-3 py-4 pb-12 sm:px-5">
        {authError && (
          <div className="chamfer-sm border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {authError}
          </div>
        )}

        {/* AAA Brushed-Metal Lobby Stage with Live 3D Rotating Weapon Showcase */}
        <section className="tac-panel chamfer-lg relative overflow-hidden border border-slate-700/70">
          {/* Live 3D Weapon Showcase Backdrop */}
          <div className="relative h-56 w-full bg-gradient-to-b from-[#0e1420] via-[#0b1019] to-[#090c11] sm:h-72">
            <WeaponTurntable3D
              modelKind="weapon"
              weaponId={selectedWeapon}
              accentHex={activeWeaponCfg.accentHex}
              interactive={true}
              autoRotateSpeed={0.48}
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-cyan-400">
                  WebGL2 PBR Arena · Zero Lag
                </p>
                <h1 className="tac-display text-2xl font-black uppercase tracking-wider text-white sm:text-3xl">
                  {activeWeaponCfg.name}
                </h1>
              </div>
              <span className="chamfer-sm border border-slate-700/80 bg-slate-950/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                {activeWeaponCfg.role}
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Drag 3D Weapon · {activeWeaponCfg.magSize} RDS
            </div>
          </div>

          {/* Loadout Quick-Selector + Deploy Controls */}
          <div className="space-y-3 border-t border-slate-800/90 bg-[#0b0f16]/95 p-3.5 sm:p-4">
            <div className="grid grid-cols-4 gap-1.5">
              {WEAPON_LIST.map((w) => {
                const active = w.id === selectedWeapon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onSelectWeapon(w.id)}
                    className={`chamfer-sm flex min-h-[42px] flex-col items-center justify-center border px-1.5 py-1 text-center transition ${
                      active
                        ? "border-amber-400/75 bg-amber-400/15 text-amber-200"
                        : "border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                    }`}
                  >
                    <span className="tac-display text-[11px] font-black uppercase leading-tight">
                      {w.shortName}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">{w.damage} DMG</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onDeploy("standard", roomCode)}
                data-testid="deploy-standard-btn"
                className="chamfer-md inline-flex min-h-[48px] items-center justify-center gap-2 bg-amber-400 px-5 text-sm font-black uppercase tracking-widest text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Deploy to Arena (4v4)
              </button>
              <button
                type="button"
                onClick={() => onDeploy("blitz", roomCode)}
                className="chamfer-md inline-flex min-h-[48px] items-center justify-center gap-2 border border-cyan-400/50 bg-cyan-500/10 px-5 text-sm font-black uppercase tracking-widest text-cyan-200 hover:bg-cyan-500/20"
              >
                <Timer className="h-4 w-4" />
                3-Min Blitz Ops
              </button>
            </div>

            {/* Compact Private Squad 6-Char Room Code Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-400" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Squad Code
                </span>
                <span className="border border-cyan-400/40 bg-slate-950 px-2 py-0.5 font-mono text-xs font-black tracking-widest text-cyan-300">
                  {roomCode}
                </span>
                {joinedFromLink && (
                  <span className="text-[10px] font-bold uppercase text-emerald-400">Joined</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  maxLength={6}
                  aria-label="Enter 6-character squad code"
                  placeholder="SG1234"
                  className="h-8 w-24 border border-slate-700 bg-slate-950 px-2 font-mono text-xs font-bold uppercase tracking-widest text-white focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyJoinCode}
                  className="chamfer-sm h-8 border border-slate-700 bg-slate-800 px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-200 hover:border-cyan-400"
                >
                  Join
                </button>
                <button
                  type="button"
                  onClick={() => onRoomCodeChange(generateSquadCode())}
                  className="chamfer-sm h-8 border border-slate-700 bg-slate-900 px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-300 hover:text-white"
                >
                  New
                </button>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="chamfer-sm inline-flex h-8 items-center gap-1 border border-cyan-400/40 bg-cyan-500/10 px-2.5 text-[10px] font-black uppercase tracking-wider text-cyan-200 hover:bg-cyan-500/20"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Invite"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Mobile Nav Strip */}
        <div className="grid grid-cols-3 gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => onNavigate("/armory")}
            className="chamfer-sm flex min-h-[40px] items-center justify-center gap-1.5 border border-amber-400/40 bg-amber-400/10 text-[11px] font-black uppercase tracking-wider text-amber-200"
          >
            <Flame className="h-3.5 w-3.5" />
            3D Store
          </button>
          <button
            type="button"
            onClick={() => {
              setOpsTab("challenges");
              document.getElementById("ops-panel")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="chamfer-sm flex min-h-[40px] items-center justify-center gap-1.5 border border-slate-800 bg-slate-900/90 text-[11px] font-black uppercase tracking-wider text-slate-200"
          >
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            Challenges
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/leaderboard")}
            className="chamfer-sm flex min-h-[40px] items-center justify-center gap-1.5 border border-slate-800 bg-slate-900/90 text-[11px] font-black uppercase tracking-wider text-slate-200"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            Ranked
          </button>
        </div>

        {/* CoD Mobile-Inspired 3D Store (/armory) */}
        <CodStoreSection
          catalog={catalog}
          selectedWeapon={selectedWeapon}
          onSelectWeapon={onSelectWeapon}
          checkoutItemId={checkoutItemId}
          checkoutNotice={checkoutNotice}
          onCheckout={handleCheckout}
          onChallengeEvent={onChallengeEvent}
        />

        {/* Collapsible / Tabbed Operations Panel: Daily Challenges & Ranked Standings */}
        <section id="ops-panel" className="space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <button
              type="button"
              onClick={() => setOpsTab("challenges")}
              className={`chamfer-sm inline-flex min-h-[38px] items-center gap-1.5 border px-3 text-xs font-black uppercase tracking-wider ${
                opsTab === "challenges"
                  ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-800 bg-slate-900/80 text-slate-400"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              Daily Ops &amp; Badges
            </button>
            <button
              type="button"
              onClick={() => setOpsTab("ranked")}
              className={`chamfer-sm inline-flex min-h-[38px] items-center gap-1.5 border px-3 text-xs font-black uppercase tracking-wider ${
                opsTab === "ranked"
                  ? "border-amber-400/60 bg-amber-400/15 text-amber-200"
                  : "border-slate-800 bg-slate-900/80 text-slate-400"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Ranked Standings
            </button>
          </div>

          {opsTab === "challenges" ? (
            <DailyChallengesPanel dailyState={dailyState} username={user?.username ?? "Operator"} />
          ) : (
            <div id="leaderboard" className="tac-panel chamfer-md overflow-hidden border">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                <h2 className="tac-display text-base font-black uppercase tracking-wider text-white">
                  Global Ranked Leaderboard
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {leaderboardSource === "d1" ? "Live D1" : "Season Seeded"}
                </span>
              </div>
              <div className="divide-y divide-slate-800/80">
                {standings.slice(0, 8).map((row, idx) => (
                  <div
                    key={row.uid || row.username}
                    className="flex items-center justify-between px-4 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 font-mono font-black text-amber-400">#{idx + 1}</span>
                      <span className="font-bold text-slate-100">{row.username}</span>
                      <span className="border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-300">
                        {row.rankTier}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
                      <span>{row.kills}K</span>
                      <span>{row.kd} KD</span>
                      <span className="font-black text-amber-300">{row.rankPoints} RP</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
