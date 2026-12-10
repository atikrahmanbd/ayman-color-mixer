"use client";

import { useState, type Ref } from "react";
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  CopyIcon,
  MinusIcon,
  PlusIcon,
  SpeakerHighIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import { mixerActions } from "@/lib/mixer-store";
import { dropWord, type BowlEntry, type BowlMix } from "@/lib/use-bowl-mix";
import { VESSELS, type Vessel } from "@/lib/vessels";
import type { MixModeId } from "@/lib/mix-modes";
import { FitText } from "./fit-text";
import { LabVessel, VesselThumb } from "./lab-vessel";
import { VennCircles } from "./venn-circles";
import { MixModePicker } from "./mix-mode-picker";

interface BowlPanelProps {
  mix: BowlMix;
  vessel: Vessel;
  mode: MixModeId;
  dropTick: number;
  canUndo: boolean;
  isExample: boolean;
  onSay: () => void;
  vesselRef: Ref<HTMLDivElement>;
}

const PILL_BUTTON =
  "inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-line bg-bg px-4 font-display text-base font-medium transition active:scale-95 disabled:opacity-40 disabled:active:scale-100";
const COPIED_MS = 1200;

function CopyChip({ value }: { value: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch {
      // Clipboard Blocked (Old Browser or No Permission); Nothing Else To Do
    }
  };
  const Icon = isCopied ? CheckIcon : CopyIcon;
  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${value}`}
      className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-line bg-bg px-3 text-sm font-bold text-sub transition active:scale-95"
    >
      <Icon size={15} weight="bold" className={isCopied ? "text-emerald-600 dark:text-emerald-400" : ""} />
      {isCopied ? "Copied!" : value}
    </button>
  );
}

function MixResult({ mix }: { mix: BowlMix }) {
  return (
    <div className="text-center" aria-live="polite">
      <div className="text-[15px] font-extrabold text-sub">{mix.label}</div>
      <FitText text={mix.name} maxSize={46} className="my-1 font-display font-semibold leading-[1.08]" />
      {mix.description && <div className="text-lg font-bold">{mix.description}</div>}
      {mix.alsoLike && <div className="mt-1 text-[15px] text-sub">{mix.alsoLike}</div>}
      {mix.total > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <CopyChip value={mix.hex.toUpperCase()} />
          <CopyChip value={mix.rgbText} />
        </div>
      )}
    </div>
  );
}

function BowlActions({ canUndo, noun, onSay }: { canUndo: boolean; noun: string; onSay: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <button type="button" onClick={onSay} className={`${PILL_BUTTON} border-sun bg-sun text-[#1a1726]`}>
        <SpeakerHighIcon size={20} weight="fill" />
        Say It
      </button>
      <button type="button" onClick={mixerActions.undo} disabled={!canUndo} className={PILL_BUTTON}>
        <ArrowCounterClockwiseIcon size={19} weight="bold" />
        Undo
      </button>
      <button type="button" onClick={mixerActions.clear} className={PILL_BUTTON}>
        <TrashIcon size={19} weight="bold" />
        Empty {noun}
      </button>
    </div>
  );
}

function VesselPicker({ selected }: { selected: Vessel["id"] }) {
  return (
    <div role="radiogroup" aria-label="Pick A Container" className="mx-auto mt-3 grid max-w-[400px] grid-cols-5 gap-1.5">
      {VESSELS.map((vessel) => (
        <button
          key={vessel.id}
          type="button"
          role="radio"
          aria-checked={vessel.id === selected}
          onClick={() => mixerActions.pickVessel(vessel.id)}
          className="flex flex-col items-center gap-0.5 rounded-2xl border-2 border-line bg-bg px-1 pb-1.5 pt-2 font-display text-[13px] font-medium leading-tight transition active:scale-95 aria-checked:border-ink aria-checked:bg-ink aria-checked:text-bg"
        >
          <VesselThumb vessel={vessel} />
          {vessel.label}
        </button>
      ))}
    </div>
  );
}

