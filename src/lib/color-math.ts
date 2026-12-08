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

// Paint-Like Mixing: Each Color Becomes A Reflectance Curve, Curves Mix With Kubelka-Munk, Then Turn Back Into A Color
const WAVELENGTHS: number[] = [];
for (let nm = 400; nm <= 700; nm += 10) WAVELENGTHS.push(nm);

const sigmoid = (x: number, center: number, width: number) => 1 / (1 + Math.exp(-(x - center) / width));
const gaussian = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2) / 2);

const SPECTRA = {
  B: WAVELENGTHS.map((l) => 0.95 * (1 - sigmoid(l, 505, 14)) + 0.25 * sigmoid(l, 670, 12)),
  G: WAVELENGTHS.map((l) => 0.95 * gaussian(l, 535, 38)),
  R: WAVELENGTHS.map((l) => 0.95 * sigmoid(l, 590, 12) + 0.22 * (1 - sigmoid(l, 430, 10))),
  C: WAVELENGTHS.map((l) => 0.95 * (1 - sigmoid(l, 575, 14))),
  M: WAVELENGTHS.map((l) => Math.min(1, 0.95 * (1 - sigmoid(l, 495, 14)) + 0.95 * sigmoid(l, 590, 14))),
  Y: WAVELENGTHS.map((l) => 0.95 * sigmoid(l, 500, 12)),
};

const MATCHING_CURVES = [
  WAVELENGTHS.map((l) => gaussian(l, 605, 32) + 0.12 * gaussian(l, 445, 18)),
  WAVELENGTHS.map((l) => gaussian(l, 545, 32)),
  WAVELENGTHS.map((l) => gaussian(l, 450, 24)),
];
const CURVE_TOTALS = MATCHING_CURVES.map((curve) => curve.reduce((a, b) => a + b, 0));
const REFLECTANCE_FLOOR = 0.04;
const RYB_WEIGHT = 0.5;

function toSpectrum(linearRgb: Triple): number[] {
  let [r, g, b] = linearRgb;
  const white = Math.min(r, g, b);
  r -= white;
  g -= white;
  b -= white;
  let c = 0;
  let m = 0;
  let y = 0;
  if (r <= 1e-9) {
    c = Math.min(g, b);
    g -= c;
    b -= c;
  } else if (g <= 1e-9) {
    m = Math.min(r, b);
    r -= m;
    b -= m;
  } else {
    y = Math.min(r, g);
    r -= y;
    g -= y;
  }
  return WAVELENGTHS.map(
    (_, i) =>
      REFLECTANCE_FLOOR +
      (1 - REFLECTANCE_FLOOR) *
        (white + c * SPECTRA.C[i] + m * SPECTRA.M[i] + y * SPECTRA.Y[i] + r * SPECTRA.R[i] + g * SPECTRA.G[i] + b * SPECTRA.B[i]),
  );
}

const projectSpectrum = (spectrum: number[]): Triple =>
  MATCHING_CURVES.map((curve, k) => spectrum.reduce((a, v, i) => a + v * curve[i], 0) / CURVE_TOTALS[k]) as Triple;

const absorption = (reflectance: number) => (1 - reflectance) ** 2 / (2 * reflectance);
const reflectanceFrom = (k: number) => 1 + k - Math.sqrt(k * k + 2 * k);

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

function kubelkaMunkMix(items: MixItem[]): Triple {
  const pigments = items.map((item) => {
    const linear = hexToRgb(item.hex).map(linearize) as Triple;
    const spectrum = toSpectrum(linear);
    const projected = projectSpectrum(spectrum);
    const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    return {
      spectrum,
      error: linear.map((v, k) => v - projected[k]),
      weight: item.count * (0.45 + luminance),
    };
  });
  const totalWeight = pigments.reduce((a, p) => a + p.weight, 0);
  const mixed = WAVELENGTHS.map((_, i) =>
    reflectanceFrom(pigments.reduce((a, p) => a + (p.weight / totalWeight) * absorption(p.spectrum[i]), 0)),
  );
  return projectSpectrum(mixed).map((v, k) =>
    gammaEncode(clamp01(v + pigments.reduce((a, p) => a + (p.weight / totalWeight) * p.error[k], 0))),
  ) as Triple;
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

export function mixPaints(items: MixItem[]): string {
  const physical = toOklab(kubelkaMunkMix(items));
  const wheel = toOklab(painterWheelMix(items));
  return oklabToHex(physical.map((v, k) => v * (1 - RYB_WEIGHT) + wheel[k] * RYB_WEIGHT) as Triple);
}
