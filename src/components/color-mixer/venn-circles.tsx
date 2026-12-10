"use client";

import { useId, useMemo, type Ref } from "react";
import type { MixModeId } from "@/lib/mix-modes";
import { vennLayout, type VennEntry, type VennLayout } from "@/lib/venn";

interface VennCirclesProps {
  entries: VennEntry[];
  mode: MixModeId;
  ref?: Ref<HTMLDivElement>;
}

const RING = "rgba(255,255,255,.85)";
const EMPTY_RINGS = [
  { cx: 150, cy: 112, r: 78 },
  { cx: 106, cy: 196, r: 78 },
  { cx: 194, cy: 196, r: 78 },
];

// Past Six Petals The Neighbor List Gets Long, So Only The Middle Is Listed
const MAX_LISTED_PETALS = 6;

export function VennCircles({ entries, mode, ref }: VennCirclesProps) {
  const idPrefix = useId().replace(/:/g, "");
  const layout = useMemo(() => vennLayout(entries, mode), [entries, mode]);
  const clipId = (i: number) => `${idPrefix}-venn-${i}`;
  const isEmpty = layout.circles.length === 0;

  return (
    <div ref={ref}>
      <div className="relative mx-auto aspect-[300/320] w-full max-w-[230px] sm:max-w-[280px]">
        <svg viewBox="0 0 300 320" role="img" aria-label="Overlapping Color Circles" className="absolute inset-0 h-full w-full">
          <defs>
            {layout.circles.map((circle, i) => (
              <clipPath key={i} id={clipId(i)}>
                <circle cx={circle.cx} cy={circle.cy} r={circle.r} />
              </clipPath>
            ))}
          </defs>
          {isEmpty &&
            EMPTY_RINGS.map((ring) => (
              <circle key={ring.cy + ring.cx} {...ring} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" strokeDasharray="10 10" />
            ))}
          {layout.circles.map((circle) => (
            <circle key={circle.name} className="paint-fill" cx={circle.cx} cy={circle.cy} r={circle.r} fill={circle.hex} />
          ))}
          {layout.overlaps.map((overlap) => (
            <OverlapShape key={overlap.label} members={overlap.members} hex={overlap.hex} layout={layout} clipId={clipId} />
          ))}
          {layout.circles.map((circle) => (
            <circle key={`${circle.name}-ring`} cx={circle.cx} cy={circle.cy} r={circle.r} fill="none" stroke={RING} strokeWidth="3" />
          ))}
          {layout.center && (
            <circle className="paint-fill" cx={layout.center.cx} cy={layout.center.cy} r={layout.center.r} fill={layout.center.hex} stroke={RING} strokeWidth="3" />
          )}
        </svg>
      </div>
      <VennLegend layout={layout} />
      {isEmpty && <p className="mt-1 text-center text-[14px] font-bold text-sub">Add Two or Three Colors To See Them Overlap</p>}
    </div>
  );
}

// An Overlap Is The Last Member's Circle, Clipped By Every Other Member's Circle
function OverlapShape({
  members,
  hex,
  layout,
  clipId,
}: {
  members: number[];
  hex: string;
  layout: VennLayout;
  clipId: (i: number) => string;
}) {
  const [last, ...clippers] = [...members].reverse();
  const target = layout.circles[last];
  return clippers.reduce(
    (shape, i) => <g clipPath={`url(#${clipId(i)})`}>{shape}</g>,
    <circle className="paint-fill" cx={target.cx} cy={target.cy} r={target.r} fill={hex} />,
  );
}

interface LegendRow {
  key: string;
  hex: string;
  label: string;
  name: string;
}

function legendRows(layout: VennLayout): LegendRow[] {
  const pairs = layout.overlaps.map((overlap) => ({ key: overlap.label, hex: overlap.hex, label: overlap.label, name: overlap.name }));
  if (!layout.center) return pairs;
  const middle = { key: "center", hex: layout.center.hex, label: `Middle: All ${layout.circles.length} Colors`, name: layout.center.name };
  return layout.circles.length <= MAX_LISTED_PETALS ? [middle, ...pairs] : [middle];
}

function VennLegend({ layout }: { layout: VennLayout }) {
  const rows = legendRows(layout);
  if (!rows.length) return null;
  return (
    <ul className="mx-auto mt-2 grid max-w-[400px] gap-1.5">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-2 rounded-full border-2 border-line bg-bg py-1 pl-1 pr-3 text-[14px]">
          <span className="h-7 w-7 flex-none rounded-full border-2 border-black/10" style={{ background: row.hex }} />
          <span className="min-w-0 flex-1 truncate text-sub">{row.label}</span>
          <span className="flex-none font-extrabold">{row.name}</span>
        </li>
      ))}
    </ul>
  );
}
