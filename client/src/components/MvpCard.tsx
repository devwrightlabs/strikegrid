import { Award, Check, Copy, Download, Flame, Home, RotateCcw, Share2, Shield, Swords, Target, Trophy } from "lucide-react";
import { useState } from "react";
import type { MatchResultSummary } from "../game/ArenaEngine";
import type { MatchReportResponse } from "../lib/api";
import {
  downloadBlob,
  formatMvpKd,
  formatMvpSummaryText,
  mvpCardPngBlob,
  type MvpCardModel,
} from "../lib/mvpCardCanvas";

interface MvpCardProps {
  summary: MatchResultSummary;
  report: MatchReportResponse | null;
  username: string;
  onPlayAgain: () => void;
  onReturnHome: () => void;
  onJoinRematch: (code: string) => void;
}

interface RematchResponse {
  roomCode?: string;
  inviteUrl?: string;
}

export function MvpCard({ summary, report, username, onPlayAgain, onReturnHome, onJoinRematch }: MvpCardProps) {
  const [copied, setCopied] = useState(false);
  const [rematchCode, setRematchCode] = useState<string | null>(null);
  const [rematchUrl, setRematchUrl] = useState<string | null>(null);
  const [rematchCopied, setRematchCopied] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const kd = formatMvpKd(summary.kills, summary.deaths);
  const rankTier = report?.rankTier ?? "Silver";
  const tierColor = report?.tierColor ?? "#38bdf8";

  const cardModel: MvpCardModel = {
    won: summary.won,
    username,
    kills: summary.kills,
    deaths: summary.deaths,
    accuracy: summary.accuracy,
    topStreak: summary.topStreak,
    rankTier,
    mode: summary.mode,
    roomCode: summary.roomCode,
    alphaScore: summary.alphaScore,
    omegaScore: summary.omegaScore,
  };

  const copySquadLink = async () => {
    const shareUrl = `https://strikegrid-app.pages.dev/?room=${encodeURIComponent(summary.roomCode)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const startRematch = async () => {
    setRematchBusy(true);
    try {
      const resp = await fetch(`/api/rooms/${encodeURIComponent(summary.roomCode)}/rematch`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
      });
      const data = (await resp.json().catch(() => ({}))) as RematchResponse;
      let code = typeof data.roomCode === "string" ? data.roomCode : "";
      if (!resp.ok || !code) {
        const created = await fetch("/api/rooms/create", { method: "POST", headers: { Accept: "application/json" } });
        const createdData = (await created.json().catch(() => ({}))) as RematchResponse;
        code = typeof createdData.roomCode === "string" ? createdData.roomCode : "";
      }
      if (!code) throw new Error("No rematch code");
      const invite = `https://strikegrid-app.pages.dev/?room=${encodeURIComponent(code)}`;
      setRematchCode(code);
      setRematchUrl(invite);
      try {
        await navigator.clipboard.writeText(invite);
        setRematchCopied(true);
      } catch {
        setRematchCopied(false);
      }
    } catch {
      setShareNote("Could not create a rematch room. Try again.");
    } finally {
      setRematchBusy(false);
    }
  };

  const downloadCard = async () => {
    const blob = await mvpCardPngBlob(cardModel);
    downloadBlob(blob, "strikegrid-mvp-card.png");
  };

  const shareCard = async () => {
    const text = formatMvpSummaryText(cardModel);
    try {
      const blob = await mvpCardPngBlob(cardModel);
      const file = new File([blob], "strikegrid-mvp-card.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (typeof nav.share === "function" && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({ title: "StrikeGrid MVP", text, files: [file] });
        setShareNote("MVP card shared.");
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // clipboard may be unavailable
      }
      downloadBlob(blob, "strikegrid-mvp-card.png");
      setShareNote("MVP card downloaded and summary copied.");
    } catch {
      setShareNote("Could not share the MVP card.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/90 p-3 backdrop-blur-md">
      <div className="my-auto w-full max-w-lg rounded-2xl border border-cyan-500/35 bg-slate-900/95 p-5 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-cyan-400 uppercase">
              {summary.mode === "blitz" ? "Daily 3-Min Blitz" : "4v4 Arena Match"} · {summary.roomCode}
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-white">
              {summary.won ? "VICTORY — ALPHA SQUAD" : "DEFEAT — OMEGA SQUAD"}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300">
            <Trophy className="h-4 w-4" />
            MVP HIGHLIGHT
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
          <div>
            <p className="text-xs text-slate-400">Operator</p>
            <p className="text-base font-bold text-white">{username}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400">Final Score</p>
            <p className="text-lg font-black text-cyan-300">
              {summary.alphaScore} <span className="text-slate-500">:</span>{" "}
              <span className="text-amber-400">{summary.omegaScore}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Season Rank</p>
            <span className="inline-flex items-center gap-1 text-sm font-extrabold" style={{ color: tierColor }}>
              <Award className="h-4 w-4" />
              {rankTier}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <p className="text-xs text-slate-400">Elims / Deaths</p>
            <p className="mt-1 text-lg font-black text-white">
              {summary.kills} / {summary.deaths}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <p className="text-xs text-slate-400">K/D Ratio</p>
            <p className="mt-1 text-lg font-black text-cyan-300">{kd}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <p className="text-xs text-slate-400 flex items-center justify-center gap-1">
              <Target className="h-3.5 w-3.5 text-cyan-400" /> Accuracy
            </p>
            <p className="mt-1 text-lg font-black text-white">{summary.accuracy}%</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-center">
            <p className="text-xs text-slate-400 flex items-center justify-center gap-1">
              <Flame className="h-3.5 w-3.5 text-amber-400" /> Top Streak
            </p>
            <p className="mt-1 text-lg font-black text-amber-300">{summary.topStreak}</p>
          </div>
        </div>

        {summary.mode === "blitz" && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
            <Shield className="h-4 w-4 shrink-0 text-amber-400" />
            Daily 3-Minute Blitz Completed! +{report?.blitzBonus ?? 45} Bonus Seasonal Rank Points awarded.
          </div>
        )}

        {rematchCode && rematchUrl && (
          <div className="mt-4 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-3">
            <p className="text-sm font-extrabold text-cyan-100">
              {rematchCopied ? "Rematch Link Copied!" : "Rematch room ready"}
            </p>
            <p className="mt-1 text-sm font-bold text-white">{rematchCode}</p>
            <p className="mt-1 break-all text-xs text-slate-300">{rematchUrl}</p>
            <button
              type="button"
              onClick={() => onJoinRematch(rematchCode)}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-black text-slate-950"
            >
              <Swords className="h-4 w-4" />
              Join Rematch
            </button>
          </div>
        )}

        {shareNote && <p className="mt-3 text-xs font-semibold text-cyan-200">{shareNote}</p>}

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={startRematch}
            disabled={rematchBusy}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
          >
            <Swords className="h-4 w-4" />
            {rematchBusy ? "Creating Rematch…" : "Rematch Squad"}
          </button>
          <button
            type="button"
            onClick={downloadCard}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-sm font-bold text-cyan-200"
          >
            <Download className="h-4 w-4" />
            Download MVP Card (PNG)
          </button>
          <button
            type="button"
            onClick={shareCard}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-200"
          >
            <Share2 className="h-4 w-4" />
            Share MVP Card
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={copySquadLink}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-sm font-bold text-cyan-200"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Squad Link Copied" : "Copy Squad Link"}
          </button>
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200"
          >
            <Home className="h-4 w-4" />
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
