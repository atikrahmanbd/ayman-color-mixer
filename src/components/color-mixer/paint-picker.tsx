"use client";

import { useMemo, useState, type ChangeEvent, type MouseEvent } from "react";
import { MagnifyingGlassIcon, PlusIcon, SpeakerHighIcon } from "@phosphor-icons/react";
import { describeColor, FAMILIES, PAINTS, PRIMARY_SETS, type Paint } from "@/lib/colors";

interface PaintPickerProps {
  counts: Record<string, number>;
  onAdd: (name: string) => void;
  onHear: (name: string) => void;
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

function restartAnimation(element: Element | null, className: string) {
  if (!element) return;
  element.classList.remove(className);
  void element.getBoundingClientRect();
  element.classList.add(className);
}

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

function PaintTile({ paint, count, onAdd, onHear }: { paint: Paint; count: number; onAdd: (name: string) => void; onHear: (name: string) => void }) {
  const handleAdd = (event: MouseEvent<HTMLButtonElement>) => {
    restartAnimation(event.currentTarget.parentElement, "pot-pop");
    onAdd(paint.name);
  };
  const handleHear = () => onHear(paint.name);
  return (
    <div className="relative rounded-[22px] border-2 border-line bg-bg p-1.5 shadow-[0_2px_0_var(--line)]">
      <button type="button" onClick={handleAdd} aria-label={`Add ${paint.name}`} className="block w-full rounded-[16px] text-left">
        <span
          className="relative block h-[72px] rounded-[16px] shadow-[inset_0_-10px_18px_rgba(0,0,0,.12),inset_0_8px_14px_rgba(255,255,255,.28),inset_0_0_0_1px_rgba(0,0,0,.06)] sm:h-20"
          style={{ background: paint.hex }}
        >
          {count > 0 && (
            <span className="absolute left-1.5 top-1.5 grid h-7 min-w-7 place-items-center rounded-full bg-[#1a1726] px-2 font-display text-sm font-semibold text-white">
              {count}
            </span>
          )}
          <span className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#1a1726]">
            <PlusIcon size={16} weight="bold" />
          </span>
        </span>
        <span className="flex min-h-12 items-center px-1.5 pr-11 pt-1 font-display text-[16px] font-medium leading-tight">{paint.name}</span>
      </button>
      <button
        type="button"
        onClick={handleHear}
        aria-label={`Hear ${paint.name}`}
        className="absolute bottom-2 right-2 grid h-10 w-10 place-items-center rounded-full bg-soft text-sub transition active:scale-90"
      >
        <SpeakerHighIcon size={20} weight="fill" />
      </button>
    </div>
  );
}

export function PaintPicker({ counts, onAdd, onHear }: PaintPickerProps) {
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
      <div className="relative">
        <MagnifyingGlassIcon size={22} weight="bold" className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-sub" />
        <input
        type="search"
        value={rawQuery}
        onChange={handleSearch}
        placeholder="Find A Color, Like Sky or Banana"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Find A Color"
        className="min-h-14 w-full rounded-full border-2 border-line bg-soft pl-13 pr-[22px] font-body text-lg font-bold text-ink placeholder:text-sub/80"
      />
      </div>
      <div role="toolbar" aria-label="Color Families" className="flex flex-wrap gap-2 pb-1.5 pt-3">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className="flex min-h-11 flex-none items-center gap-2 rounded-full border-2 border-line bg-bg px-4 font-display text-base font-medium transition active:scale-95 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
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
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {section.paints.map((paint) => (
              <PaintTile key={paint.name} paint={paint} count={counts[paint.name] ?? 0} onAdd={onAdd} onHear={onHear} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
