import { isArtBoxPaint, nameColor } from "./colors";
import { mixColors, type MixModeId } from "./mix-modes";

export interface VennEntry {
  name: string;
  hex: string;
  count: number;
}

export interface VennCircle {
  cx: number;
  cy: number;
  r: number;
  hex: string;
  name: string;
}

export interface VennOverlap {
  members: number[];
  hex: string;
  name: string;
  label: string;
}

export interface VennLayout {
  circles: VennCircle[];
  overlaps: VennOverlap[];
  hiddenCount: number;
}

export const VENN_MAX_CIRCLES = 3;

// Centers On The 300 x 320 Canvas Every Vessel Shares; Circles Overlap Enough For A Clear Middle
const LAYOUTS: { cx: number; cy: number; r: number }[][] = [
  [],
  [{ cx: 150, cy: 168, r: 104 }],
  [
    { cx: 106, cy: 168, r: 86 },
    { cx: 194, cy: 168, r: 86 },
  ],
  [
    { cx: 150, cy: 112, r: 78 },
    { cx: 106, cy: 196, r: 78 },
    { cx: 194, cy: 196, r: 78 },
  ],
];

const NAMES_WITHOUT_PAINTS = new Set<MixModeId>(["screen", "printer"]);

// Each Circle Is One Color; Each Overlap Is Those Colors Mixed With The Same Drops and Mix Mode As The Flask.
// More Than Three Circles Cannot All Overlap Cleanly, So Only The Three Biggest Colors Are Drawn
export function vennLayout(entries: VennEntry[], mode: MixModeId): VennLayout {
  const shown = [...entries].sort((a, b) => b.count - a.count).slice(0, VENN_MAX_CIRCLES);
  const skip = NAMES_WITHOUT_PAINTS.has(mode) ? isArtBoxPaint : undefined;
  const nameOf = (hex: string) => nameColor(hex, skip).name;
  const circles = shown.map((entry, i) => ({ ...LAYOUTS[shown.length][i], hex: entry.hex, name: entry.name }));
  const groups = shown.length === 3 ? [[0, 1], [0, 2], [1, 2], [0, 1, 2]] : shown.length === 2 ? [[0, 1]] : [];
  const overlaps = groups.map((members) => {
    const hex = mixColors(members.map((i) => ({ hex: shown[i].hex, count: shown[i].count })), mode);
    return { members, hex, name: nameOf(hex), label: members.map((i) => shown[i].name).join(" + ") };
  });
  return { circles, overlaps, hiddenCount: Math.max(0, entries.length - VENN_MAX_CIRCLES) };
}
