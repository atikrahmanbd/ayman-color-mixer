import { deltaE2000, hexToLch, hexToRgb, toCielab, type Lch, type Triple } from "./color-math";
import { XKCD_SOURCE } from "./xkcd-colors";

export type PrimaryGroup = "rgb" | "cmyk" | "paint";
export type Family = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "brown" | "neutral";

export interface Paint extends Lch {
  name: string;
  hex: string;
  group: PrimaryGroup | null;
  family: Family | null;
}

export interface PrimarySet {
  id: PrimaryGroup;
  title: string;
  blurb: string;
}

const PRIMARY_SOURCE: [PrimaryGroup, string, string, string][] = [
  ["rgb", "Light Colors (RGB)", "Screens Make Every Color From These Three Lights.", "Red:ff0000;Bright Green:00ff00;Blue:0000ff"],
  ["cmyk", "Printer Colors (CMYK)", "Printers Mix These Four Inks.", "Cyan:00ffff;Magenta:ff00ff;Yellow:ffff00;Black:000000"],
  ["paint", "Painter Colors", "Classic Paints From An Art Box.", "Paint Red:d7263d;Paint Yellow:ffcf1a;Paint Blue:1f4fbf;White:ffffff"],
];

const NAMED_SOURCE = `Alice Blue:f0f8ff;Antique White:faebd7;Aquamarine:7fffd4;Azure:f0ffff;Beige:f5f5dc;Bisque:ffe4c4;Blanched Almond:ffebcd;Blue Violet:8a2be2;Brown:a52a2a;Burlywood:deb887;Cadet Blue:5f9ea0;Chartreuse:7fff00;Chocolate:d2691e;Coral:ff7f50;Cornflower Blue:6495ed;Cornsilk:fff8dc;Crimson:dc143c;Dark Blue:00008b;Dark Cyan:008b8b;Dark Goldenrod:b8860b;Dark Gray:a9a9a9;Dark Green:006400;Dark Khaki:bdb76b;Dark Magenta:8b008b;Dark Olive Green:556b2f;Dark Orange:ff8c00;Dark Orchid:9932cc;Dark Red:8b0000;Dark Salmon:e9967a;Dark Sea Green:8fbc8f;Dark Slate Blue:483d8b;Dark Slate Gray:2f4f4f;Dark Turquoise:00ced1;Dark Violet:9400d3;Deep Pink:ff1493;Deep Sky Blue:00bfff;Dim Gray:696969;Dodger Blue:1e90ff;Firebrick:b22222;Floral White:fffaf0;Forest Green:228b22;Gainsboro:dcdcdc;Ghost White:f8f8ff;Gold:ffd700;Goldenrod:daa520;Gray:808080;Green:008000;Green Yellow:adff2f;Honeydew:f0fff0;Hot Pink:ff69b4;Indian Red:cd5c5c;Indigo:4b0082;Ivory:fffff0;Khaki:f0e68c;Lavender:e6e6fa;Lavender Blush:fff0f5;Lawn Green:7cfc00;Lemon Chiffon:fffacd;Light Blue:add8e6;Light Coral:f08080;Light Cyan:e0ffff;Light Goldenrod:fafad2;Light Gray:d3d3d3;Light Green:90ee90;Light Pink:ffb6c1;Light Salmon:ffa07a;Light Sea Green:20b2aa;Light Sky Blue:87cefa;Light Slate Gray:778899;Light Steel Blue:b0c4de;Light Yellow:ffffe0;Lime Green:32cd32;Linen:faf0e6;Maroon:800000;Medium Aquamarine:66cdaa;Medium Blue:0000cd;Medium Orchid:ba55d3;Medium Purple:9370db;Medium Sea Green:3cb371;Medium Slate Blue:7b68ee;Medium Spring Green:00fa9a;Medium Turquoise:48d1cc;Medium Violet Red:c71585;Midnight Blue:191970;Mint Cream:f5fffa;Misty Rose:ffe4e1;Moccasin:ffe4b5;Navajo White:ffdead;Navy:000080;Old Lace:fdf5e6;Olive:808000;Olive Drab:6b8e23;Orange:ffa500;Orange Red:ff4500;Orchid:da70d6;Pale Goldenrod:eee8aa;Pale Green:98fb98;Pale Turquoise:afeeee;Pale Violet Red:db7093;Papaya Whip:ffefd5;Peach Puff:ffdab9;Peru:cd853f;Pink:ffc0cb;Plum:dda0dd;Powder Blue:b0e0e6;Purple:800080;Rebecca Purple:663399;Rosy Brown:bc8f8f;Royal Blue:4169e1;Saddle Brown:8b4513;Salmon:fa8072;Sandy Brown:f4a460;Sea Green:2e8b57;Seashell:fff5ee;Sienna:a0522d;Silver:c0c0c0;Sky Blue:87ceeb;Slate Blue:6a5acd;Slate Gray:708090;Snow:fffafa;Spring Green:00ff7f;Steel Blue:4682b4;Tan:d2b48c;Teal:008080;Thistle:d8bfd8;Tomato:ff6347;Turquoise:40e0d0;Violet:ee82ee;Wheat:f5deb3;White Smoke:f5f5f5;Yellow Green:9acd32;
Strawberry:fc5a8d;Cherry:de3163;Ruby:e0115f;Ketchup:c8102e;Fire Truck:ce2029;Watermelon:fd4659;Raspberry:e30b5c;Rose:ff007f;Bubblegum:ffc1cc;Cotton Candy:ffbcd9;Flamingo:fc8eac;Blush:de5d83;Peach:ffcba4;Apricot:fbceb1;Melon:fdbcb4;Grapefruit:fd5956;Sunset:fd5e53;Lava:cf1020;Brick:cb4154;Rust:b7410e;Tangerine:f28500;Pumpkin:ff7518;Carrot:ed9121;Mango:ff8243;Marigold:eaa221;Sunflower:ffda03;Banana:ffe135;Lemon:fff44f;Butter:fff48d;Mustard:ffdb58;Honey:eba937;School Bus:ffd800;Sunshine:fffd37;Canary:ffef00;Daffodil:ffff31;Corn:fbec5d;Straw:e4d96f;Golden Yellow:ffdf00;Caramel:af6f09;Cinnamon:b4570f;Toffee:8b5a2b;Cocoa:875f42;Mud:70543e;Coffee:6f4e37;Hazelnut:a67b5b;Peanut Butter:c99b6d;Sand:c2b280;Desert:c19a6b;Camel:c69f59;Chestnut:954535;Mahogany:c04000;Walnut:773f1a;Copper:b87333;Bronze:cd7f32;
Mint:98ff98;Pistachio:93c572;Kiwi:8ee53f;Key Lime:bfff00;Apple Green:8db600;Grass:3f9b0b;Leaf:5ca904;Jungle:29ab87;Emerald:50c878;Jade:00a86b;Pine:01796f;Shamrock:009e60;Frog:58bc08;Pickle:597d35;Moss:8a9a5b;Sage:9caf88;Avocado:568203;Broccoli:4b7f2a;Pea:a4bf20;Seafoam:71eeb8;
Baby Blue:89cff0;Ocean:006994;Swimming Pool:0abab5;Robin Egg:00cccc;Denim:1560bd;Sapphire:0f52ba;Cobalt:0047ab;Ultramarine:120a8f;Blueberry:4f86f7;Ice:a5f2f3;Electric Blue:7df9ff;Lagoon:017987;Peacock:33a1c9;Night Sky:0c1446;Storm:4f666a;Cloudy Sky:a3c1da;Raincoat Blue:2e86de;Whale:3b5b7a;
Lilac:c8a2c8;Lavender Purple:967bb6;Grape:6f2da8;Eggplant:614051;Amethyst:9966cc;Mauve:e0b0ff;Wisteria:c9a0dc;Royal Purple:7851a9;Berry:990f4b;Jam:8e1f4a;Unicorn:d9a6f2;Galaxy:2a1b5e;Violet Flower:8f00ff;
Cream:fffdd0;Vanilla:f3e5ab;Milk:fdfff5;Pearl:eae0c8;Coconut:fff8ef;Cloud:f0f2f5;Charcoal:36454f;Ash:b2beb5;Smoke:738276;Pebble:b7b5ab;Stone:8d8d85;Pencil Lead:5c5e61;Elephant:8e8a86;Mouse:9e9389;Ink:1b1b2f;Coal:2b2b2b`;

