"use client";

import { useId, useMemo, type Ref } from "react";
import type { MixModeId } from "@/lib/mix-modes";
import { vennLayout, VENN_MAX_CIRCLES, type VennEntry } from "@/lib/venn";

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

function overlapNote(hiddenCount: number): string {
  if (!hiddenCount) return "";
  return `Showing Your ${VENN_MAX_CIRCLES} Biggest Colors. ${hiddenCount} More ${hiddenCount === 1 ? "Is" : "Are"} In The Mix Below.`;
}

export function VennCircles({ entries, mode, ref }: VennCirclesProps) {
  const idPrefix = useId().replace(/:/g, "");
  const layout = useMemo(() => vennLayout(entries, mode), [entries, mode]);
  const clipId = (i: number) => `${idPrefix}-venn-${i}`;
  const isEmpty = layout.circles.length === 0;
  const note = overlapNote(layout.hiddenCount);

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
        </svg>
      </div>
      <VennLegend layout={layout} />
      {note && <p className="mt-1 text-center text-[13px] text-sub">{note}</p>}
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
  layout: ReturnType<typeof vennLayout>;
  clipId: (i: number) => string;
}) {
  const [last, ...clippers] = [...members].reverse();
  const target = layout.circles[last];
  return clippers.reduce(
    (shape, i) => <g clipPath={`url(#${clipId(i)})`}>{shape}</g>,
    <circle className="paint-fill" cx={target.cx} cy={target.cy} r={target.r} fill={hex} />,
  );
}

function VennLegend({ layout }: { layout: ReturnType<typeof vennLayout> }) {
  if (!layout.overlaps.length) return null;
  return (
    <ul className="mx-auto mt-2 grid max-w-[400px] gap-1.5">
      {layout.overlaps.map((overlap) => (
        <li key={overlap.label} className="flex items-center gap-2 rounded-full border-2 border-line bg-bg py-1 pl-1 pr-3 text-[14px]">
          <span className="h-7 w-7 flex-none rounded-full border-2 border-black/10" style={{ background: overlap.hex }} />
          <span className="min-w-0 flex-1 truncate text-sub">{overlap.label}</span>
          <span className="flex-none font-extrabold">{overlap.name}</span>
        </li>
      ))}
    </ul>
  );
}