function BowlRow({ entry, index }: { entry: BowlEntry; index: number }) {
  const roundButton = "grid h-11 w-11 flex-none place-items-center rounded-full transition active:scale-90";
  return (
    <li className="flex w-full items-center gap-2 rounded-full border-2 border-line bg-bg p-1.5">
      <span className="h-11 w-11 flex-none rounded-full border-2 border-black/10" style={{ background: entry.hex }} />
      <span className="flex-1 truncate px-1 text-[17px] font-extrabold">{entry.name}</span>
      <button type="button" onClick={() => mixerActions.less(index)} aria-label={`Less ${entry.name}`} className={`${roundButton} bg-soft`}>
        <MinusIcon size={18} weight="bold" />
      </button>
      <span className="min-w-[1.6em] text-center font-display text-lg font-semibold tabular-nums">{entry.count}</span>
      <button type="button" onClick={() => mixerActions.more(index)} aria-label={`More ${entry.name}`} className={`${roundButton} bg-soft`}>
        <PlusIcon size={18} weight="bold" />
      </button>
      <button type="button" onClick={() => mixerActions.remove(index)} aria-label={`Take Out ${entry.name}`} className={`${roundButton} bg-berry text-white`}>
        <XIcon size={18} weight="bold" />
      </button>
    </li>
  );
}

function BowlContents({ mix, noun }: { mix: BowlMix; noun: string }) {
  const heading = mix.total ? `In The ${noun}: ${dropWord(mix.total)}` : `In The ${noun}`;
  return (
    <div>
      <h2 className="-mx-3 mb-2 mt-5 border-t-2 border-line px-3 pt-4 font-display text-[22px] font-semibold sm:-mx-[18px] sm:px-[18px]">{heading}</h2>
      {mix.total > 0 && (
        <div className="mb-2.5 flex h-[22px] overflow-hidden rounded-full border-2 border-line">
          {mix.entries.map((entry) => (
            <i key={entry.name} className="block h-full transition-[width] duration-400" style={{ width: `${(entry.count / mix.total) * 100}%`, background: entry.hex }} />
          ))}
        </div>
      )}
      {mix.total > 0 ? (
        <ul className="flex flex-col gap-2">
          {mix.entries.map((entry, index) => (
            <BowlRow key={entry.name} entry={entry} index={index} />
          ))}
        </ul>
      ) : (
        <div className="py-2.5 font-bold text-sub">Nothing Yet. Pick Some Colors!</div>
      )}
    </div>
  );
}

export function BowlPanel({ mix, vessel, mode, dropTick, canUndo, isExample, onSay, vesselRef }: BowlPanelProps) {
  return (
    <div className="rounded-[28px] border-2 border-line bg-soft p-3 sm:p-[18px] lg:rounded-[32px]">
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-4 lg:block">
        <div>
          {vessel.isCircles ? (
            <VennCircles ref={vesselRef} entries={mix.entries} mode={mode} />
          ) : (
            <LabVessel ref={vesselRef} vessel={vessel} color={mix.hex} drops={mix.total} dropTick={dropTick} />
          )}
          <VesselPicker selected={vessel.id} />
          <MixModePicker selected={mode} />
        </div>
        <div className="-mx-3 mt-4 border-t-2 border-line px-3 pt-4 sm:-mx-[18px] sm:px-[18px] md:mx-0 md:mt-0 md:border-l-2 md:border-t-0 md:pl-4 md:pr-0 md:pt-0 lg:-mx-[18px] lg:mt-4 lg:border-l-0 lg:border-t-2 lg:px-[18px] lg:pt-4">
          <MixResult mix={mix} />
          <BowlActions canUndo={canUndo} noun={vessel.noun} onSay={onSay} />
        </div>
      </div>
      <BowlContents mix={mix} noun={vessel.noun} />
      {isExample && <div className="mt-2.5 text-center text-[13px] text-sub">Example Mix To Start. Tap Empty {vessel.noun} To Make Your Own.</div>}
    </div>
  );
}
