import { useEffect, useState } from "react";
import { ArenaView } from "./components/ArenaView";
import { HomeView } from "./components/HomeView";
import { HudSettingsModal } from "./components/HudSettingsModal";
import { LegalView, type LegalPage } from "./components/LegalView";
import type { MatchMode } from "./game/ArenaEngine";
import type { WeaponId } from "./game/Weapons";
import { generateRoomCode } from "./lib/api";
import { loadHudSettings, saveHudSettings, type HudSettings } from "./lib/hudSettings";
import { ensurePiInitialized, signInWithPi, type PiAuthUser } from "./lib/piSandbox";

type RouteView = "home" | "arena" | LegalPage;

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

function legalFromPath(pathname: string): LegalPage | null {
  const path = normalizePath(pathname);
  if (path === "/terms" || path === "/privacy" || path === "/refund") return path.slice(1) as LegalPage;
  return null;
}

function viewFromPath(pathname: string): RouteView {
  const legal = legalFromPath(pathname);
  if (legal) return legal;
  if (normalizePath(pathname) === "/arena") return "arena";
  return "home";
}

const PAGE_TITLES: Record<string, string> = {
  "/": "StrikeGrid — 3D 4v4 Arena Shooter",
  "/arena": "Arena — StrikeGrid",
  "/leaderboard": "Ranked Leaderboards — StrikeGrid",
  "/armory": "Cosmetic Armory — StrikeGrid",
  "/terms": "Terms of Service — StrikeGrid",
  "/privacy": "Privacy Policy — StrikeGrid",
  "/refund": "Refund Policy — StrikeGrid",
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

function scrollForPath(pathname: string) {
  const path = normalizePath(pathname);
  const id = path === "/leaderboard" ? "leaderboard" : path === "/armory" ? "armory" : null;
  if (!id) {
    window.scrollTo(0, 0);
    return;
  }
  const scroll = () => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: "start" });
  };
  requestAnimationFrame(() => {
    scroll();
    window.setTimeout(scroll, 80);
  });
}

export default function App() {
  const [view, setView] = useState<RouteView>(() => {
    if (typeof window === "undefined") return "home";
    return viewFromPath(window.location.pathname);
  });
  const [mode, setMode] = useState<MatchMode>("standard");
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>("vx47");
  const [roomCode, setRoomCode] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("room");
      if (param && param.trim()) return param.trim().toUpperCase().slice(0, 12);
    }
    return generateRoomCode();
  });

  const [user, setUser] = useState<PiAuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [settings, setSettings] = useState<HudSettings>(() => loadHudSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    ensurePiInitialized();
    syncDocumentMeta(window.location.pathname);
    scrollForPath(window.location.pathname);
    const onPop = () => {
      setView(viewFromPath(window.location.pathname));
      syncDocumentMeta(window.location.pathname);
      scrollForPath(window.location.pathname);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (path: string) => {
    const url = new URL(path, window.location.origin);
    window.history.pushState({}, "", url.pathname + url.search);
    setView(viewFromPath(url.pathname));
    syncDocumentMeta(url.pathname);
    scrollForPath(url.pathname);
  };

  const updateSettings = (next: HudSettings) => {
    setSettings(saveHudSettings(next));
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
    setMode(nextMode);
    setRoomCode(code);
    setView("arena");
    if (normalizePath(window.location.pathname) !== "/arena") {
      const search = window.location.search;
      window.history.pushState({}, "", "/arena" + search);
    }
    syncDocumentMeta("/arena");
  };

  if (view === "terms" || view === "privacy" || view === "refund") {
    return <LegalView page={view} onNavigate={navigate} />;
  }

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
        onExit={() => {
          setView("home");
          window.history.pushState({}, "", "/");
          syncDocumentMeta("/");
          window.scrollTo(0, 0);
        }}
        onJoinRoom={(code, nextMode) => {
          setRoomCode(code);
          setMode(nextMode);
          setView("arena");
          const url = new URL(window.location.href);
          url.pathname = "/arena";
          url.searchParams.set("room", code);
          window.history.replaceState({}, "", url.pathname + url.search);
        }}
      />
    );
  }

  return (
    <>
      <HomeView
        user={user}
        authLoading={authLoading}
        authError={authError}
        onSignIn={handleSignIn}
        selectedWeapon={selectedWeapon}
        onSelectWeapon={setSelectedWeapon}
        roomCode={roomCode}
        onRoomCodeChange={setRoomCode}
        onDeploy={handleDeploy}
        onOpenSettings={() => setSettingsOpen(true)}
        onNavigate={navigate}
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
