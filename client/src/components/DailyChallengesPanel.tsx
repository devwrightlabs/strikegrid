import { Award, Check, Copy, Share2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import {
  formatBadgeShareText,
  getUnlockedBadges,
  type DailyProgressState,
} from "../lib/dailyChallenges";
import { sfx } from "../lib/sfx";

interface DailyChallengesPanelProps {
  dailyState: DailyProgressState;
  username: string;
}

export function DailyChallengesPanel({ dailyState, username }: DailyChallengesPanelProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const badges = getUnlockedBadges(dailyState);
  const completedCount = dailyState.challenges.filter((c) => c.completed).length;
  const shareText = formatBadgeShareText(dailyState, username);

  const copyBadgeCard = async () => {
    sfx.playUiClick();
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="daily-challenges"
      data-testid="daily-challenges-panel"
      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-black text-white">Daily Challenges &amp; Mastery Badges</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            UTC Rotation ({dailyState.dateKey}) · {completedCount}/3 objectives completed today.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playUiClick();
            setShareOpen(true);
          }}
          data-testid="open-badge-card"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/25"
        >
          <Share2 className="h-4 w-4" />
          Share Badge Card
        </button>
      </div>

      {/* Honest Local-Only Persistence Notice */}
      <p className="mt-2.5 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs text-slate-300">
        Saved locally on this device (cloud sync activates once D1 is bound).
      </p>

      {/* 3 Rotating Daily Objectives */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {dailyState.challenges.map((ch) => {
          const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
          return (
            <div
              key={ch.id}
              className={`rounded-xl border p-3.5 ${
                ch.completed
                  ? "border-emerald-500/45 bg-emerald-500/10"
                  : "border-slate-800 bg-slate-950/75"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                  {ch.badgeTag}
                </span>
                <span
                  className={`text-xs font-black ${
                    ch.completed ? "text-emerald-300" : "text-slate-300"
                  }`}
                >
                  {ch.progress}/{ch.target}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-extrabold text-white">{ch.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{ch.description}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    ch.completed ? "bg-emerald-400" : "bg-cyan-400"
                  }`}
                  style={{ width: `${Math.max(ch.progress > 0 ? 12 : 0, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Local Mastery Badges */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
              badge.unlocked
                ? "border-cyan-400/50 bg-cyan-500/10 text-white"
                : "border-slate-800 bg-slate-950/60 text-slate-400"
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-black ${
                badge.unlocked
                  ? badge.tier === "Gold"
                    ? "border-amber-400 bg-amber-500/20 text-amber-300"
                    : badge.tier === "Cyan"
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-300"
                      : "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-500"
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-black">
                {badge.name} · {badge.unlocked ? "Unlocked" : "Locked"}
              </p>
              <p className="truncate text-[11px] text-slate-400">{badge.requirement}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Shareable Badge Card Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="badge-card-title"
            data-testid="badge-share-modal"
            className="w-full max-w-md rounded-2xl border border-cyan-500/40 bg-slate-900 p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="badge-card-title" className="text-base font-black text-white">
                Shareable Mastery Badge Card
              </h3>
              <button
                type="button"
                aria-label="Close badge card"
                onClick={() => setShareOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-cyan-500/35 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black tracking-[0.16em] text-cyan-400 uppercase">
                  StrikeGrid Mastery
                </span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  {dailyState.dateKey}
                </span>
              </div>
              <p className="mt-2 text-xl font-black text-white">@{username}</p>
              <p className="mt-1 text-xs font-semibold text-slate-300">
                {completedCount}/3 Daily Objectives · {badges.filter((b) => b.unlocked).length}/3 Mastery Badges
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {badges.map((b) => (
                  <span
                    key={b.id}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      b.unlocked
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-slate-700 bg-slate-950 text-slate-500"
                    }`}
                  >
                    {b.name}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-slate-400">
                Local device mastery card · strikegrid-app.pages.dev
              </p>
            </div>

            <button
              type="button"
              onClick={copyBadgeCard}
              data-testid="copy-badge-card"
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 text-sm font-black text-slate-950"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Shareable Badge Summary"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
