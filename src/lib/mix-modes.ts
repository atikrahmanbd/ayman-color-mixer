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

// 0 When Every Drop Points The Same Way On The Color Wheel, Near 1 When Their Hues Cancel Out
function hueSpread(items: MixItem[]): number {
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
  return sumChroma < 1e-6 ? 0 : 1 - Math.hypot(sumA, sumB) / sumChroma;
}

function subtractiveMix(items: MixItem[], colorants: Colorants): string {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const amounts: Triple = [0, 0, 0];
  const drift: Triple = [0, 0, 0];
  let strength = 0;
  let black = 0;
  let colorShare = 0;
  let lightest = 0;
  for (const item of items) {
    const rgb = hexToRgb(item.hex);
    lightest = Math.max(lightest, toOklab(rgb)[0]);
    const value = Math.max(...rgb);
    const share = item.count / total;
    black += (1 - value) * share;
    if (value <= 1e-6) continue;
    const pure = rgb.map((v) => v / value) as Triple;
    const own = colorants.toAmounts(pure);
    own.forEach((v, k) => (amounts[k] += v * share));
    strength += Math.max(...own) * share;
    // A Model's Colorants Cannot Reach Every Screen Color; Remember How Far Each Drop Lands From Itself
    const target = toOklab(pure);
    const landed = toOklab(colorants.fromAmounts(own).map(clamp01) as Triple);
    target.forEach((v, k) => (drift[k] += (v - landed[k]) * share));
    colorShare += share;
  }
  const peak = Math.max(...amounts);
  const scaled = amounts.map((v) => (peak > 1e-6 ? clamp01((v * strength) / peak) : 0)) as Triple;
  // Adding The Average Miss Back Means A Color Mixed With Itself Comes Out As Itself
  // Only Where The Drops Agree In Hue: When Colors Cancel, The Model's Own Mud Is The Answer
  const mixedLab = toOklab(colorants.fromAmounts(scaled).map(clamp01) as Triple);
  const agreement = Math.max(0, 1 - 2 * hueSpread(items));
  const corrected = mixedLab.map((v, k) => v + (colorShare > 0 ? drift[k] / colorShare : 0) * Math.min(1, colorShare) * agreement) as Triple;
  const pureMix = hexToRgb(oklabToHex(corrected));
  const mixed = toOklab(pureMix.map((v) => v * (1 - black)) as Triple);
  // Paint and Ink Only Take Light Away, So A Mix Can Never Be Lighter Than Its Lightest Drop
  mixed[0] = Math.min(mixed[0], lightest);
  return oklabToHex(mixed);
}

// Traditional RYB Cube, After Gossett and Chen, "Paint Inspired Color Compositing" (2004): Red, Yellow
// and Blue Amounts Pick A Point In A Cube and Its Eight Corner Colors Are Blended Trilinearly. Their
// Paper's Corners Make Secondaries Dull (Blue + Yellow Reads As Dark Olive), So The Primary Corners Here
// Are The App's Own Art-Box Paints and The Secondaries Are The Clear Colors Of A School Color Wheel
const RYB_CORNERS: Triple[] = [
  [1, 1, 1], // None: White
  [0.843, 0.149, 0.239], // Red: Paint Red
  [1, 0.812, 0.102], // Yellow: Paint Yellow
  [1, 0.55, 0.08], // Red + Yellow: Orange
  [0.122, 0.31, 0.749], // Blue: Paint Blue
  [0.5, 0.17, 0.62], // Red + Blue: Purple
  [0.15, 0.7, 0.28], // Yellow + Blue: Green
  [0.3, 0.17, 0.07], // All Three: Dark Brown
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
// Matching Weighs Hue Over Lightness: The Cube's Paints Are Darker Than Screen Colors Like Bright Green,
// and Matching On Lightness Would Turn That Green Into A Yellow. Lightness Is Kept Separately Anyway
const LIGHTNESS_WEIGHT = 0.25;
const labDistance = (a: Triple, b: Triple) => Math.hypot((a[0] - b[0]) * LIGHTNESS_WEIGHT, a[1] - b[1], a[2] - b[2]);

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

// Screen-Bright Colors Like Cyan Sit Outside The Paint Cube and Search Back As Faint Tints. A Fully
// Saturated Color Is Full-Strength Paint, So Its Amounts Scale Up To Its Own Saturation
function paintAmounts(pure: Triple): Triple {
  const ryb = rgbToRyb(pure);
  const peak = Math.max(...ryb);
  const saturation = 1 - Math.min(...pure);
  return ryb.map((v) => (peak > 1e-6 ? (v / peak) * saturation : 0)) as Triple;
}

const TRADITIONAL: Colorants = { toAmounts: paintAmounts, fromAmounts: rybToRgb };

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
