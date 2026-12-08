"use client";

import { useMemo, useState, type ChangeEvent, type MouseEvent } from "react";
import { describeColor, FAMILIES, PAINTS, PRIMARY_SETS, type Paint } from "@/lib/colors";

interface PaintPickerProps {
  counts: Record<string, number>;
  onAdd: (name: string) => void;
}

interface PaintSection {
  key: string;
  title: string;
  blurb?: string;
  showCount: boolean;
  paints: Paint[];
}

type TabId = "all" | "prim" | (typeof FAMILIES)[number]["id"];

const TABS: { id: TabId; title: string; swatch: string | null }[] = [
  { id: "all", title: "All Colors", swatch: null },
  { id: "prim", title: "Primaries", swatch: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)" },
  ...FAMILIES.map((family) => ({ id: family.id, title: family.title, swatch: family.swatch })),
];

const SEARCH_TEXT = new Map(PAINTS.map((paint) => [paint.name, `${paint.name} ${paint.family ?? ""} ${describeColor(paint.hex)}`.toLowerCase()]));

const normalizeQuery = (raw: string) => raw.trim().toLowerCase().replace(/grey/g, "gray");

function buildSections(tab: TabId, query: string): PaintSection[] {
  const matches = (paint: Paint) => !query || (SEARCH_TEXT.get(paint.name) ?? "").includes(query);
  const sections: PaintSection[] = [];
  if (tab === "all" || tab === "prim") {
    for (const set of PRIMARY_SETS) {
      const paints = PAINTS.filter((paint) => paint.group === set.id && matches(paint));
      if (paints.length) sections.push({ key: set.id, title: set.title, blurb: set.blurb, showCount: false, paints });
    }
  }
  for (const family of FAMILIES) {
    if (tab !== "all" && tab !== family.id) continue;
    const paints = PAINTS.filter((paint) => paint.family === family.id && matches(paint)).sort((a, b) => b.L - a.L);
    if (paints.length) sections.push({ key: family.id, title: family.title, showCount: true, paints });
  }
  return sections;
}

function PaintPot({ paint, count, onAdd }: { paint: Paint; count: number; onAdd: (name: string) => void }) {
  const textTone = paint.L > 0.68 ? "text-[#1a1726]" : "text-white";
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    button.classList.remove("pot-pop");
    void button.offsetWidth;
    button.classList.add("pot-pop");
    onAdd(paint.name);
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Add ${paint.name}`}
      style={{ background: paint.hex }}
      className={`relative flex min-h-[92px] flex-col justify-end rounded-[22px] p-2.5 pb-3 text-left font-display text-base font-semibold leading-[1.15] shadow-[inset_0_-6px_0_rgba(0,0,0,.14),0_0_0_2px_var(--line)] sm:min-h-[100px] sm:text-[17px] ${textTone}`}
    >
      {count > 0 && (
        <span className="absolute left-2 top-2 grid h-[30px] min-w-[30px] place-items-center rounded-full bg-[#1a1726] px-2 font-display text-[15px] font-bold text-white">
          {count}
        </span>
      )}
      <span className="absolute right-2 top-2 grid h-[30px] w-[30px] place-items-center rounded-full bg-white/85 font-display text-xl font-bold leading-none text-[#1a1726]">
        +
      </span>
      {paint.name}
    </button>
  );
}

export function PaintPicker({ counts, onAdd }: PaintPickerProps) {
  const [tab, setTab] = useState<TabId>("all");
  const [rawQuery, setRawQuery] = useState("");
  const query = normalizeQuery(rawQuery);
  const sections = useMemo(() => buildSections(tab, query), [tab, query]);

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => {
    setRawQuery(event.target.value);
    if (event.target.value) setTab("all");
  };

  return (
    <section aria-label="Paint Pots">
      <h2 className="mb-2 mt-1 font-display text-[22px] font-semibold">Pick A Color By Its Name</h2>
      <input
        type="search"
        value={rawQuery}
        onChange={handleSearch}
        placeholder="Find A Color, Like Sky or Banana"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Find A Color"
        className="min-h-14 w-full rounded-full border-2 border-line bg-soft px-[22px] font-body text-lg font-bold text-ink placeholder:text-sub/80"
      />
      <div role="toolbar" aria-label="Color Families" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1.5 pt-3 sm:mx-0 sm:flex-wrap sm:px-0.5">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className="flex min-h-12 flex-none items-center gap-2 rounded-full border-2 border-line bg-bg px-4 font-display text-base font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
          >
            {entry.swatch && <i className="block h-4 w-4 rounded-full" style={{ background: entry.swatch }} />}
            {entry.title}
          </button>
        ))}
      </div>
      {sections.length === 0 && (
        <div className="py-5 font-bold text-sub">No Color Called “{rawQuery.trim()}”. Try Another Word, Like Blue or Berry.</div>
      )}
      {sections.map((section) => (
        <div key={section.key}>
          <h3 className="mb-1 mt-5 font-display text-xl font-semibold">
            {section.title} {section.showCount && <span className="text-[15px] text-sub">{section.paints.length}</span>}
          </h3>
          {section.blurb && <p className="mb-2.5 text-[15px] text-sub">{section.blurb}</p>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))] sm:gap-2.5">
            {section.paints.map((paint) => (
              <PaintPot key={paint.name} paint={paint} count={counts[paint.name] ?? 0} onAdd={onAdd} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