export const PRIMARY_SETS: PrimarySet[] = PRIMARY_SOURCE.map(([id, title, blurb]) => ({ id, title, blurb }));

export const FAMILIES: { id: Family; title: string; swatch: string }[] = [
  { id: "red", title: "Reds", swatch: "#e0115f" },
  { id: "orange", title: "Oranges", swatch: "#ff8c00" },
  { id: "yellow", title: "Yellows", swatch: "#ffe135" },
  { id: "green", title: "Greens", swatch: "#3cb371" },
  { id: "blue", title: "Blues", swatch: "#1e90ff" },
  { id: "purple", title: "Purples", swatch: "#9966cc" },
  { id: "pink", title: "Pinks", swatch: "#ff69b4" },
  { id: "brown", title: "Browns", swatch: "#8b5a2b" },
  { id: "neutral", title: "Whites, Grays and Blacks", swatch: "#9a9a9a" },
];

function classifyFamily({ L, C, H }: Lch): Family {
  if (C < 0.035) return "neutral";
  if (H >= 30 && H < 95 && L < 0.66 && C < 0.16) return "brown";
  if (H >= 40 && H < 90 && C < 0.09 && L < 0.86) return "brown";
  if (H < 40 || H >= 345) return L > 0.76 ? "pink" : "red";
  if (H < 75) return L > 0.86 && C < 0.1 ? "pink" : "orange";
  if (H < 118) return "yellow";
  if (H < 175) return "green";
  if (H < 290) return "blue";
  return L > 0.74 && H > 315 ? "pink" : "purple";
}

