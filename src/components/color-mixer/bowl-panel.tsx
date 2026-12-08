"use client";

import type { Ref } from "react";
import { mixerActions } from "@/lib/mixer-store";
import { dropWord, type BowlEntry, type BowlMix } from "@/lib/use-bowl-mix";
import { MixingBowl } from "./mixing-bowl";

interface BowlPanelProps {
  mix: BowlMix;
  dropTick: number;
  canUndo: boolean;
  isExample: boolean;
  onSay: () => void;
  bowlRef: Ref<HTMLDivElement>;
}

const PILL_BUTTON =
  "inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-line bg-bg px-5 font-display text-[17px] font-semibold transition active:scale-95 disabled:opacity-40 disabled:active:scale-100";

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MixResult({ mix }: { mix: BowlMix }) {
  return (
    <div className="text-center" aria-live="polite">
      <div className="text-[15px] font-extrabold text-sub">{mix.label}</div>
      <div className="my-0.5 font-display text-[clamp(32px,5vw,48px)] font-bold leading-[1.05] tracking-tight text-balance">{mix.name}</div>
      <div className="text-lg font-bold">{mix.description}</div>
      {mix.alsoLike && <div className="mt-1 text-[15px] text-sub">{mix.alsoLike}</div>}
      {mix.total > 0 && (
        <div className="mt-2.5 flex flex-wrap justify-center gap-2">
          <span className="whitespace-nowrap rounded-full border border-line bg-bg px-2.5 py-0.5 text-[13px] text-sub">{mix.hex.toUpperCase()}</span>
          <span className="whitespace-nowrap rounded-full border border-line bg-bg px-2.5 py-0.5 text-[13px] text-sub">{mix.rgbText}</span>
        </div>
      )}
    </div>
  );
}

function BowlActions({ canUndo, onSay }: { canUndo: boolean; onSay: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <button type="button" onClick={onSay} className={`${PILL_BUTTON} border-sun bg-sun text-[#1a1726]`}>
        <SpeakerIcon />
        Say It
      </button>
      <button type="button" onClick={mixerActions.undo} disabled={!canUndo} className={PILL_BUTTON}>
        Undo
      </button>
      <button type="button" onClick={mixerActions.clear} className={PILL_BUTTON}>
        Empty Bowl
      </button>
    </div>
  );
}

function BowlChip({ entry, index }: { entry: BowlEntry; index: number }) {
  const roundButton = "grid h-10 w-10 flex-none place-items-center rounded-full font-display text-[22px] font-bold leading-none transition active:scale-90";
  return (
    <div className="flex items-center gap-1 rounded-full border-2 border-line bg-bg p-1 text-base font-extrabold">
      <span className="h-10 w-10 flex-none rounded-full border-2 border-black/10" style={{ background: entry.hex }} />
      <span className="max-w-[12em] truncate px-1">{entry.name}</span>
      <button type="button" onClick={() => mixerActions.less(index)} aria-label={`Less ${entry.name}`} className={`${roundButton} bg-soft`}>
        −
      </button>
      <span className="min-w-[1.6em] text-center font-display text-base font-bold">{entry.count}</span>
      <button type="button" onClick={() => mixerActions.more(index)} aria-label={`More ${entry.name}`} className={`${roundButton} bg-soft`}>
        +
      </button>
      <button type="button" onClick={() => mixerActions.remove(index)} aria-label={`Take Out ${entry.name}`} className={`${roundButton} bg-berry text-white`}>
        ×
      </button>
    </div>
  );
}

function BowlContents({ mix }: { mix: BowlMix }) {
  const heading = mix.total ? `In The Bowl: ${dropWord(mix.total)}` : "In The Bowl";
  return (
    <div>
      <h2 className="mb-2 mt-5 font-display text-[22px] font-semibold">{heading}</h2>
      {mix.total > 0 && (
        <div className="mb-2.5 flex h-[22px] overflow-hidden rounded-full border-2 border-line">
          {mix.entries.map((entry) => (
            <i key={entry.name} className="block h-full transition-[width] duration-400" style={{ width: `${(entry.count / mix.total) * 100}%`, background: entry.hex }} />
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {mix.total > 0 ? (
          mix.entries.map((entry, index) => <BowlChip key={entry.name} entry={entry} index={index} />)
        ) : (
          <div className="py-2.5 font-bold text-sub">Nothing Yet. Pick Some Colors!</div>
        )}
      </div>
    </div>
  );
}

export function BowlPanel({ mix, dropTick, canUndo, isExample, onSay, bowlRef }: BowlPanelProps) {
  return (
    <div className="rounded-[28px] border-2 border-line bg-soft p-3 sm:p-[18px] lg:rounded-[32px]">
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-4 lg:block">
        <MixingBowl ref={bowlRef} color={mix.hex} entries={mix.entries} dropTick={dropTick} />
        <div className="mt-1">
          <MixResult mix={mix} />
          <BowlActions canUndo={canUndo} onSay={onSay} />
        </div>
      </div>
      <BowlContents mix={mix} />
      {isExample && <div className="mt-2.5 text-center text-[13px] text-sub">Example Mix To Start. Tap Empty Bowl To Make Your Own.</div>}
    </div>
  );
}
