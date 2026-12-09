import { Color, mix } from "spectral.js";
import {
  clamp01,
  gammaEncode,
  hexToRgb,
  linearize,
  oklabToHex,
  rgbToHex,
  toOklab,
  type MixItem,
  type Triple,
} from "./color-math";

export type MixModeId = "traditional" | "printer" | "screen" | "paint";

export interface MixMode {
  id: MixModeId;
  label: string;
  fullName: string;
  explainer: string;
}

export const MIX_MODES: MixMode[] = [
  {
    id: "traditional",
    label: "Traditional",
    fullName: "Traditional Color Wheel (RYB)",
    explainer: "The Art Class Color Wheel. Blue and Yellow Make Green, and All Three Make Brown.",
  },
  {
    id: "printer",
    label: "Printer",
    fullName: "Printer Inks (CMY)",
    explainer: "This Is How Printers Mix Ink. Cyan, Magenta and Yellow Together Make Black.",
  },
  {
    id: "screen",
    label: "Screen",
    fullName: "Screen Light (RGB)",
    explainer: "This Is How Screens Mix Light. Red and Green Make Yellow, and All Three Make White.",
  },
  {
    id: "paint",
    label: "Real Paint",
    fullName: "Real Paint (Pigment)",
    explainer: "A Science Model of Real Paint. Mixes Look Natural, and Often A Bit Muddy.",
  },
];

export const DEFAULT_MIX_MODE: MixModeId = "traditional";
export const MIX_MODE_BY_ID = Object.fromEntries(MIX_MODES.map((mode) => [mode.id, mode])) as Record<MixModeId, MixMode>;
export const isMixModeId = (value: unknown): value is MixModeId =>
  typeof value === "string" && value in MIX_MODE_BY_ID;

// Subtractive Mixing Shared By Paint and Ink: Each Color Splits Into Colorant Amounts Plus A Black Share.
// Amounts Average By Drop Count, Then Scale Back Up To The Drops' Own Strength, So Red + Yellow Gives
// A Full Orange Instead of A Washed-Out One, While Red + White Still Gives Pink
interface Colorants {
  toAmounts: (pure: Triple) => Triple;
  fromAmounts: (amounts: Triple) => Triple;
}

function subtractiveMix(items: MixItem[], colorants: Colorants): string {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const amounts: Triple = [0, 0, 0];
  let strength = 0;
  let black = 0;
  for (const item of items) {
    const rgb = hexToRgb(item.hex);
    const value = Math.max(...rgb);
    const share = item.count / total;
    black += (1 - value) * share;
    if (value <= 1e-6) continue;
    const own = colorants.toAmounts(rgb.map((v) => v / value) as Triple);
    own.forEach((v, k) => (amounts[k] += v * share));
    strength += Math.max(...own) * share;
  }
  const peak = Math.max(...amounts);
  const scaled = amounts.map((v) => (peak > 1e-6 ? clamp01((v * strength) / peak) : 0)) as Triple;
  const rgb = colorants.fromAmounts(scaled).map((v) => clamp01(v) * (1 - black)) as Triple;
  return rgbToHex(rgb.map((v) => v * 255) as Triple);
}

// Traditional RYB Cube (After Gossett and Chen, "Paint Inspired Color Compositing"): Each Corner Is
// What Art Books Teach For That Mix of Red, Yellow and Blue Paint
const RYB_CORNERS: Triple[] = [
  [1, 1, 1], // None: White Paper
  [0.89, 0.14, 0.13], // Red
  [1, 0.86, 0.1], // Yellow
  [1, 0.55, 0.05], // Red + Yellow: Orange
  [0.13, 0.33, 0.78], // Blue
  [0.52, 0.18, 0.6], // Red + Blue: Purple
  [0.13, 0.62, 0.25], // Yellow + Blue: Green
  [0.36, 0.23, 0.13], // All Three: Brown
];

function rybToRgb([r, y, b]: Triple): Triple {
  const out: Triple = [0, 0, 0];
  RYB_CORNERS.forEach((corner, index) => {
    const weight = (index & 1 ? r : 1 - r) * (index & 2 ? y : 1 - y) * (index & 4 ? b : 1 - b);
    corner.forEach((v, k) => (out[k] += v * weight));
  });
  return out;
}

