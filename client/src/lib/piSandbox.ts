// Sandbox-aware Pi SDK helper for StrikeGrid.
// Strictly detects sandbox.minepi.com via URL hostname parsing (never loose .includes()).

export interface PiInitOptions {
  version: "2.0";
  sandbox?: true;
}

export interface PiSandboxEnv {
  hostname?: string;
  ancestorOrigins?: ArrayLike<string> | null;
  referrer?: string;
}

function parseHostname(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isPiSandbox(envOverride?: PiSandboxEnv): boolean {
  const hostname =
    envOverride?.hostname !== undefined
      ? envOverride.hostname.toLowerCase()
      : typeof window !== "undefined"
        ? window.location.hostname.toLowerCase()
        : "";

  if (hostname === "sandbox.minepi.com") return true;

  const ancestors =
    envOverride?.ancestorOrigins !== undefined
      ? envOverride.ancestorOrigins
      : typeof window !== "undefined"
        ? window.location.ancestorOrigins
        : null;

  if (ancestors && ancestors.length > 0) {
    for (let i = 0; i < ancestors.length; i++) {
      if (parseHostname(ancestors[i]) === "sandbox.minepi.com") return true;
    }
  }

  const referrer =
    envOverride?.referrer !== undefined
      ? envOverride.referrer
      : typeof document !== "undefined"
        ? document.referrer
        : "";

  if (parseHostname(referrer) === "sandbox.minepi.com") return true;

  return false;
}

export function piInitOptions(envOverride?: PiSandboxEnv): PiInitOptions {
  if (isPiSandbox(envOverride)) {
    return { version: "2.0", sandbox: true };
  }
  return { version: "2.0" };
}

export interface PiAuthUser {
  uid: string;
  username: string;
}

interface PiWindow {
  Pi?: {
    init: (opts: PiInitOptions) => void;
    authenticate: (
      scopes: string[],
      onIncompletePaymentFound?: (payment: unknown) => void
    ) => Promise<{ accessToken: string; user?: { uid?: string; username?: string } }>;
  };
}

let piInitialized = false;

export function ensurePiInitialized(): boolean {
  const w = window as unknown as PiWindow;
  if (!w.Pi || typeof w.Pi.init !== "function") return false;
  if (!piInitialized) {
    w.Pi.init(piInitOptions());
    piInitialized = true;
  }
  return true;
}

export async function signInWithPi(): Promise<PiAuthUser> {
  const w = window as unknown as PiWindow;
  if (!ensurePiInitialized() || !w.Pi) {
    throw new Error("Open StrikeGrid inside Pi Browser to sign in with Pi Network.");
  }

  const auth = await w.Pi.authenticate(["username", "payments"], () => {
    // Incomplete payment callback placeholder
  });

  if (!auth?.accessToken) {
    throw new Error("Pi authentication did not return an access token.");
  }

  const resp = await fetch("/api/auth/pi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: auth.accessToken }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.user?.uid || !data?.user?.username) {
    throw new Error(data?.message || "Server-side Pi verification failed.");
  }

  return {
    uid: String(data.user.uid),
    username: String(data.user.username),
  };
}
