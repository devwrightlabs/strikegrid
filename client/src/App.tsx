import { useEffect, useState } from "react";
import { ArenaView } from "./components/ArenaView";
import { HomeView } from "./components/HomeView";
import type { MatchMode } from "./game/ArenaEngine";
import type { WeaponId } from "./game/Weapons";
import { generateRoomCode } from "./lib/api";
import { ensurePiInitialized, signInWithPi, type PiAuthUser } from "./lib/piSandbox";

export default function App() {
  const [view, setView] = useState<"home" | "arena">("home");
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

  useEffect(() => {
    ensurePiInitialized();
  }, []);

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
  };

  if (view === "arena") {
    return (
      <ArenaView
        mode={mode}
        roomCode={roomCode}
        username={user ? user.username : "GuestPilot"}
        uid={user ? user.uid : "guest"}
        initialWeapon={selectedWeapon}
        onExit={() => setView("home")}
      />
    );
  }

  return (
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
    />
  );
}
