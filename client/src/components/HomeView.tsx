import {
  Check,
  Copy,
  Crosshair,
  Flame,
  Layers,
  Play,
  Radar,
  Shield,
  Sparkles,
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
import { ArmoryRangePanel } from "./ArmoryRangePanel";
import { DailyChallengesPanel } from "./DailyChallengesPanel";
import { StrikeGridLogo } from "./Logo";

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

  // Re-run scrollIntoView after async leaderboard & shop catalog finish rendering so
  // direct navigation to /armory or /leaderboard lands cleanly on the section heading.
  useEffect(() => {
    const targetId =
      currentPath === "/armory"
        ? "armory"
        : currentPath === "/leaderboard"
          ? "leaderboard"
          : null;
    if (!targetId) return;

    let raf1 = 0;
    let raf2 = 0;
    const align = () => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
      }
    };

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(align);
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [currentPath, leaderboardSettled, catalogSettled]);

  const normalizedCode = normalizeSquadCode(joinInput);
  const codeValid = isValidSquadCode(normalizedCode);
  const activeCode = codeValid ? normalizedCode : roomCode || generateSquadCode();

  const copyInviteLink = async () => {
    const code = codeValid ? normalizedCode : generateSquadCode();
    setJoinInput(code);
    onRoomCodeChange(code);
    const shareUrl = buildSquadInviteUrl(window.location.origin, code);
    sfx.playUiClick();
    onChallengeEvent("squad_share");
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCheckout = async (itemId: string) => {
    setCheckoutItemId(itemId);
    setCheckoutNotice(null);
    sfx.playUiClick();
    try {
      const res = await requestShopCheckout(itemId);
      if (res.ok) {
        setCheckoutNotice("Quote locked via PegPay. Ready for non-custodial Pi confirmation.");
      } else {
        setCheckoutNotice(
          String(
            res.data?.message ||
              "Live Pi checkout is standing by. All 4v4 gameplay modes remain free to play."
          )
        );
      }
    } catch {
      setCheckoutNotice("Unable to reach checkout rail right now. All 4v4 modes remain playable.");
    } finally {
      setCheckoutItemId(null);
    }
  };

  return (
    <div className="sg-grid-bg min-h-screen w-full overflow-x-hidden text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-xl focus:bg-cyan-400 focus:px-4 focus:text-sm focus:font-black focus:text-slate-950"
      >
        Skip to content
      </a>
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <StrikeGridLogo size={36} />
            <div className="min-w-0">
              <p className="truncate text-base font-black tracking-tight text-white">StrikeGrid</p>
              <p className="truncate text-xs font-medium text-cyan-400">3D 4v4 WebGL2 Arena</p>
            </div>
          </div>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {[
              ["/arena", "Arena"],
              ["/leaderboard", "Leaderboard"],
              ["/armory", "Armory"],
            ].map(([path, label]) => (
              <a
                key={path}
                href={path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(path);
                }}
                className="inline-flex min-h-[44px] items-center px-3 text-sm font-bold text-slate-200 hover:text-cyan-200"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <div className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 text-xs font-bold text-cyan-200">
                <Shield className="h-4 w-4 text-cyan-400" />
                <span>@{user.username}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300 disabled:opacity-60 sm:text-sm"
              >
                <Shield className="h-4 w-4" />
                {authLoading ? "Connecting…" : "Sign in with Pi"}
              </button>
            )}
          </div>
        </div>
      </header>

      <nav aria-label="Primary" className="mx-auto flex max-w-6xl items-center gap-1 px-4 pt-2 md:hidden">
        {[
          ["/arena", "Arena"],
          ["/leaderboard", "Leaderboard"],
          ["/armory", "Armory"],
        ].map(([path, label]) => (
          <a
            key={path}
            href={path}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(path);
            }}
            className="inline-flex min-h-[44px] items-center px-3 text-sm font-bold text-slate-200"
          >
            {label}
          </a>
        ))}
      </nav>

      <main id="main-content" className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:py-10">
        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-200"
          >
            {authError}
          </div>
        )}

        {/* Hero Section */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-300">
              <Zap className="h-3.5 w-3.5" />
              Instant 60 FPS WebGL2 · Pi Browser Ready
            </div>

            <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Drop Into Stylized{" "}
              <span className="bg-gradient-to-r from-cyan-400 to-amber-400 bg-clip-text text-transparent">
                4v4 Cyber Arena
              </span>{" "}
              Combat.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Built natively for Pi Browser with dual-stick mobile controls, optional Auto-Fire Assist,
              4 swappable weapon loadouts, Jump Pads, shifting Energy Zones, Killstreaks, and smart AI
              bots so every lobby launches into instant 4v4 action.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onDeploy("standard", activeCode)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Deploy into 4v4 Arena
              </button>

              <button
                type="button"
                onClick={() => onDeploy("blitz", activeCode)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-5 py-3 text-sm font-extrabold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Timer className="h-4 w-4 text-amber-400" />
                Daily 3-Min Blitz Challenge
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenSettings}
                data-testid="open-hud-settings"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-4 text-sm font-bold text-cyan-200"
              >
                Controls &amp; 60 FPS
              </button>
              <button
                type="button"
                aria-pressed={settings.sfxEnabled}
                data-testid="quick-sfx-toggle"
                onClick={() => {
                  const nextEnabled = !settings.sfxEnabled;
                  sfx.setEnabled(nextEnabled);
                  onSettingsChange({ ...settings, sfxEnabled: nextEnabled });
                  if (nextEnabled) sfx.playUiClick();
                }}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-bold ${
                  settings.sfxEnabled
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-slate-900/80 text-slate-300"
                }`}
              >
                {settings.sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {settings.sfxEnabled ? "SFX On" : "SFX Off"}
              </button>
            </div>
          </div>

          {/* Right Panel: Loadout & 6-Char Private Squad Code */}
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-5 shadow-xl lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold tracking-[0.16em] text-cyan-400 uppercase">
                  Primary Loadout
                </h2>
                <span className="text-xs text-slate-400">Swap anytime in match</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {WEAPON_LIST.map((w) => {
                  const active = selectedWeapon === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        sfx.playUiClick();
                        onSelectWeapon(w.id);
                      }}
                      className={`min-h-[54px] rounded-xl border p-2.5 text-left transition ${
                        active
                          ? "border-cyan-400 bg-cyan-500/15 text-white"
                          : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold">{w.shortName}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs font-bold text-cyan-300">
                          {w.key}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{w.role}</p>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3" data-testid="loadout-stats">
                <p className="text-xs font-bold text-slate-300">{WEAPONS[selectedWeapon].name}</p>
                {[
                  { label: "Damage", value: WEAPONS[selectedWeapon].damage * WEAPONS[selectedWeapon].pellets, max: Math.max(...WEAPON_LIST.map((w) => w.damage * w.pellets)), display: String(WEAPONS[selectedWeapon].damage * WEAPONS[selectedWeapon].pellets) },
                  { label: "Fire Rate", value: 1000 / WEAPONS[selectedWeapon].fireRateMs, max: Math.max(...WEAPON_LIST.map((w) => 1000 / w.fireRateMs)), display: `${(1000 / WEAPONS[selectedWeapon].fireRateMs).toFixed(1)}/s` },
                  { label: "Range", value: WEAPONS[selectedWeapon].range, max: Math.max(...WEAPON_LIST.map((w) => w.range)), display: String(WEAPONS[selectedWeapon].range) },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                      <span>{stat.label}</span>
                      <span>{stat.display}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-cyan-400"
                        style={{ width: `${Math.max(8, Math.round((stat.value / stat.max) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-[0.16em] text-amber-400 uppercase">
                  <Users className="h-3.5 w-3.5" />
                  Quick-Join Private Squad
                </h2>
                <button
                  type="button"
                  data-testid="new-squad-code"
                  onClick={() => {
                    const next = generateSquadCode();
                    sfx.playUiClick();
                    setJoinInput(next);
                    onRoomCodeChange(next);
                    onChallengeEvent("squad_share");
                  }}
                  className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-cyan-300 hover:text-cyan-200"
                >
                  New Code
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  aria-label="Private squad 6-character code"
                  data-testid="squad-code-input"
                  value={joinInput}
                  maxLength={6}
                  onChange={(e) => {
                    const val = normalizeSquadCode(e.target.value);
                    setJoinInput(val);
                    onRoomCodeChange(val);
                  }}
                  placeholder="SG7K2P"
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 font-mono text-sm font-black tracking-[0.18em] text-white uppercase placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={copyInviteLink}
                  data-testid="copy-squad-invite"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied!" : "Copy Invite Link"}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  data-testid="squad-code-status"
                  className={codeValid ? "font-bold text-emerald-300" : "font-semibold text-amber-300"}
                >
                  {codeValid
                    ? joinedFromLink
                      ? `Joined Squad ${normalizedCode} via invite link`
                      : `Ready · 6-char Squad Code ${normalizedCode}`
                    : "Enter 6 letters/numbers (e.g. SG7K2P)"}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Friends opening your <span className="font-mono text-cyan-300">?squad={activeCode}</span> link in Pi Browser auto-join the same 4v4 squad lobby.
              </p>
            </div>
          </div>
        </section>

        {/* Daily Challenges & Local Mastery Badges */}
        <DailyChallengesPanel
          dailyState={dailyState}
          username={user ? user.username : "GuestPilot"}
        />

        {/* Arena Mechanics & Killstreaks */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <Crosshair className="h-5 w-5 text-cyan-400" />
            <h3 className="mt-2.5 text-sm font-extrabold text-white">4 Tactical Loadouts</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              VX-47 Assault Rifle, Kestrel SMG, 6-pellet Breacher Shotgun, and scoped Longshot Rail-Sniper.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <Radar className="h-5 w-5 text-amber-400" />
            <h3 className="mt-2.5 text-sm font-extrabold text-white">3-5-7 Killstreaks</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              3 Kills: UAV Radar Ping · 5 Kills: Speed Overdrive · 7 Kills: Orbital Pulse Airstrike.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <Layers className="h-5 w-5 text-cyan-400" />
            <h3 className="mt-2.5 text-sm font-extrabold text-white">Jump Pads &amp; Shifting Zones</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Launch onto elevated sightlines, hold the shifting Energy Zone for bonus shield regen, and grab Overcharge Crates.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <Flame className="h-5 w-5 text-amber-400" />
            <h3 className="mt-2.5 text-sm font-extrabold text-white">Mobile Touch + Auto-Fire</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Dual-stick virtual controls with optional Auto-Fire Assist for Pi Browser mobile, plus full WASD + Mouse on desktop.
            </p>
          </div>
        </section>

        {/* Ranked Pi Leaderboards */}
        <section id="leaderboard" className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-400" />
              <h2 className="text-lg font-black text-white">
                {leaderboardSource === "seeded" ? "Sample / Demo Standings" : "Ranked Pi Leaderboards"}
              </h2>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-bold text-cyan-300">
              {leaderboardSource === "seeded" ? "Sample / Demo Standings" : "Season 1 · Top Operators"}
            </span>
          </div>
          {leaderboardSource === "seeded" && (
            <p className="mt-2 text-xs font-semibold text-amber-200">
              Sample rivals — ranked standings begin when live leaderboards open.
            </p>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase">
                  <th className="py-2 pr-1.5">#</th>
                  <th className="py-2 pr-1.5">Operator</th>
                  <th className="py-2 pr-1.5">Tier</th>
                  <th className="py-2 pr-1.5 text-right">K</th>
                  <th className="py-2 pr-1.5 text-right">W</th>
                  <th className="py-2 text-right">K/D</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {standings.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-2 font-black text-slate-400">{row.rank}</td>
                    <td className="py-2.5 pr-2 font-bold text-white">{row.username}</td>
                    <td className="py-2.5 pr-2">
                      <span
                        className="inline-flex rounded-md border border-slate-700/80 bg-slate-950 px-2 py-0.5 text-xs font-bold"
                        style={{ color: row.tierColor }}
                      >
                        {row.rankTier}
                      </span>
                    </td>
                    <td className="py-2.5 pr-2 text-right font-semibold text-slate-200">{row.kills}</td>
                    <td className="py-2.5 pr-2 text-right font-semibold text-slate-200">{row.wins}</td>
                    <td className="py-2.5 text-right font-bold text-cyan-300">{row.kd.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cosmetic Armory & Passes + Interactive Loadout Compare & Range Tester */}
        <section id="armory" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-cyan-400" />
                <h2 className="text-lg font-black text-white">Cosmetic Armory &amp; Passes</h2>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Compare weapon loadouts, test bursts on the live range dummy, or unlock optional cosmetics via non-custodial Pi checkout.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-300">
              {catalog?.attribution || "Powered by PegPay"}
            </span>
          </div>

          <ArmoryRangePanel
            selectedWeapon={selectedWeapon}
            onSelectWeapon={onSelectWeapon}
            onChallengeEvent={onChallengeEvent}
          />

          {checkoutNotice && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-3 text-xs font-medium text-cyan-200">
              {checkoutNotice}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(catalog?.items ?? []).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 text-xs font-bold"
                      style={{ backgroundColor: `${item.accent}22`, color: item.accent }}
                    >
                      {item.badge}
                    </span>
                    <span className="text-sm font-black text-white">{item.displayPrice}</span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-white">{item.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCheckout(item.id)}
                  disabled={checkoutItemId === item.id}
                  className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-extrabold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-60"
                >
                  {checkoutItemId === item.id ? "Quoting…" : `Unlock · ${item.displayPrice}`}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950/90 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-slate-400 sm:flex-row">
          <p className="text-sm">StrikeGrid · Built by DevWright Labs · Powered by PegPay</p>
          <a
            href="mailto:devwrightlabs@gmail.com"
            className="inline-flex min-h-[44px] items-center text-sm text-cyan-300 hover:text-cyan-200"
          >
            devwrightlabs@gmail.com
          </a>
        </div>
      </footer>
    </div>
  );
}
