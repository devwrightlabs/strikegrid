// Client-side 800×440 StrikeGrid MVP highlight card renderer (HTML5 canvas PNG).

export interface MvpCardModel {
  won: boolean;
  username: string;
  kills: number;
  deaths: number;
  accuracy: number;
  topStreak: number;
  rankTier: string;
  mode: "standard" | "blitz" | string;
  roomCode: string;
  alphaScore?: number;
  omegaScore?: number;
}

export function formatMvpKd(kills: number, deaths: number): string {
  const k = Math.max(0, Number(kills) || 0);
  const d = Math.max(0, Number(deaths) || 0);
  return (k / Math.max(1, d)).toFixed(2);
}

export function formatMvpSummaryText(card: MvpCardModel): string {
  const outcome = card.won ? "VICTORY" : "DEFEAT";
  const modeLabel = card.mode === "blitz" ? "Daily 3-Min Blitz" : "4v4 Arena";
  return [
    `StrikeGrid ${outcome}`,
    "MVP HIGHLIGHT",
    card.username,
    modeLabel,
    card.roomCode,
    `Kills ${Math.max(0, card.kills)}`,
    `Deaths ${Math.max(0, card.deaths)}`,
    `K/D ${formatMvpKd(card.kills, card.deaths)}`,
    `Accuracy ${Math.max(0, Math.round(card.accuracy))}%`,
    `Top Killstreak ${Math.max(0, card.topStreak)}`,
    `Rank ${card.rankTier}`,
    "strikegrid-app.pages.dev",
  ].join(" · ");
}

function drawHexEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.strokeStyle = "#22D3EE";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.restore();
}

export function renderMvpCardCanvas(card: MvpCardModel): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 440;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const bg = ctx.createLinearGradient(0, 0, 800, 440);
  bg.addColorStop(0, "#070B14");
  bg.addColorStop(1, "#0B1528");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 440);

  ctx.strokeStyle = "rgba(34, 211, 238, 0.18)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 800; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 440);
    ctx.stroke();
  }
  for (let y = 0; y <= 440; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "#22D3EE";
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 768, 408);

  drawHexEmblem(ctx, 78, 78, 34);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText("StrikeGrid", 128, 72);
  ctx.fillStyle = "#22D3EE";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(card.mode === "blitz" ? "Daily 3-Min Blitz" : "4v4 Arena Match", 128, 98);

  ctx.fillStyle = card.won ? "#22D3EE" : "#FB923C";
  ctx.font = "900 42px system-ui, sans-serif";
  ctx.fillText(card.won ? "VICTORY" : "DEFEAT", 48, 176);

  ctx.fillStyle = "#FBBF24";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText("MVP HIGHLIGHT", 560, 78);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText("Operator", 48, 220);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText(card.username.slice(0, 22), 48, 254);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText("Season Rank", 560, 220);
  ctx.fillStyle = "#FBBF24";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText(card.rankTier, 560, 254);

  const stats: Array<[string, string]> = [
    ["Kills", String(Math.max(0, card.kills))],
    ["Deaths", String(Math.max(0, card.deaths))],
    ["K/D", formatMvpKd(card.kills, card.deaths)],
    ["Accuracy", `${Math.max(0, Math.round(card.accuracy))}%`],
    ["Top Streak", String(Math.max(0, card.topStreak))],
  ];
  stats.forEach(([label, value], i) => {
    const x = 48 + i * 146;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(x, 286, 132, 78);
    ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
    ctx.strokeRect(x, 286, 132, 78);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(label, x + 14, 312);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "800 26px system-ui, sans-serif";
    ctx.fillText(value, x + 14, 346);
  });

  ctx.fillStyle = "#67E8F9";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText("strikegrid-app.pages.dev", 48, 400);
  ctx.fillStyle = "#94A3B8";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(card.roomCode, 640, 400);

  return canvas;
}

export async function mvpCardPngBlob(card: MvpCardModel): Promise<Blob> {
  const canvas = renderMvpCardCanvas(card);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not export MVP card PNG.");
  return blob;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
