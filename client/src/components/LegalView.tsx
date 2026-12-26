import { ArrowLeft } from "lucide-react";
import { StrikeGridLogo } from "./Logo";

export type LegalPage = "terms" | "privacy" | "refund";

const TITLES: Record<LegalPage, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  refund: "Refund & Fair-Play Policy",
};

interface LegalViewProps {
  page: LegalPage;
  onNavigate: (path: string) => void;
}

function Section({ title, children }: { title: string; children: string }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-extrabold text-white">{title}</h2>
      <p className="text-sm leading-relaxed text-slate-300">{children}</p>
    </section>
  );
}

export function LegalView({ page, onNavigate }: LegalViewProps) {
  return (
    <div className="sg-grid-bg min-h-screen w-full overflow-x-hidden text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-xl focus:bg-cyan-400 focus:px-4 focus:text-sm focus:font-black focus:text-slate-950"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-bold text-cyan-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to StrikeGrid
          </button>
          <div className="flex items-center gap-2">
            <StrikeGridLogo size={32} />
            <span className="text-sm font-black text-white">StrikeGrid</span>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-cyan-400 uppercase">DevWright Labs</p>
          <h1 className="mt-2 text-3xl font-black text-white">{TITLES[page]}</h1>
          <p className="mt-2 text-sm text-slate-400">Last updated December 25, 2026</p>
        </div>

        {page === "terms" && (
          <>
            <Section title="1. The game">
              StrikeGrid is a stylized 3D 4v4 arena shooter operated by DevWright Labs for play inside Pi Browser. By using StrikeGrid you agree to these terms. The product name is StrikeGrid.
            </Section>
            <Section title="2. Sign-in">
              StrikeGrid offers a single Sign in with Pi flow. We do not offer email, password, or third-party mailbox accounts. Server-side verification trusts only the identity returned by Pi Network.
            </Section>
            <Section title="3. 100% non-custodial">
              StrikeGrid is 100% non-custodial. StrikeGrid never asks for, collects, or stores 24-word passphrases or seed phrases. Optional cosmetic and pass checkouts, when enabled, use the Pi Browser SDK together with PegPay quoting. Gameplay itself does not require a purchase.
            </Section>
            <Section title="4. Fair play">
              4v4 arena matches are meant to be fair. Do not exploit bugs, automate inputs to gain an unfair advantage, harass other players, or impersonate another operator. Empty squad slots may be filled by labeled AI practice bots so a solo player can start a full match.
            </Section>
            <Section title="5. Optional digital items">
              Cosmetic weapon skins, the Season 1 Battle Pass, and Private Squad Room Passes are optional digital items. Prices are shown in Pi only. Availability of checkout does not affect free 4v4 play.
            </Section>
            <Section title="6. Contact">
              Questions about these terms: devwrightlabs@gmail.com.
            </Section>
          </>
        )}

        {page === "privacy" && (
          <>
            <Section title="1. What we use">
              StrikeGrid may process a Pi Network user id and username after server-side verification, match results you submit (kills, deaths, wins, accuracy, streaks), and local HUD preferences stored in your browser.
            </Section>
            <Section title="2. What we never ask for">
              StrikeGrid is 100% non-custodial. We never ask for or store 24-word passphrases or seed phrases. We do not collect email passwords because StrikeGrid has no email or password sign-in.
            </Section>
            <Section title="3. Local settings">
              Touch-control size, handedness, HUD opacity, Auto-Fire default, and 60 FPS Performance Mode are saved in localStorage on your device under strikegrid_hud_settings_v1.
            </Section>
            <Section title="4. Payments">
              Optional cosmetic and pass checkouts use the Pi Browser SDK and PegPay quoting. StrikeGrid does not take custody of your wallet.
            </Section>
            <Section title="5. Contact">
              Privacy questions: devwrightlabs@gmail.com.
            </Section>
          </>
        )}

        {page === "refund" && (
          <>
            <Section title="1. Free gameplay">
              Deploying into the 4v4 arena, Daily 3-Minute Blitz, squad rooms, and ranked standings are free to play. A checkout that is unavailable does not block gameplay.
            </Section>
            <Section title="2. Optional digital cosmetics and passes">
              If you purchase an optional digital cosmetic or pass and it is not delivered, contact devwrightlabs@gmail.com within 7 days of the purchase with your Pi username and the item name. Eligible undelivered digital items are refunded in Pi through the original non-custodial payment path.
            </Section>
            <Section title="3. Delivered cosmetics">
              Once a cosmetic or pass has been delivered to your account, it is generally not refundable unless required by applicable law or the item cannot be used because of a StrikeGrid fault.
            </Section>
            <Section title="4. Fair-play and match results">
              Match outcomes, seasonal rank points, and Daily Blitz bonuses are gameplay records, not purchases, and are not refundable. Accounts that break fair-play rules may lose access to ranked standings.
            </Section>
            <Section title="5. Non-custodial notice">
              StrikeGrid is 100% non-custodial and never asks for or stores 24-word passphrases or seed phrases.
            </Section>
            <Section title="6. Contact">
              Refund requests: devwrightlabs@gmail.com.
            </Section>
          </>
        )}

        <nav className="flex flex-wrap gap-2 border-t border-slate-800 pt-4" aria-label="Primary">
          {(["terms", "privacy", "refund"] as LegalPage[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onNavigate(`/${item}`)}
              className={`inline-flex min-h-[44px] items-center rounded-xl border px-4 text-sm font-bold ${
                page === item
                  ? "border-cyan-400 bg-cyan-500/15 text-cyan-100"
                  : "border-slate-700 bg-slate-900 text-slate-300"
              }`}
            >
              {item === "terms" ? "Terms" : item === "privacy" ? "Privacy" : "Refund"}
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
}
