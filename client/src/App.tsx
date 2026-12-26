import { useCallback, useEffect, useState } from "react";
import { ArenaView } from "./components/ArenaView";
import { HomeView } from "./components/HomeView";
import { HudSettingsModal } from "./components/HudSettingsModal";
import type { MatchMode } from "./game/ArenaEngine";
import type { WeaponId } from "./game/Weapons";
import {
  loadDailyState,
  recordChallengeEvent,
  saveDailyState,
  type ChallengeEventType,
  type DailyProgressState,
} from "./lib/dailyChallenges";
import { loadHudSettings, saveHudSettings, type HudSettings } from "./lib/hudSettings";
import { ensurePiInitialized, signInWithPi, type PiAuthUser } from "./lib/piSandbox";
import { sfx } from "./lib/sfx";
import {
  generateSquadCode,
  isValidSquadCode,
  normalizeSquadCode,
  parseSquadCodeFromLocation,
} from "./lib/squadCode";

type RouteView = "home" | "arena";

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

function viewFromPath(pathname: string): RouteView {
  if (normalizePath(pathname) === "/arena") return "arena";
  return "home";
}

const PAGE_TITLES: Record<string, string> = {
  "/": "StrikeGrid — 3D 4v4 Arena Shooter",
  "/arena": "Arena — StrikeGrid",
  "/leaderboard": "Ranked Leaderboards — StrikeGrid",
  "/armory": "Cosmetic Armory — StrikeGrid",
};

function syncDocumentMeta(pathname: string) {
  const path = normalizePath(pathname);
  document.title = PAGE_TITLES[path] || PAGE_TITLES["/"];
  const href = `https://strikegrid-app.pages.dev${path === "/" ? "/" : path}`;
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = href;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window === "undefined") return "/";
    return normalizePath(window.location.pathname);
  });
  const [view, setView] = useState<RouteView>(() => {
    if (typeof window === "undefined") return "home";
    return viewFromPath(window.location.pathname);
  });
  const [mode, setMode] = useState<MatchMode>("standard");
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>("vx47");
  const [joinedFromLink, setJoinedFromLink] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return parseSquadCodeFromLocation(window.location.search, window.location.hash) !== null;
  });
  const [roomCode, setRoomCode] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const parsed = parseSquadCodeFromLocation(window.location.search, window.location.hash);
      if (parsed) return parsed;
    }
    return generateSquadCode();
  });

  const [user, setUser] = useState<PiAuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [settings, setSettings] = useState<HudSettings>(() => loadHudSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyState, setDailyState] = useState<DailyProgressState>(() => loadDailyState());

  useEffect(() => {
    sfx.setEnabled(settings.sfxEnabled);
  }, [settings.sfxEnabled]);

  useEffect(() => {
    ensurePiInitialized();
    syncDocumentMeta(window.location.pathname);
    const onPop = () => {
      const path = normalizePath(window.location.pathname);
      setCurrentPath(path);
      setView(viewFromPath(path));
      syncDocumentMeta(path);
      const parsed = parseSquadCodeFromLocation(window.location.search, window.location.hash);
      if (parsed) {
        setRoomCode(parsed);
        setJoinedFromLink(true);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const handleChallengeEvent = useCallback((eventType: ChallengeEventType) => {
    setDailyState((prev) => {
      const { state } = recordChallengeEvent(prev, eventType, 1);
      return saveDailyState(state);
    });
  }, []);

  const navigate = (path: string) => {
    const url = new URL(path, window.location.origin);
    const normalized = normalizePath(url.pathname);
    window.history.pushState({}, "", normalized + url.search);
    setCurrentPath(normalized);
    setView(viewFromPath(normalized));
    syncDocumentMeta(normalized);
    if (normalized === "/") {
      window.scrollTo(0, 0);
    }
  };

  const updateSettings = (next: HudSettings) => {
    const saved = saveHudSettings(next);
    sfx.setEnabled(saved.sfxEnabled);
    setSettings(saved);
  };

  const handleRoomCodeChange = (nextRaw: string) => {
    const normalized = normalizeSquadCode(nextRaw);
    setRoomCode(normalized);
    if (isValidSquadCode(normalized) && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("squad", normalized);
      url.searchParams.delete("room");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const piUser = await signInWithPi();
      setUser(piUser);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Pi sign-in failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDeploy = (nextMode: MatchMode, code: string) => {
    const validCode = isValidSquadCode(normalizeSquadCode(code))
      ? normalizeSquadCode(code)
      : generateSquadCode();
    setMode(nextMode);
    setRoomCode(validCode);
    setCurrentPath("/arena");
    setView("arena");
    handleChallengeEvent("match_deploy");
    const url = new URL(window.location.href);
    url.pathname = "/arena";
    url.searchParams.set("squad", validCode);
    url.searchParams.delete("room");
    window.history.pushState({}, "", url.pathname + url.search);
    syncDocumentMeta("/arena");
  };

  if (view === "arena") {
    return (
      <ArenaView
        mode={mode}
        roomCode={roomCode}
        username={user ? user.username : "GuestPilot"}
        uid={user ? user.uid : "guest"}
        initialWeapon={selectedWeapon}
        settings={settings}
        onSettingsChange={updateSettings}
        onChallengeEvent={handleChallengeEvent}
        onExit={() => {
          setView("home");
          setCurrentPath("/");
          window.history.pushState({}, "", "/");
          syncDocumentMeta("/");
          window.scrollTo(0, 0);
        }}
        onJoinRoom={(code, nextMode) => {
          const validCode = normalizeSquadCode(code) || generateSquadCode();
          setRoomCode(validCode);
          setMode(nextMode);
          setCurrentPath("/arena");
          setView("arena");
          const url = new URL(window.location.href);
          url.pathname = "/arena";
          url.searchParams.set("squad", validCode);
          url.searchParams.delete("room");
          window.history.replaceState({}, "", url.pathname + url.search);
        }}
      />
    );
  }

  return (
    <>
      <HomeView
        currentPath={currentPath}
        user={user}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        selectedWeapon={selectedWeapon}
        onSelectWeapon={setSelectedWeapon}
        roomCode={roomCode}
        joinedFromLink={joinedFromLink}
        onRoomCodeChange={handleRoomCodeChange}
        onDeploy={handleDeploy}
        settings={settings}
        onSettingsChange={updateSettings}
        onOpenSettings={() => setSettingsOpen(true)}
        onNavigate={navigate}
        dailyState={dailyState}
        onChallengeEvent={handleChallengeEvent}
      />
      {settingsOpen && (
        <HudSettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  );
}
