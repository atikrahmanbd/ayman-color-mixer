export type VesselId = "flask" | "beaker" | "round" | "bowl" | "circles";

export interface Vessel {
  id: VesselId;
  // Circles Is Not Glassware: It Shows Each Color As Its Own Circle, Overlapping Where They Mix
  isCircles?: boolean;
  label: string;
  noun: string;
  outline: string;
  inner: string;
  highlight: string;
  rim?: { x: number; y: number; width: number; height: number };
  marks: { x1: number; x2: number; y: number }[];
  liquidBottom: number;
  liquidTop: number;
}

const circlePath = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`;
const CIRCLES_ICON = [circlePath(150, 112, 78), circlePath(106, 196, 78), circlePath(194, 196, 78)].join(" ");

// All Shapes Share One 300 x 320 Canvas So Any Vessel Can Swap In Without Moving The Layout
export const VESSELS: Vessel[] = [
  {
    id: "flask",
    label: "Flask",
    noun: "Flask",
    outline: "M130 34 V118 L52 262 Q44 287 70 289 H230 Q256 287 248 262 L170 118 V34",
    inner: "M136 34 V120 L59 262 Q53 281 72 282 H228 Q247 281 241 262 L164 120 V34 Z",
    highlight: "M126 140 L76 236",
    rim: { x: 120, y: 22, width: 60, height: 14 },
    marks: [
      { x1: 184, x2: 202, y: 248 },
      { x1: 176, x2: 192, y: 218 },
      { x1: 168, x2: 184, y: 188 },
    ],
    liquidBottom: 282,
    liquidTop: 138,
  },
  {
    id: "beaker",
    label: "Beaker",
    noun: "Beaker",
    outline: "M54 34 Q68 36 70 54 V266 Q70 286 90 286 H210 Q230 286 230 266 V42 Q230 34 240 34",
    inner: "M76 50 V266 Q76 280 92 280 H208 Q224 280 224 266 V40 H76 Z",
    highlight: "M92 80 V240",
    marks: [
      { x1: 186, x2: 214, y: 240 },
      { x1: 196, x2: 214, y: 210 },
      { x1: 186, x2: 214, y: 180 },
      { x1: 196, x2: 214, y: 150 },
      { x1: 186, x2: 214, y: 120 },
    ],
    liquidBottom: 280,
    liquidTop: 76,
  },
  {
    id: "round",
    label: "Round",
    noun: "Flask",
    outline: "M132 34 V132 A75 75 0 1 0 168 132 V34",
    inner: "M137 34 V136 A70 70 0 1 0 163 136 V34 Z",
    highlight: "M100 178 Q90 206 102 236",
    rim: { x: 122, y: 22, width: 56, height: 14 },
    marks: [
      { x1: 170, x2: 186, y: 200 },
      { x1: 172, x2: 192, y: 230 },
    ],
    liquidBottom: 275,
    liquidTop: 152,
  },
  {
    id: "bowl",
    label: "Bowl",
    noun: "Bowl",
    outline: "M22 120 H278 Q278 270 150 272 Q22 270 22 120",
    inner: "M34 126 H266 Q264 262 150 264 Q36 262 34 126 Z",
    highlight: "M54 150 Q60 212 108 242",
    marks: [],
    liquidBottom: 264,
    liquidTop: 134,
  },
  {
    id: "circles",
    isCircles: true,
    label: "Circles",
    noun: "Mix",
    outline: CIRCLES_ICON,
    inner: CIRCLES_ICON,
    highlight: "",
    marks: [],
    liquidBottom: 0,
    liquidTop: 0,
  },
];

export const DEFAULT_VESSEL: VesselId = "flask";

export const VESSEL_BY_ID = Object.fromEntries(VESSELS.map((vessel) => [vessel.id, vessel])) as Record<VesselId, Vessel>;

export const isVesselId = (value: unknown): value is VesselId => typeof value === "string" && value in VESSEL_BY_ID;

export function liquidLevel(vessel: Vessel, drops: number): number {
  if (!drops) return vessel.liquidBottom + 14;
  const fill = Math.min(1, 0.28 + drops * 0.07);
  return vessel.liquidBottom - fill * (vessel.liquidBottom - vessel.liquidTop);
}
