// Sweeps Every Pair and Every Triple of The App's Colors In Every Mix Mode and Checks Each Result
// Against Rules Written Down Here, Independent of The Mixing Code. Run: npm run check:mixes
import { writeFileSync } from "node:fs";
import { gammaEncode, hexToLch, hexToRgb, linearize, oklabToHex, toOklab, type Lch, type MixItem, type Triple } from "../src/lib/color-math";
import { describeColor, isArtBoxPaint, nameColor, PAINT_BY_NAME, PAINTS, type Paint } from "../src/lib/colors";
import { MIX_MODES, mixColors, type MixModeId } from "../src/lib/mix-modes";

const SAMPLE_FAILURES = 6;
const NAMES_WITHOUT_PAINTS = new Set<MixModeId>(["screen", "printer"]);

interface Failure {
  rule: string;
  detail: string;
}

const failures = new Map<string, { count: number; samples: string[] }>();
let checked = 0;
let plainNamed = 0;
const plainNames = new Set<string>();

function fail({ rule, detail }: Failure) {
  const entry = failures.get(rule) ?? { count: 0, samples: [] };
  entry.count++;
  if (entry.samples.length < SAMPLE_FAILURES) entry.samples.push(detail);
  failures.set(rule, entry);
}

const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

// Hue On The Traditional Painter's Wheel (Itten): Red 0, Yellow 120, Blue 240, So Complements Sit Opposite
function rybHue(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 1e-6) return 0;
  let h = max === r ? ((g - b) / (max - min)) * 60 : max === g ? (2 + (b - r) / (max - min)) * 60 : (4 + (r - g) / (max - min)) * 60;
  h = (h + 360) % 360;
  const stops: [number, number][] = [[0, 0], [60, 120], [120, 180], [180, 210], [240, 240], [300, 300], [360, 360]];
  for (let i = 1; i < stops.length; i++) {
    const [h0, w0] = stops[i - 1];
    const [h1, w1] = stops[i];
    if (h <= h1) return w0 + ((h - h0) / (h1 - h0)) * (w1 - w0);
  }
  return h;
}

const isChromatic = (lch: Lch) => lch.C >= 0.06;

// Opposites Only Turn To Mud When Both Are Strong Paints; A Pale Tint Barely Changes A Strong Color
function isStrongPaint(paint: Paint): boolean {
  const [r, g, b] = hexToRgb(paint.hex);
  const max = Math.max(r, g, b);
  return max >= 0.5 && (max - Math.min(r, g, b)) / max >= 0.75;
}
const isNeutral = (lch: Lch) => lch.C < 0.035;

function onArc(hue: number, from: number, to: number, tolerance: number): boolean {
  const span = hueGap(from, to);
  return hueGap(hue, from) + hueGap(hue, to) <= span + tolerance;
}

// Written Separately From The App's Matcher: Lightness Within 0.08, Vividness Within 0.06, Gray Only For Gray, and Hue Within
// 20 Degrees Whenever Both The Color and Its Name Have Color, So Eggplant Never Names A Brown
function nameRule(hex: string, name: Paint, label: string) {
  const lch = hexToLch(hex);
  if (Math.abs(lch.L - name.L) > 0.08) fail({ rule: "Name Lightness Differs", detail: `${label} = ${hex} Named ${name.name}` });
  if (Math.abs(lch.C - name.C) > 0.06) fail({ rule: "Name Vividness Differs", detail: `${label} = ${hex} Named ${name.name}` });
  if (isNeutral(lch) && name.C > 0.07) fail({ rule: "Gray Result Given A Colorful Name", detail: `${label} = ${hex} Named ${name.name}` });
  if (lch.C >= 0.05 && name.C < 0.035) fail({ rule: "Colorful Result Given A Gray Name", detail: `${label} = ${hex} Named ${name.name}` });
  if (lch.C >= 0.035 && name.C >= 0.035 && hueGap(lch.H, name.H) > 20) fail({ rule: "Name Hue Differs", detail: `${label} = ${hex} Named ${name.name}` });
}

// Reference Formulas Written From Their Definitions, Not Copied From The App
function referenceScreen(items: MixItem[]): number[] {
  const sum = [0, 1, 2].map((k) => items.reduce((a, item) => a + linearize(hexToRgb(item.hex)[k]) * item.count, 0));
  const peak = Math.max(1, ...sum);
  return sum.map((v) => gammaEncode(v / peak));
}

