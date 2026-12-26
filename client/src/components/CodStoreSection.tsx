import {
  Crosshair,
  Eye,
  Flame,
  Layers,
  Rotate3d,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { WeaponId } from "../game/Weapons";
import type { ShopCatalogResponse } from "../lib/api";
import {
  buildStoreShowcaseItems,
  filterStoreItems,
  RARITY_META,
  STORE_TABS,
  type StoreCategory,
  type StoreShowcaseItem,
} from "../lib/storeCatalog";
import { ArmoryRangePanel } from "./ArmoryRangePanel";
import { WeaponTurntable3D } from "./WeaponTurntable3D";

interface CodStoreSectionProps {
  catalog: ShopCatalogResponse | null;
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  checkoutItemId: string | null;
  checkoutNotice: string | null;
  onCheckout: (checkoutId: string, displayName: string) => void;
  onChallengeEvent: (event: "range_burst" | "elimination" | "streak" | "loadout_compare") => void;
}

export function CodStoreSection({
  catalog,
  selectedWeapon,
  onSelectWeapon,
  checkoutItemId,
  checkoutNotice,
  onCheckout,
  onChallengeEvent,
}: CodStoreSectionProps) {
  const [activeTab, setActiveTab] = useState<StoreCategory>("featured");
  const [showRange, setShowRange] = useState(false);
  const [inspectItem, setInspectItem] = useState<StoreShowcaseItem | null>(null);

  const allItems = useMemo(() => buildStoreShowcaseItems(catalog), [catalog]);
  const heroBundle = useMemo(() => allItems.find((i) => i.hero) ?? allItems[0], [allItems]);
  const visibleItems = useMemo(
    () => filterStoreItems(allItems, activeTab).filter((i) => !(activeTab === "featured" && i.hero)),
    [allItems, activeTab]
  );

  return (
    <section id="armory" className="scroll-mt-20 space-y-4">
      {/* Tactical Store Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-400">
            Tactical Supply · Cosmetic Only
          </p>
          <h2 className="tac-display text-2xl font-black uppercase tracking-wider text-white">
            Armory Store
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRange((v) => !v)}
            className={`chamfer-sm inline-flex min-h-[38px] items-center gap-1.5 border px-3 text-[11px] font-bold uppercase tracking-wider transition ${
              showRange
                ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {showRange ? "Back to Store" : "Compare & Range"}
          </button>
          <span className="border border-slate-800 bg-slate-950/90 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Powered by PegPay
          </span>
        </div>
      </div>

      {checkoutNotice && (
        <div
          role="status"
          className="chamfer-sm border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-200"
        >
          {checkoutNotice}
        </div>
      )}

      {showRange ? (
        <ArmoryRangePanel
          selectedWeapon={selectedWeapon}
          onSelectWeapon={onSelectWeapon}
          onChallengeEvent={onChallengeEvent}
        />
      ) : (
        <>
          {/* Featured Hero Bundle Banner */}
          {heroBundle && (
            <div className="tac-panel chamfer-lg rarity-mythic relative overflow-hidden border p-4">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-rose-500/12 via-transparent to-amber-500/10" />
              <div className="relative grid items-center gap-3 sm:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chamfer-sm border border-rose-400/55 bg-rose-500/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-rose-200">
                      MYTHIC FEATURED
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Season 1 Drop
                    </span>
                  </div>
                  <h3 className="tac-display text-2xl font-black uppercase leading-none text-white sm:text-3xl">
                    {heroBundle.name}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {heroBundle.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setInspectItem(heroBundle)}
                      data-testid="hero-inspect-3d"
                      className="chamfer-sm inline-flex min-h-[42px] items-center gap-1.5 border border-rose-400/60 bg-rose-500/20 px-3.5 text-xs font-black uppercase tracking-wider text-rose-100 hover:bg-rose-500/30"
                    >
                      <Rotate3d className="h-4 w-4" />
                      Inspect 3D
                    </button>
                    <button
                      type="button"
                      disabled={checkoutItemId === heroBundle.checkoutId}
                      onClick={() => onCheckout(heroBundle.checkoutId, heroBundle.name)}
                      className="chamfer-sm inline-flex min-h-[42px] items-center gap-1.5 bg-amber-400 px-4 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                    >
                      <Flame className="h-4 w-4" />
                      {checkoutItemId === heroBundle.checkoutId
                        ? "Checking rail..."
                        : `${heroBundle.pricePi} Pi`}
                    </button>
                  </div>
                </div>
                <div className="relative h-40 w-full sm:h-44">
                  <WeaponTurntable3D
                    modelKind={heroBundle.modelKind}
                    weaponId={heroBundle.weaponId}
                    appearance={heroBundle.appearance}
                    accentHex={heroBundle.accent}
                    interactive={false}
                    autoRotateSpeed={0.65}
                    className="h-full w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Store categories"
            className="flex gap-1.5 overflow-x-auto pb-1"
          >
            {STORE_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`chamfer-sm shrink-0 min-h-[38px] border px-3 text-[11px] font-black uppercase tracking-wider transition ${
                    active
                      ? "border-amber-400/70 bg-amber-400/15 text-amber-200"
                      : "border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Responsive Showcase Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {visibleItems.map((item) => {
              const r = RARITY_META[item.rarity];
              return (
                <article
                  key={item.id}
                  className={`tac-panel chamfer-md flex flex-col justify-between border p-3 transition hover:brightness-110 ${r.borderClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest ${r.badgeClass}`}
                      >
                        {r.label}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {item.modelKind}
                      </span>
                    </div>

                    {/* Visual Silhouette Header */}
                    <button
                      type="button"
                      onClick={() => setInspectItem(item)}
                      className="group relative my-2.5 flex h-20 w-full flex-col items-center justify-center overflow-hidden border border-slate-800/80 bg-gradient-to-b from-slate-900/90 to-slate-950/95"
                      aria-label={`Inspect ${item.name} in 3D`}
                    >
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
                        style={{ backgroundColor: item.accent }}
                      />
                      {item.modelKind === "weapon" ? (
                        <Crosshair
                          className="h-7 w-7 transition-transform group-hover:scale-110"
                          style={{ color: item.accent }}
                        />
                      ) : item.modelKind === "operator" ? (
                        <Shield
                          className="h-7 w-7 transition-transform group-hover:scale-110"
                          style={{ color: item.accent }}
                        />
                      ) : (
                        <Layers
                          className="h-7 w-7 transition-transform group-hover:scale-110"
                          style={{ color: item.accent }}
                        />
                      )}
                      <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-slate-300">
                        <Rotate3d className="h-3 w-3" />
                        3D Inspect
                      </span>
                    </button>

                    <h3 className="tac-display line-clamp-1 text-sm font-black uppercase text-white">
                      {item.name}
                    </h3>
                    <p className="line-clamp-1 text-[11px] text-slate-400">{item.subtitle}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2">
                    <span className="font-mono text-xs font-black text-amber-300">
                      {item.pricePi} Pi
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectItem(item)}
                      className="chamfer-sm inline-flex min-h-[32px] items-center gap-1 border border-slate-700 bg-slate-800/90 px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200"
                    >
                      <Eye className="h-3 w-3" />
                      Inspect
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Interactive 3D Drag-to-Rotate Inspect Modal */}
      {inspectItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`3D Inspect ${inspectItem.name}`}
          data-testid="inspect-3d-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-md"
        >
          <div
            className={`tac-panel chamfer-lg relative w-full max-w-md border p-4 ${RARITY_META[inspectItem.rarity].borderClass}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`border px-2 py-0.5 text-[10px] font-black uppercase tracking-widest ${RARITY_META[inspectItem.rarity].badgeClass}`}
                  >
                    {RARITY_META[inspectItem.rarity].label}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {inspectItem.subtitle}
                  </span>
                </div>
                <h3 className="tac-display mt-1 text-2xl font-black uppercase text-white">
                  {inspectItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                aria-label="Close 3D inspect modal"
                className="inline-flex h-10 w-10 items-center justify-center border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3D Interactive Drag-to-Rotate Turntable */}
            <div className="relative mt-3 overflow-hidden border border-slate-800 bg-gradient-to-b from-slate-900/95 via-slate-950 to-slate-950">
              <WeaponTurntable3D
                modelKind={inspectItem.modelKind}
                weaponId={inspectItem.weaponId}
                appearance={inspectItem.appearance}
                accentHex={inspectItem.accent}
                interactive={true}
                autoRotateSpeed={0.35}
                className="h-56 w-full"
              />
              <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 border border-slate-700/80 bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                <Rotate3d className="h-3.5 w-3.5 text-cyan-400" />
                Drag to Rotate 360°
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-300">{inspectItem.description}</p>

            {/* Weapon Stat Bars */}
            {inspectItem.stats && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3">
                {(
                  [
                    ["Damage", inspectItem.stats.damage],
                    ["Fire Rate", inspectItem.stats.fireRate],
                    ["Range", inspectItem.stats.range],
                    ["Mobility", inspectItem.stats.mobility],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <span>{label}</span>
                      <span className="font-mono text-slate-200">{val}</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-900">
                      <div
                        className="h-full"
                        style={{ width: `${val}%`, backgroundColor: inspectItem.accent }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Bundle / Pass Includes */}
            {inspectItem.includes && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-2.5">
                {inspectItem.includes.map((inc) => (
                  <span
                    key={inc}
                    className="inline-flex items-center gap-1 border border-slate-800 bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-slate-300"
                  >
                    <Sparkles className="h-3 w-3 text-amber-400" />
                    {inc}
                  </span>
                ))}
              </div>
            )}

            {checkoutNotice && (
              <div className="mt-3 border border-amber-400/45 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
                {checkoutNotice}
              </div>
            )}

            {/* 1-Tap Pi Checkout via PegPay */}
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <div>
                <p className="font-mono text-lg font-black text-amber-300">
                  {inspectItem.pricePi} Pi
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Powered by PegPay · Non-Custodial
                </p>
              </div>
              <button
                type="button"
                disabled={checkoutItemId === inspectItem.checkoutId}
                onClick={() => onCheckout(inspectItem.checkoutId, inspectItem.name)}
                className="chamfer-sm inline-flex min-h-[44px] items-center gap-1.5 bg-amber-400 px-5 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                <Flame className="h-4 w-4" />
                {checkoutItemId === inspectItem.checkoutId ? "Checking..." : "Unlock with Pi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