function buildPaint(name: string, hexDigits: string, group: PrimaryGroup | null): Paint {
  const hex = "#" + hexDigits;
  const lch = hexToLch(hex);
  return { name, hex, group, family: group ? null : classifyFamily(lch), ...lch };
}

const parsePairs = (source: string) => source.replace(/\n/g, "").split(";").map((pair) => pair.split(":") as [string, string]);

export const PAINTS: Paint[] = [
  ...PRIMARY_SOURCE.flatMap(([group, , , source]) => parsePairs(source).map(([name, hex]) => buildPaint(name, hex, group))),
  ...parsePairs(NAMED_SOURCE).map(([name, hex]) => buildPaint(name, hex, null)),
];

export const PAINT_BY_NAME: Record<string, Paint> = Object.fromEntries(PAINTS.map((paint) => [paint.name, paint]));

// Screen Light and Printer Ink Results Should Not Be Named After Art-Box Paints
export const isArtBoxPaint = (paint: Paint) => paint.name.startsWith("Paint ");

const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

// A Name Only Fits If A Child Would Call It The Same Kind of Color: Close In Lightness, Gray For Gray,
// About As Vivid, and Within 20 Degrees of Hue For Anything With Color, Even Soft Colors. Plain Distance Alone Once
// Named A Blue "Slate Gray" and A Dark Reddish Brown "Eggplant"
export const NAME_LIGHTNESS_WINDOW = 0.08;
export const NAME_HUE_WINDOW = 20;
export const NAME_CHROMA_WINDOW = 0.06;

export function fitsName(color: Lch, paint: Paint): boolean {
  if (Math.abs(color.L - paint.L) > NAME_LIGHTNESS_WINDOW) return false;
  if (Math.abs(color.C - paint.C) > NAME_CHROMA_WINDOW) return false;
  if (color.C < 0.035) return paint.C <= 0.07;
  if (paint.C < 0.035) return color.C < 0.05;
  return hueGap(color.H, paint.H) <= NAME_HUE_WINDOW;
}

