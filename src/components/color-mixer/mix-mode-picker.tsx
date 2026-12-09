"use client";

import { DropIcon, MonitorIcon, PaletteIcon, PrinterIcon } from "@phosphor-icons/react";
import { MIX_MODE_BY_ID, MIX_MODES, type MixModeId } from "@/lib/mix-modes";
import { mixerActions } from "@/lib/mixer-store";

const ICONS = { traditional: PaletteIcon, printer: PrinterIcon, screen: MonitorIcon, paint: DropIcon } satisfies Record<
  MixModeId,
  typeof PaletteIcon
>;

export function MixModePicker({ selected }: { selected: MixModeId }) {
  const active = MIX_MODE_BY_ID[selected];
  return (
    <div className="mx-auto mt-4 max-w-[400px]">
      <div className="mb-1.5 text-center text-[13px] font-extrabold tracking-[0.08em] text-sub uppercase">Mix Like</div>
      <div role="radiogroup" aria-label="How Colors Mix" className="grid grid-cols-4 gap-1 rounded-[20px] border-2 border-line bg-bg p-1">
        {MIX_MODES.map((mode) => {
          const Icon = ICONS[mode.id];
          return (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={mode.id === selected}
              aria-label={mode.fullName}
              onClick={() => mixerActions.pickMode(mode.id)}
              className="flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 font-display text-[13px] font-medium leading-tight text-sub transition active:scale-95 aria-checked:bg-ink aria-checked:text-bg"
            >
              <Icon size={22} weight="fill" />
              {mode.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[14px] leading-snug text-sub">
        <span className="font-extrabold text-ink">{active.fullName}.</span> {active.explainer}
      </p>
    </div>
  );
}
