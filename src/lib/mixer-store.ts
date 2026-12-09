import { useSyncExternalStore } from "react";
import { PAINT_BY_NAME } from "./colors";
import { DEFAULT_MIX_MODE, isMixModeId, type MixModeId } from "./mix-modes";
import { DEFAULT_VESSEL, isVesselId, type VesselId } from "./vessels";

export interface BowlItem {
  name: string;
  count: number;
}

export interface MixerState {
  items: BowlItem[];
  history: string[];
  isExample: boolean;
  dropTick: number;
  vessel: VesselId;
  mode: MixModeId;
}

const STORAGE_KEY = "ayman-mixer-v1";
const VESSEL_KEY = "ayman-mixer-vessel";
const MODE_KEY = "ayman-mixer-mode";
const HISTORY_LIMIT = 60;

const DEFAULT_STATE: MixerState = {
  items: [
    { name: "Magenta", count: 1 },
    { name: "Dodger Blue", count: 1 },
    { name: "Hot Pink", count: 1 },
  ],
  history: [],
  isExample: true,
  dropTick: 0,
  vessel: DEFAULT_VESSEL,
  mode: DEFAULT_MIX_MODE,
};

interface StoredShape {
  items?: { n: string; k: number }[];
  hist?: string[];
  example?: boolean;
}

function loadVessel(): VesselId {
  try {
    const stored = localStorage.getItem(VESSEL_KEY);
    return isVesselId(stored) ? stored : DEFAULT_VESSEL;
  } catch {
    return DEFAULT_VESSEL;
  }
}

function loadMode(): MixModeId {
  try {
    const stored = localStorage.getItem(MODE_KEY);
    return isMixModeId(stored) ? stored : DEFAULT_MIX_MODE;
  } catch {
    return DEFAULT_MIX_MODE;
  }
}

// Reads The Same Shape The Original Artifact Saved, So A Bowl Made There Carries Over
function loadState(): MixerState {
  const vessel = loadVessel();
  const mode = loadMode();
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as StoredShape | null;
    if (!stored || !Array.isArray(stored.items)) return { ...DEFAULT_STATE, vessel, mode };
    return {
      vessel,
      mode,
      items: stored.items.filter((item) => PAINT_BY_NAME[item.n]).map((item) => ({ name: item.n, count: item.k })),
      history: Array.isArray(stored.hist) ? stored.hist : [],
      isExample: Boolean(stored.example),
      dropTick: 0,
    };
  } catch {
    return { ...DEFAULT_STATE, vessel, mode };
  }
}

function saveState(next: MixerState) {
  const stored: StoredShape = {
    items: next.items.map((item) => ({ n: item.name, k: item.count })),
    hist: next.history,
    example: next.isExample,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    localStorage.setItem(VESSEL_KEY, next.vessel);
    localStorage.setItem(MODE_KEY, next.mode);
  } catch {
    // Private Browsing or A Full Quota Just Means The Bowl Is Not Remembered
  }
}

let state: MixerState | null = null;
const listeners = new Set<() => void>();

const current = () => (state ??= loadState());

function commit(next: MixerState) {
  state = next;
  saveState(next);
  listeners.forEach((listener) => listener());
}

const serializeItems = (items: BowlItem[]) => JSON.stringify(items.map((item) => ({ n: item.name, k: item.count })));

function withHistory(items: BowlItem[], extra: Partial<MixerState> = {}) {
  const prev = current();
  const history = [...prev.history, serializeItems(prev.items)].slice(-HISTORY_LIMIT);
  commit({ ...prev, items, history, isExample: false, ...extra });
}

export const mixerActions = {
  add(name: string) {
    const { items, dropTick } = current();
    const exists = items.some((item) => item.name === name);
    const nextItems = exists
      ? items.map((item) => (item.name === name ? { ...item, count: item.count + 1 } : item))
      : [...items, { name, count: 1 }];
    withHistory(nextItems, { dropTick: dropTick + 1 });
  },
  more(index: number) {
    withHistory(current().items.map((item, i) => (i === index ? { ...item, count: item.count + 1 } : item)));
  },
  less(index: number) {
    const nextItems = current()
      .items.map((item, i) => (i === index ? { ...item, count: item.count - 1 } : item))
      .filter((item) => item.count > 0);
    withHistory(nextItems);
  },
  remove(index: number) {
    withHistory(current().items.filter((_, i) => i !== index));
  },
  clear() {
    if (current().items.length) withHistory([]);
  },
  pickVessel(vessel: VesselId) {
    commit({ ...current(), vessel });
  },
  pickMode(mode: MixModeId) {
    commit({ ...current(), mode });
  },
  undo() {
    const prev = current();
    if (!prev.history.length) return;
    const restored = JSON.parse(prev.history[prev.history.length - 1]) as { n: string; k: number }[];
    commit({
      ...prev,
      items: restored.filter((item) => PAINT_BY_NAME[item.n]).map((item) => ({ name: item.n, count: item.k })),
      history: prev.history.slice(0, -1),
      isExample: false,
    });
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMixerState(): MixerState {
  return useSyncExternalStore(subscribe, current, () => DEFAULT_STATE);
}