export function nearestPaints(hex: string, skip: (paint: Paint) => boolean = () => false): { paint: Paint; distance: number }[] {
  const [L, a, b] = hexToLch(hex).lab;
  return PAINTS.filter((paint) => !skip(paint))
    .map((paint) => ({ paint, distance: Math.hypot(paint.lab[0] - L, paint.lab[1] - a, paint.lab[2] - b) }))
    .sort((x, y) => x.distance - y.distance);
}

export interface ColorName {
  name: string;
  listed: Paint | null;
  alsoLike: string[];
}

interface NamedColor extends Paint {
  cielab: Triple;
}

// Mixes Are Named From The XKCD Color Survey, Because Those Names Came From People Naming Colors They Saw,
// and The Closest Name Is Found With CIEDE2000, The Standard Measure of How Different Colors Look
const COLOR_NAMES: NamedColor[] = parsePairs(XKCD_SOURCE).map(([name, hexDigits]) => ({
  ...buildPaint(name, hexDigits, null),
  cielab: toCielab(hexToRgb("#" + hexDigits)),
}));

export function nameColor(hex: string, skip?: (paint: Paint) => boolean): ColorName {
  const color = hexToLch(hex);
  const lab = toCielab(hexToRgb(hex));
  const fitting = COLOR_NAMES.filter((named) => !skip?.(named) && fitsName(color, named))
    .map((named) => ({ named, distance: deltaE2000(lab, named.cielab) }))
    .sort((x, y) => x.distance - y.distance);
  const listed = fitting[0]?.named ?? null;
  const alsoLike = fitting
    .slice(1)
    .filter((entry) => entry.named.hex !== listed?.hex)
    .slice(0, 2)
    .map((entry) => entry.named.name);
  return { name: listed?.name ?? plainColorName(hex), listed, alsoLike };
}

const HUE_WORDS: [number, string][] = [
  [10, "pink-red"], [28, "red"], [48, "orange-red"], [62, "orange"], [85, "golden"], [105, "yellow"],
  [124, "yellow-green"], [145, "green"], [170, "sea green"], [195, "blue-green"], [225, "sky blue"],
  [262, "blue"], [285, "violet"], [310, "purple"], [335, "magenta"], [355, "pink"],
];

export const titleCase = (text: string) => text.replace(/(^|[\s-])([a-z])/g, (_, gap: string, letter: string) => gap + letter.toUpperCase());

export function describeColor(hex: string): string {
  const { L, C, H } = hexToLch(hex);
  let hue: string;
  if (C < 0.035) hue = L > 0.93 ? "white" : L < 0.22 ? "black" : "gray";
  else if (H >= 30 && H < 95 && L < 0.62 && C < 0.16) hue = "brown";
  else {
    let best = HUE_WORDS[0];
    let bestDistance = 999;
    for (const entry of HUE_WORDS) {
      const d = Math.min(Math.abs(H - entry[0]), 360 - Math.abs(H - entry[0]));
      if (d < bestDistance) {
        bestDistance = d;
        best = entry;
      }
    }
    hue = best[1];
  }
  const modifiers: string[] = [];
  if (hue !== "white" && hue !== "black") {
    if (L > 0.88) modifiers.push("very light");
    else if (L > 0.75) modifiers.push("light");
    else if (L < 0.32) modifiers.push("very dark");
    else if (L < 0.48) modifiers.push("dark");
  }
  if (C >= 0.035) {
    if (C < 0.07) modifiers.push("soft");
    else if (C > 0.19) modifiers.push("bright");
  }
  const phrase = [...modifiers, hue].join(" ");
  return titleCase((/^[aeiou]/.test(phrase) ? "an " : "a ") + phrase);
}

// When No Name In The List Fits, Call The Color What It Is ("Very Dark Yellow-Green") Rather Than
// Borrow A Wrong One
export function plainColorName(hex: string): string {
  return describeColor(hex).replace(/^An? /, "");
}
