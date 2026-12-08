"use client";

import { useEffect, useRef } from "react";
import { mixerActions } from "@/lib/mixer-store";
import { dropWord, type BowlMix } from "@/lib/use-bowl-mix";

interface MixDockProps {
  mix: BowlMix;
  isVisible: boolean;
  dropTick: number;
  canUndo: boolean;
  onShowBowl: () => void;
}

// Phone and Tablet Only: Keeps The Mix In Reach of A Thumb While The Paint Pots Scroll By
export function MixDock({ mix, isVisible, dropTick, canUndo, onShowBowl }: MixDockProps) {
  const swatchRef = useRef<HTMLSpanElement>(null);
  const position = isVisible ? "translate-y-0" : "translate-y-[calc(100%+24px)]";
  const subline = mix.total ? dropWord(mix.total) : "Empty Bowl";

  useEffect(() => {
    const swatch = swatchRef.current;
    if (!swatch || !dropTick) return;
    swatch.classList.remove("dock-pop");
    void swatch.offsetWidth;
    swatch.classList.add("dock-pop");
  }, [dropTick]);

  return (
    <div
      aria-hidden={!isVisible}
      inert={!isVisible}
      className={`fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-300 lg:hidden ${position}`}
    >
      <div className="mx-auto flex max-w-[640px] items-center gap-3 rounded-full border-2 border-line bg-bg/95 p-2 pr-2.5 shadow-[0_10px_30px_rgba(26,23,38,.18)] backdrop-blur-md">
        <button type="button" onClick={onShowBowl} aria-label="Show The Bowl" className="flex flex-1 items-center gap-3 text-left">
          <span ref={swatchRef} className="h-14 w-14 flex-none rounded-full border-2 border-line transition-colors duration-500" style={{ background: mix.hex }} />
          <span className="flex flex-col leading-tight">
            <b className="truncate font-display text-xl font-bold">{mix.name}</b>
            <span className="text-sm font-bold text-sub">{subline}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={mixerActions.undo}
          disabled={!canUndo}
          className="min-h-12 flex-none rounded-full border-2 border-line bg-soft px-4 font-display text-base font-semibold transition active:scale-95 disabled:opacity-40"
        >
          Undo
        </button>
      </div>
    </div>
  );
}
