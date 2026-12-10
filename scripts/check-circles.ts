// Checks The Circles View For Many Color Sets In Every Mix Mode: Each Overlap and The Center Hold The
// Mix of Exactly The Right Colors With The Right Drops, Their Names Fit, and Every Spot That Is Drawn
// Shows A Defined Mix (No Area Where Two Non-Neighbor Petals Meet Unexplained). Run: npm run check:circles
import { hexToLch } from "../src/lib/color-math";
import { isArtBoxPaint, nameColor, PAINTS, type Paint } from "../src/lib/colors";
import { MIX_MODES, mixColors, type MixModeId } from "../src/lib/mix-modes";
import { vennLayout, type VennEntry, type VennLayout } from "../src/lib/venn";

const SETS_PER_SIZE = Number(process.env.SETS ?? 60);
const MAX_COLORS = 30;
const GRID_STEP = 2;
const MIN_VISIBLE_SPOTS = 12;
const NAMES_WITHOUT_PAINTS = new Set<MixModeId>(["screen", "printer"]);

const failures = new Map<string, { count: number; samples: string[] }>();
let checked = 0;

function fail(rule: string, detail: string) {
  const entry = failures.get(rule) ?? { count: 0, samples: [] };
  entry.count++;
  if (entry.samples.length < 5) entry.samples.push(detail);
  failures.set(rule, entry);
}

// A Small Seeded Random So Every Run Checks The Same Sets
let seed = 20261210;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

function pickSet(size: number): VennEntry[] {
  const pool = [...PAINTS];
  const picked: Paint[] = [];
  while (picked.length < size) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return picked.map((paint) => ({ name: paint.name, hex: paint.hex, count: 1 + Math.floor(random() * 3) }));
}

const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

function checkName(hex: string, name: string, mode: MixModeId, label: string) {
  const expected = nameColor(hex, NAMES_WITHOUT_PAINTS.has(mode) ? isArtBoxPaint : undefined);
  if (expected.name !== name) fail("Name Differs From The Flask's Naming", `${label}: ${name} vs ${expected.name}`);
  const paint = expected.listed;
  if (!paint) return;
  const lch = hexToLch(hex);
  const fits =
    Math.abs(lch.L - paint.L) <= 0.08 &&
    Math.abs(lch.C - paint.C) <= 0.06 &&
    (lch.C < 0.035 ? paint.C <= 0.07 : paint.C < 0.035 ? lch.C < 0.05 : hueGap(lch.H, paint.H) <= 20);
  if (!fits) fail("Name Does Not Fit The Color", `${label} = ${hex} Named ${name}`);
}

const inside = (x: number, y: number, c: { cx: number; cy: number; r: number }) => (x - c.cx) ** 2 + (y - c.cy) ** 2 < c.r * c.r;

// Replays The Drawing Order Of The View: Circles, Then Each Overlap, Then The Center On Top
function drawnAt(layout: VennLayout, x: number, y: number): string | null {
  let color: string | null = null;
  layout.circles.forEach((circle) => inside(x, y, circle) && (color = circle.hex));
  layout.overlaps.forEach((overlap) => overlap.members.every((i) => inside(x, y, layout.circles[i])) && (color = overlap.hex));
  if (layout.center && inside(x, y, layout.center)) color = layout.center.hex;
  return color;
}

// What A Spot Should Show: The Mix of Exactly The Circles Covering It, or The Center's Mix
function expectedAt(layout: VennLayout, entries: VennEntry[], mode: MixModeId, x: number, y: number): string | null | undefined {
  if (layout.center && inside(x, y, layout.center)) return layout.center.hex;
  const covering = layout.circles.map((circle, i) => (inside(x, y, circle) ? i : -1)).filter((i) => i >= 0);
  if (!covering.length) return null;
  if (covering.length === 1) return entries[covering[0]].hex;
  return mixColors(covering.map((i) => ({ hex: entries[i].hex, count: entries[i].count })), mode);
}

function checkLayout(entries: VennEntry[], mode: MixModeId) {
  checked++;
  const layout = vennLayout(entries, mode);
  const label = `${mode} ${entries.length} Colors`;
  if (layout.circles.length !== entries.length) fail("Not Every Color Has A Circle", label);
  layout.circles.forEach((circle, i) => circle.hex !== entries[i].hex && fail("Circle Shows The Wrong Color", `${label} #${i}`));

  for (const overlap of layout.overlaps) {
    const expected = mixColors(overlap.members.map((i) => ({ hex: entries[i].hex, count: entries[i].count })), mode);
    if (overlap.hex !== expected) fail("Overlap Mix Is Wrong", `${label}: ${overlap.label}`);
    checkName(overlap.hex, overlap.name, mode, `${label}: ${overlap.label}`);
  }
  if (layout.center) {
    const all = mixColors(entries.map((entry) => ({ hex: entry.hex, count: entry.count })), mode);
    if (layout.center.hex !== all) fail("Center Is Not The Mix of Every Color", label);
    checkName(layout.center.hex, layout.center.name, mode, `${label}: Middle`);
  }
  if (entries.length >= 4 && layout.overlaps.length !== entries.length) fail("Missing Neighbor Overlaps", label);

  const visible = new Map<string, number>();
  for (let x = 0; x <= 300; x += GRID_STEP) {
    for (let y = 0; y <= 320; y += GRID_STEP) {
      const drawn = drawnAt(layout, x, y);
      const expected = expectedAt(layout, entries, mode, x, y);
      if (drawn !== expected) fail("Drawn Area Shows A Mix Nobody Asked For", `${label} At ${x},${y}`);
      if (drawn) visible.set(drawn, (visible.get(drawn) ?? 0) + 1);
    }
  }
  for (const overlap of layout.overlaps) {
    if ((visible.get(overlap.hex) ?? 0) < MIN_VISIBLE_SPOTS) fail("Overlap Too Small To See", `${label}: ${overlap.label}`);
  }
}

const started = Date.now();
for (const mode of MIX_MODES) {
  for (let size = 1; size <= MAX_COLORS; size++) {
    for (let set = 0; set < SETS_PER_SIZE; set++) checkLayout(pickSet(size), mode.id);
  }
}

const failed = [...failures.values()].reduce((a, entry) => a + entry.count, 0);
console.log(`${checked.toLocaleString()} Circle Layouts Checked In ${((Date.now() - started) / 1000).toFixed(0)}s, ${failed.toLocaleString()} Rule Failures`);
for (const [rule, entry] of [...failures].sort((a, b) => b[1].count - a[1].count)) {
  console.log(`\n${rule}: ${entry.count.toLocaleString()}`);
  entry.samples.forEach((sample) => console.log(`   ${sample}`));
}
process.exitCode = failed ? 1 : 0;