const GRID_STEPS = 16;
let rybGrid: { ryb: Triple; lab: Triple }[] | null = null;
const rybCache = new Map<string, Triple>();
const labDistance = (a: Triple, b: Triple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// The Cube Has No Closed-Form Inverse, So Search It: A Coarse Grid, Then Shrinking Steps
function rgbToRyb(pure: Triple): Triple {
  const key = pure.map((v) => v.toFixed(4)).join();
  const cached = rybCache.get(key);
  if (cached) return cached;
  const target = toOklab(pure);
  rybGrid ??= Array.from({ length: (GRID_STEPS + 1) ** 3 }, (_, i) => {
    const ryb = [i % (GRID_STEPS + 1), Math.floor(i / (GRID_STEPS + 1)) % (GRID_STEPS + 1), Math.floor(i / (GRID_STEPS + 1) ** 2)].map(
      (v) => v / GRID_STEPS,
    ) as Triple;
    return { ryb, lab: toOklab(rybToRgb(ryb).map(clamp01) as Triple) };
  });
  let best = rybGrid.reduce((a, c) => (labDistance(c.lab, target) < labDistance(a.lab, target) ? c : a)).ryb;
  let bestDistance = labDistance(toOklab(rybToRgb(best)), target);
  for (let step = 1 / GRID_STEPS; step > 0.002; step /= 2) {
    let improved = true;
    while (improved) {
      improved = false;
      for (let k = 0; k < 3; k++) {
        for (const delta of [-step, step]) {
          const next = [...best] as Triple;
          next[k] = clamp01(next[k] + delta);
          const distance = labDistance(toOklab(rybToRgb(next)), target);
          if (distance < bestDistance - 1e-9) [best, bestDistance, improved] = [next, distance, true];
        }
      }
    }
  }
  rybCache.set(key, best);
  return best;
}

// Paint Is Strong: A Little Blue In White Already Reads As Light Blue, Not Gray, So Amounts Ease Out
const tint = (amount: number) => 1 - (1 - amount) ** 2;
const untint = (strength: number) => 1 - Math.sqrt(1 - clamp01(strength));

// Screen-Bright Colors Like Cyan Sit Outside The Paint Cube and Search Back As Faint Tints; A Fully
// Saturated Color Should Count As Full-Strength Paint, So Amounts Scale To The Color's Own Saturation
function paintAmounts(pure: Triple): Triple {
  const ryb = rgbToRyb(pure);
  const peak = Math.max(...ryb);
  const saturation = 1 - Math.min(...pure);
  return ryb.map((v) => (peak > 1e-6 ? untint((v / peak) * saturation) : 0)) as Triple;
}

const TRADITIONAL: Colorants = {
  toAmounts: paintAmounts,
  fromAmounts: (amounts) => rybToRgb(amounts.map(tint) as Triple),
};

const PRINTER_INKS: Colorants = {
  toAmounts: (pure) => pure.map((v) => 1 - v) as Triple,
  fromAmounts: (inks) => inks.map((v) => 1 - v) as Triple,
};

// Lights Add Up; Past Full Brightness The Whole Color Scales Down So It Keeps Its Hue
function screenMix(items: MixItem[]): string {
  const sum: Triple = [0, 0, 0];
  for (const item of items) hexToRgb(item.hex).forEach((v, k) => (sum[k] += linearize(v) * item.count));
  const peak = Math.max(1, ...sum);
  return rgbToHex(sum.map((v) => 255 * gammaEncode(v / peak)) as Triple);
}

// Spectral.js Mixes Reflectance Curves With Kubelka-Munk. Its Factor Is Squared, So sqrt(count) Keeps
// Each Drop's Share Proportional. Screen-Bright Primaries Reflect Too Much Light To Go Dark On Their
// Own, So Mixes Whose Hues Cancel and Drain Of Color Are Darkened The Way Real Paint Turns Muddy
const MUD_THRESHOLD = 0.35;
const MUD_STRENGTH = 0.75;

function mudDarkening(items: MixItem[], mixedLab: number[]): number {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  let sumA = 0;
  let sumB = 0;
  let sumChroma = 0;
  for (const item of items) {
    const [, a, b] = toOklab(hexToRgb(item.hex));
    const share = item.count / total;
    sumA += a * share;
    sumB += b * share;
    sumChroma += Math.hypot(a, b) * share;
  }
  if (sumChroma < 1e-6) return 1;
  const spread = 1 - Math.hypot(sumA, sumB) / sumChroma;
  const drained = Math.max(0, 1 - Math.hypot(mixedLab[1], mixedLab[2]) / sumChroma);
  return 1 - MUD_STRENGTH * (Math.max(0, drained * spread - MUD_THRESHOLD) / (1 - MUD_THRESHOLD));
}

function realPaintMix(items: MixItem[]): string {
  const lab = mix(...items.map((item) => [new Color(item.hex), Math.sqrt(item.count)] as [Color, number])).OKLab;
  const darkening = mudDarkening(items, lab);
  return oklabToHex(lab.map((v) => v * darkening) as Triple);
}

export function mixColors(items: MixItem[], mode: MixModeId): string {
  if (mode === "printer") return subtractiveMix(items, PRINTER_INKS);
  if (mode === "screen") return screenMix(items);
  if (mode === "paint") return realPaintMix(items);
  return subtractiveMix(items, TRADITIONAL);
}
