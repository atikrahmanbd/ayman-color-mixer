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

export interface VennCenter {
  cx: number;
  cy: number;
  r: number;
  hex: string;
  name: string;
}

export interface VennLayout {
  circles: VennCircle[];
  overlaps: VennOverlap[];
  center: VennCenter | null;
}

const VENN_MAX_CIRCLES = 3;
const RING_CENTER = { cx: 150, cy: 166 };
const RING_EXTENT = 140;
const PETAL_OVERLAP = 1.35;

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

// Up To Three Colors: A Classic Venn Where Every Overlap Shows. Four or More: A Flower, With Each Color
// A Petal Around The Middle, Each Petal Overlapping Its Neighbors, and A Center Circle Holding The Mix
// of Every Color. Petals Shrink As Colors Are Added, So Any Number Still Fits
export function vennLayout(entries: VennEntry[], mode: MixModeId): VennLayout {
  const skip = NAMES_WITHOUT_PAINTS.has(mode) ? isArtBoxPaint : undefined;
  const mixOf = (members: VennEntry[]) => mixColors(members.map((entry) => ({ hex: entry.hex, count: entry.count })), mode);
  const overlapOf = (members: number[]) => {
    const hex = mixOf(members.map((i) => entries[i]));
    return { members, hex, name: nameColor(hex, skip).name, label: members.map((i) => entries[i].name).join(" + ") };
  };

  if (entries.length <= VENN_MAX_CIRCLES) {
    const circles = entries.map((entry, i) => ({ ...LAYOUTS[entries.length][i], hex: entry.hex, name: entry.name }));
    const groups = entries.length === 3 ? [[0, 1], [0, 2], [1, 2], [0, 1, 2]] : entries.length === 2 ? [[0, 1]] : [];
    return { circles, overlaps: groups.map(overlapOf), center: null };
  }

  const count = entries.length;
  const spread = Math.sin(Math.PI / count);
  const ringRadius = RING_EXTENT / (1 + PETAL_OVERLAP * spread);
  const petal = ringRadius * spread * PETAL_OVERLAP;
  const circles = entries.map((entry, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    return {
      cx: RING_CENTER.cx + ringRadius * Math.cos(angle),
      cy: RING_CENTER.cy + ringRadius * Math.sin(angle),
      r: petal,
      hex: entry.hex,
      name: entry.name,
    };
  });
  const overlaps = entries.map((_, i) => overlapOf([i, (i + 1) % count]));
  const centerHex = mixOf(entries);
  const center = { ...RING_CENTER, r: ringRadius - petal * 0.45, hex: centerHex, name: nameColor(centerHex, skip).name };
  return { circles, overlaps, center };
}
