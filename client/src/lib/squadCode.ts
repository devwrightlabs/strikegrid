// 6-character alphanumeric Private Squad Code generator, validator, and invite link helpers.

const SQUAD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const SQUAD_CODE_LENGTH = 6;

export function normalizeSquadCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, SQUAD_CODE_LENGTH);
}

export function isValidSquadCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function generateSquadCode(rng: () => number = Math.random): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(rng() * SQUAD_ALPHABET.length) % SQUAD_ALPHABET.length;
    suffix += SQUAD_ALPHABET[idx];
  }
  return `SG${suffix}`;
}

export function buildSquadInviteUrl(origin: string, code: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const normalized = normalizeSquadCode(code);
  const finalCode = isValidSquadCode(normalized) ? normalized : generateSquadCode();
  return `${cleanOrigin}/?squad=${encodeURIComponent(finalCode)}`;
}

export function parseSquadCodeFromLocation(search: string, hash = ""): string | null {
  try {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const fromQuery = params.get("squad") || params.get("room");
    if (fromQuery) {
      const normalized = normalizeSquadCode(fromQuery);
      if (isValidSquadCode(normalized)) return normalized;
    }
  } catch {
    // Ignore malformed query string
  }

  if (hash) {
    const cleanHash = hash.replace(/^#/, "");
    const match = cleanHash.match(/(?:^|&)squad=([A-Za-z0-9-]+)/i);
    if (match?.[1]) {
      const normalized = normalizeSquadCode(match[1]);
      if (isValidSquadCode(normalized)) return normalized;
    }
  }

  return null;
}
