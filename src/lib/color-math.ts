import { Color, mix } from "spectral.js";

export type Triple = [number, number, number];

export interface Lch {
  L: number;
  C: number;
  H: number;
  lab: Triple;
}

export interface MixItem {
  hex: string;
  count: number;
}

const linearize = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gammaEncode = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const hexToRgb = (hex: string): Triple => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

const rgbToHex = (rgb255: Triple) =>
  "#" + rgb255.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

export const hexToRgb255 = (hex: string): Triple =>
  hexToRgb(hex).map((v) => Math.round(v * 255)) as Triple;

export function toOklab([red, green, blue]: Triple): Triple {
  const r = linearize(red);
  const g = linearize(green);
  const b = linearize(blue);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToHex([L, a, b]: Triple): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear: Triple = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return rgbToHex(linear.map((v) => 255 * gammaEncode(clamp01(v))) as Triple);
}

export function hexToLch(hex: string): Lch {
  const lab = toOklab(hexToRgb(hex));
  const [L, a, b] = lab;
  return { L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360, lab };
}

function rgbToRyb([red, green, blue]: Triple): Triple {
  let r = red;
  let g = green;
  let b = blue;
  const white = Math.min(r, g, b);
  r -= white;
  g -= white;
  b -= white;
  const maxGreen = Math.max(r, g, b);
  let y = Math.min(r, g);
  r -= y;
  g -= y;
  if (b > 0 && g > 0) {
    b /= 2;
    g /= 2;
  }
  y += g;
  b += g;
  const maxYellow = Math.max(r, y, b);
  if (maxYellow > 0) {
    const n = maxGreen / maxYellow;
    r *= n;
    y *= n;
    b *= n;
  }
  return [r + white, y + white, b + white];
}

function rybToRgb([red, yellow, blue]: Triple): Triple {
  let r = red;
  let y = yellow;
  let b = blue;
  const white = Math.min(r, y, b);
  r -= white;
  y -= white;
  b -= white;
  const maxYellow = Math.max(r, y, b);
  let g = Math.min(y, b);
  y -= g;
  b -= g;
  if (b > 0 && g > 0) {
    b *= 2;
    g *= 2;
  }
  r += y;
  g += y;
  const maxGreen = Math.max(r, g, b);
  if (maxGreen > 0) {
    const n = maxYellow / maxGreen;
    r *= n;
    g *= n;
    b *= n;
  }
  return [r + white, g + white, b + white];
}

// Painter's Color Wheel (Red, Yellow, Blue) Mix, So Yellow + Blue Reads As Green The Way Kids Learn It
function painterWheelMix(items: MixItem[]): Triple {
  const total = items.reduce((a, item) => a + item.count, 0);
  const ryb: Triple = [0, 0, 0];
  let chroma = 0;
  for (const item of items) {
    const q = rgbToRyb(hexToRgb(item.hex));
    const low = Math.min(...q);
    chroma += ((Math.max(...q) - low) * item.count) / total;
    q.forEach((v, k) => (ryb[k] += (v * item.count) / total));
  }
  const low = Math.min(...ryb);
  const range = Math.max(...ryb) - low;
  if (range > 1e-6) {
    const n = Math.min(chroma / range, (1 - low) / range, 2);
    for (let k = 0; k < 3; k++) ryb[k] = low + (ryb[k] - low) * n;
  }
  return rybToRgb(ryb);
}

// Spectral.js Mixes Like Real Pigment (Kubelka-Munk Over Reflectance Curves), So Blue + Yellow Makes Green
// Factor Is Squared Inside spectral.mix, So sqrt(count) Keeps Each Drop's Share Proportional
function pigmentMix(items: MixItem[]): Color {
  return mix(...items.map((item) => [new Color(item.hex), Math.sqrt(item.count)] as [Color, number]));
}

// Pure Screen Primaries Reflect Too Much Light To Go Dark In The Pigment Model, So Cyan + Magenta + Yellow
// Would Come Out A Light Olive. Real Paint Goes Muddy When Opposite Hues Cancel and The Color Drains Away,
// So Darken Only Those Mixes; Mixes That Stay Colorful (Blue + Yellow) Are Left Alone
const MUD_THRESHOLD = 0.35;
const MUD_STRENGTH = 0.75;

function mudDarkening(items: MixItem[], mixedLab: Triple): number {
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
  const mud = Math.max(0, drained * spread - MUD_THRESHOLD) / (1 - MUD_THRESHOLD);
  return 1 - MUD_STRENGTH * mud;
}

const WHEEL_WEIGHT = 0.25;

export function mixPaints(items: MixItem[]): string {
  const pigment = pigmentMix(items).OKLab;
  const wheel = toOklab(painterWheelMix(items));
  const lab = pigment.map((v, k) => v * (1 - WHEEL_WEIGHT) + wheel[k] * WHEEL_WEIGHT) as Triple;
  const darkening = mudDarkening(items, lab);
  return oklabToHex(lab.map((v) => v * darkening) as Triple);
}
