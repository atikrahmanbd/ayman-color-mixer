import { useMemo } from "react";
import { hexToRgb255 } from "./color-math";
import { describeColor, isArtBoxPaint, nameColor, PAINT_BY_NAME } from "./colors";
import { mixColors, type MixModeId } from "./mix-modes";
import type { BowlItem } from "./mixer-store";

export interface BowlEntry extends BowlItem {
  hex: string;
}

export interface BowlMix {
  entries: BowlEntry[];
  total: number;
  hex: string;
  label: string;
  name: string;
  description: string;
  alsoLike: string;
  rgbText: string;
  speech: string[];
  counts: Record<string, number>;
}

const EMPTY_HEX = "#f7f5fb";
const NAMES_WITHOUT_PAINTS = new Set<MixModeId>(["screen", "printer"]);

export const dropWord = (total: number) => `${total} ${total === 1 ? "Drop" : "Drops"}`;

export function useBowlMix(items: BowlItem[], noun: string, mode: MixModeId): BowlMix {
  return useMemo(() => {
    const entries = items.map((item) => ({ ...item, hex: PAINT_BY_NAME[item.name].hex }));
    const total = entries.reduce((a, entry) => a + entry.count, 0);
    const counts = Object.fromEntries(entries.map((entry) => [entry.name, entry.count]));

    if (!total) {
      return {
        entries, total, counts,
        hex: EMPTY_HEX,
        label: `The ${noun} Is Empty`,
        name: "Add A Color!",
        description: "Tap Any Paint Pot To Drop It In.",
        alsoLike: "",
        rgbText: "",
        speech: ["It Is Empty. Add A Color!"],
      };
    }

    const hex = mixColors(entries.map((entry) => ({ hex: entry.hex, count: entry.count })), mode);
    const named = nameColor(hex, NAMES_WITHOUT_PAINTS.has(mode) ? isArtBoxPaint : undefined);
    // One Color On Its Own Keeps Its Own Name; Only Real Mixes Get A Name From The Survey List
    const isSingleColor = entries.length === 1;
    const name = isSingleColor ? entries[0].name : named.name;
    const { listed, alsoLike } = named;
    const [r, g, b] = hexToRgb255(hex);

    return {
      entries, total, counts, hex,
      label: total === 1 ? "Your Color Is" : "Your Mix Looks Like",
      name,
      // A Plain Name Already Is The Description, So Do Not Repeat It Underneath
      description: listed || isSingleColor ? describeColor(hex) : "",
      alsoLike: !isSingleColor && alsoLike.length ? `Also A Bit Like ${alsoLike.join(" and ")}` : "",
      rgbText: `RGB ${r}, ${g}, ${b}`,
      speech: [total === 1 ? "Your Color Is" : "Your Mix Looks Like", name],
    };
  }, [items, noun, mode]);
}
