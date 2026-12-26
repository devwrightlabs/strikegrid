import { Award, Check, Copy, Flame, Home, RotateCcw, Shield, Target, Trophy } from "lucide-react";
import { useState } from "react";
import type { MatchResultSummary } from "../game/ArenaEngine";
import type { MatchReportResponse } from "../lib/api";

interface MvpCardProps {
  summary: MatchResultSummary;
  report: MatchReportResponse | null;
  username: string;
  onPlayAgain: () => void;
  onReturnHome: () => void;
}

export function MvpCard({ summary, report, username, onPlayAgain, onReturnHome }: MvpCardProps) {
  const [copied, setCopied] = useState(false);
  const kd = (summary.kills / Math.max(1, summary.deaths)).toFixed(2);
  const rankTier = report?.rankTier ?? "Silver";
  const tierColor = report?.tierColor ?? "#38bdf8";

  const copySquadLink = async () => {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(summary.roomCode)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-2xl border border-cyan-500/35 bg-slate-900/95 p-6 shadow-2xl">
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
            <span
              className="inline-flex items-center gap-1 text-sm font-extrabold"
              style={{ color: tierColor }}
            >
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

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-300"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={copySquadLink}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-sm font-bold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Squad Link Copied" : "Copy Squad Link"}
          </button>
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
          >
            <Home className="h-4 w-4" />
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