function referencePrinter(items: MixItem[]): number[] {
  const total = items.reduce((a, item) => a + item.count, 0);
  let black = 0;
  let strength = 0;
  const ink = [0, 0, 0];
  for (const item of items) {
    const rgb = hexToRgb(item.hex);
    const value = Math.max(...rgb);
    black += ((1 - value) * item.count) / total;
    if (value === 0) continue;
    const own = rgb.map((v) => 1 - v / value);
    own.forEach((v, k) => (ink[k] += (v * item.count) / total));
    strength += (Math.max(...own) * item.count) / total;
  }
  const peak = Math.max(...ink);
  const rgb = ink.map((v) => (1 - (peak > 0 ? Math.min(1, (v * strength) / peak) : 0)) * (1 - black)) as Triple;
  // Ink Takes Light Away, So The Result Is Capped At The Lightest Drop's Lightness
  const lab = toOklab(rgb);
  lab[0] = Math.min(lab[0], Math.max(...items.map((item) => toOklab(hexToRgb(item.hex))[0])));
  return hexToRgb(oklabToHex(lab));
}

function checkMix(mode: MixModeId, paints: Paint[]) {
  checked++;
  const items = paints.map((paint) => ({ hex: paint.hex, count: 1 }));
  const label = `${mode}: ${paints.map((paint) => paint.name).join(" + ")}`;
  const hex = mixColors(items, mode);
  if (!/^#[0-9a-f]{6}$/.test(hex)) return fail({ rule: "Invalid Color", detail: `${label} = ${hex}` });
  const lch = hexToLch(hex);
  const inputs = paints.map((paint) => hexToLch(paint.hex));

  const named = nameColor(hex, NAMES_WITHOUT_PAINTS.has(mode) ? isArtBoxPaint : undefined);
  if (named.listed) {
    nameRule(hex, named.listed, label);
    if (NAMES_WITHOUT_PAINTS.has(mode) && isArtBoxPaint(named.listed)) fail({ rule: "Light or Ink Named After A Paint", detail: label });
  } else plainNames.add(named.name);
  if (!named.listed) plainNamed++;

  if (mode !== "screen" && lch.L > Math.max(...inputs.map((input) => input.L)) + 0.01) {
    fail({ rule: "Paint or Ink Mix Lighter Than Its Lightest Color", detail: `${label} = ${hex}` });
  }

  if (mode === "screen" || mode === "printer") {
    const expected = (mode === "screen" ? referenceScreen : referencePrinter)(items);
    const actual = hexToRgb(hex);
    if (expected.some((v, k) => Math.abs(v - actual[k]) > 1.5 / 255)) fail({ rule: "Differs From The Exact Formula", detail: `${label} = ${hex}` });
  }

  if (mode === "traditional" && paints.length === 2 && paints.every(isStrongPaint)) {
    const [h0, h1] = paints.map((paint) => rybHue(paint.hex));
    const gap = hueGap(h0, h1);
    // Analogous Colors (Up To Two Steps Apart On A 12-Step Wheel) Must Blend To A Hue Between Them;
    // Further Apart, Both Can Carry All Three Primaries Between Them and A Muddy Result Is Right
    if (gap <= 60 && isChromatic(lch) && !onArc(rybHue(hex), h0, h1, 20)) {
      fail({ rule: "Traditional Hue Not Between Its Two Colors", detail: `${label} = ${hex}` });
    }
    const averageL = (inputs[0].L + inputs[1].L) / 2;
    const averageC = (inputs[0].C + inputs[1].C) / 2;
    const looksMuddy = /brown|gray|black/.test(describeColor(hex).toLowerCase()) || (lch.L <= averageL && lch.C <= 0.7 * averageC);
    if (gap >= 165 && !looksMuddy) {
      fail({ rule: "Traditional Opposites Not Muddy", detail: `${label} = ${hex}` });
    }
  }

  if (mode === "traditional" && paints.length === 3 && paints.every(isStrongPaint)) {
    const hues = paints.map((paint) => rybHue(paint.hex)).sort((a, b) => a - b);
    const gaps = [hues[1] - hues[0], hues[2] - hues[1], 360 - hues[2] + hues[0]];
    // A Triad: Three Strong Colors Spread Around The Wheel, Like Red, Yellow and Blue
    const isTriad = Math.max(...gaps) <= 150 && Math.min(...gaps) >= 80;
    // Brown Here Means Dark and Muted (The Same Chroma Limit The App Uses To Call A Color Brown);
    // Drops That Lean One Way, Like A Purplish Blue With A Red, Give A Reddish Brown
    if (isTriad && (lch.L > 0.62 || lch.C > 0.16)) fail({ rule: "Traditional Three Primaries Not Brown", detail: `${label} = ${hex}` });
  }
}

// Known Answers From Textbooks: The Plain Description Must Contain One of These Words
const TEXTBOOK: [MixModeId, string[], string[]][] = [
  ["traditional", ["Paint Blue", "Paint Yellow"], ["green"]],
  ["traditional", ["Paint Red", "Paint Yellow"], ["orange"]],
  ["traditional", ["Paint Red", "Paint Blue"], ["purple", "violet", "magenta"]],
  ["traditional", ["Paint Red", "Paint Yellow", "Paint Blue"], ["brown", "black"]],
  // Cyan Is A Blue-Green and Magenta A Red-Purple On The Painter's Wheel, So This Holds Extra Blue
  ["traditional", ["Cyan", "Magenta", "Yellow"], ["dark", "brown", "black"]],
  ["traditional", ["Paint Red", "White"], ["pink", "red"]],
  ["traditional", ["Black", "White"], ["gray"]],
  ["printer", ["Cyan", "Magenta", "Yellow"], ["black"]],
  ["printer", ["Cyan", "Yellow"], ["green"]],
  ["printer", ["Magenta", "Yellow"], ["red"]],
  ["printer", ["Cyan", "Magenta"], ["blue", "violet"]],
  ["screen", ["Red", "Bright Green"], ["yellow"]],
  ["screen", ["Red", "Blue"], ["magenta", "purple", "pink"]],
  ["screen", ["Bright Green", "Blue"], ["blue-green", "sky blue"]],
  ["screen", ["Red", "Bright Green", "Blue"], ["white"]],
  ["paint", ["Paint Blue", "Paint Yellow"], ["green"]],
  ["paint", ["Paint Red", "Paint Yellow", "Paint Blue"], ["brown", "black", "gray"]],
];

for (const [mode, names, words] of TEXTBOOK) {
  checked++;
  const hex = mixColors(names.map((name) => ({ hex: PAINT_BY_NAME[name].hex, count: 1 })), mode);
  const description = describeColor(hex).toLowerCase();
  if (!words.some((word) => description.includes(word))) {
    fail({ rule: "Textbook Mix Wrong", detail: `${mode}: ${names.join(" + ")} = ${hex} (${description}), Expected ${words.join(" or ")}` });
  }
}

const started = Date.now();
const includeTriples = !process.argv.includes("--pairs");
const onlyMode = process.argv.find((arg) => arg.startsWith("--mode="))?.slice(7);
for (const mode of MIX_MODES.filter((entry) => !onlyMode || entry.id === onlyMode)) {
  for (let i = 0; i < PAINTS.length; i++) {
    for (let j = i + 1; j < PAINTS.length; j++) {
      checkMix(mode.id, [PAINTS[i], PAINTS[j]]);
      if (!includeTriples) continue;
      for (let k = j + 1; k < PAINTS.length; k++) checkMix(mode.id, [PAINTS[i], PAINTS[j], PAINTS[k]]);
    }
  }
  console.log(`${mode.fullName}: Done`);
}

const failed = [...failures.values()].reduce((a, entry) => a + entry.count, 0);
console.log(`\n${plainNamed.toLocaleString()} Mixes Had No Fitting Listed Name and Were Called By Their Plain Color (${plainNames.size} Different Phrases)`);
console.log(`${checked.toLocaleString()} Mixes Checked In ${((Date.now() - started) / 1000).toFixed(0)}s, ${failed.toLocaleString()} Rule Failures`);
for (const [rule, entry] of [...failures].sort((a, b) => b[1].count - a[1].count)) {
  console.log(`\n${rule}: ${entry.count.toLocaleString()}`);
  entry.samples.forEach((sample) => console.log(`   ${sample}`));
}
const plainNamesFile = process.argv.find((arg) => arg.startsWith("--plain-names="))?.slice(14);
if (plainNamesFile) writeFileSync(plainNamesFile, JSON.stringify([...plainNames].sort(), null, 2) + "\n");
process.exitCode = failed ? 1 : 0;
