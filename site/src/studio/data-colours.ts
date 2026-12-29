import { contrast, ensure, fromOklch, parseRgb, toOklch } from "../../docs-kit/studio/colour.js";

import type { CheckRow } from "../../docs-kit/plugin.js";
import type { Harmony, Scheme } from "./types.ts";

type Lab = [number, number, number];
type Vision = "normal" | "protan" | "deutan" | "tritan";
type Nudge = [lightness: number, chroma: number, hue: number];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

export const HARMONIES: { id: Harmony; label: string }[] = [
  { id: "wheel", label: "Full wheel" },
  { id: "analogous", label: "Neighbours" },
  { id: "split", label: "Split" },
  { id: "triad", label: "Triad" },
  { id: "duo", label: "Opposites" },
  { id: "single", label: "One hue" },
];
const HUES: Record<Harmony, number[]> = {
  wheel: [0, 130, 225, 55, 270, 95, 180, 315],
  analogous: [0, 40, -35, 75, -65, 20, -15, 58],
  split: [0, 150, 210, 20, 170, 230, -20, 130],
  triad: [0, 120, 240, 25, 145, 265, -25, 95],
  duo: [0, 180, 18, 198, -18, 162, 36, 216],
  single: [0, 0, 0, 0, 0, 0, 0, 0],
};
const STEPS = [0, 0.11, -0.08, 0.05, 0.16, -0.13, 0.09, -0.04];
const RAMP = [0, 0.2, -0.13, 0.3, 0.1, -0.2, 0.25, -0.07];

export const VISIONS: { id: Vision; label: string; least: number; matrix?: number[] }[] = [
  { id: "normal", label: "Typical vision", least: 15 },
  {
    id: "protan",
    label: "No red cones",
    least: 8,
    matrix: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  },
  {
    id: "deutan",
    label: "No green cones",
    least: 8,
    matrix: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  },
  {
    id: "tritan",
    label: "No blue cones",
    least: 8,
    matrix: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  },
];

function labOf(r: number, g: number, b: number): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const channels = (colour: string) => (parseRgb(colour) ?? [0, 0, 0]).map(toLinear);

const seen = new Map<string, Lab[]>();
function views(colour: string): Lab[] {
  let found = seen.get(colour);
  if (found) return found;
  const [r, g, b] = channels(colour);
  found = VISIONS.map(({ matrix: m }) =>
    m ? labOf(...([0, 3, 6].map((i) => clamp(m[i] * r + m[i + 1] * g + m[i + 2] * b, 0, 1)) as Lab)) : labOf(r, g, b),
  );
  if (seen.size > 6000) seen.clear();
  seen.set(colour, found);
  return found;
}

export const against = (colour: string, card: string): number => contrast(colour, card) ?? 0;
const difference = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;

export function apart(a: string, b: string): { gap: number; vision: Vision; distance: number } {
  const [x, y] = [views(a), views(b)];
  let gap = Infinity;
  let vision: Vision = "normal";
  let distance = 0;
  VISIONS.forEach(({ id, least }, i) => {
    const d = difference(x[i], y[i]);
    if (d / least < gap) {
      gap = d / least;
      vision = id;
      distance = d;
    }
  });
  return { gap, vision, distance };
}

export function distances(a: string, b: string): Record<Vision, number> {
  const [x, y] = [views(a), views(b)];
  return Object.fromEntries(VISIONS.map(({ id }, i) => [id, difference(x[i], y[i])])) as Record<Vision, number>;
}

export function simulate(colour: string, vision: Vision): string {
  const matrix = VISIONS.find(({ id }) => id === vision)?.matrix;
  if (!matrix) return colour;
  const [r, g, b] = channels(colour);
  const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  return `#${[0, 3, 6]
    .map((i) =>
      Math.round(gamma(clamp(matrix[i] * r + matrix[i + 1] * g + matrix[i + 2] * b, 0, 1)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const NUDGES: Nudge[] = [0.03, 0.06, 0.1, 0.15, 0.2]
  .flatMap((l) => [l, -l])
  .flatMap((l): Nudge[] => [
    [l, 0, 0],
    [l, 0.03, 0],
    [l, -0.03, 0],
  ])
  .concat([12, -12, 24, -24].map((h): Nudge => [0, 0, h]));

const WIDE: Nudge[] = [0, 0.12, -0.12, 0.24, -0.24, 0.34].flatMap((l) => [0, 45, -45, 90, -90, 150].map((h): Nudge => [l, 0.02, h]));

function settle(colours: string[], card: string, nudges: Nudge[]): void {
  const gapAt = (i: number, colour: string) =>
    Math.min(i > 0 ? apart(colour, colours[i - 1]).gap : Infinity, i < colours.length - 1 ? apart(colour, colours[i + 1]).gap : Infinity);
  for (let round = 0; round < 60; round += 1) {
    const at = colours.findIndex((colour, i) => i > 0 && apart(colours[i - 1], colour).gap < 1);
    if (at < 0) break;
    let best = { score: gapAt(at, colours[at]), i: at, colour: colours[at] };
    for (const i of [at, at - 1]) {
      if (i === 0) break;
      const [L, C, H] = toOklch(colours[i]);
      for (const [l, c, h] of nudges) {
        const colour = fromOklch([clamp(L + l, 0, 1), Math.max(0, C + c), H + h]);
        if (against(colour, card) < 3) continue;
        const score = Math.min(1.05, gapAt(i, colour)) - (Math.abs(l) + Math.abs(c) + Math.abs(h) / 400) * 0.1;
        if (score > best.score) best = { score, i, colour };
      }
    }
    if (best.colour === colours[best.i]) break;
    colours[best.i] = best.colour;
  }
}

export function separate(list: string[], card: string): string[] {
  const colours = list.map((colour) => ensure(colour, [card], 3));
  settle(colours, card, NUDGES);
  settle(colours, card, WIDE);
  return colours;
}

interface Recipe {
  brand: string;
  brandDark: string | null;
  harmony: Harmony;
  vivid: number;
  spread: number;
}

function cook({ brand, harmony, vivid, spread }: Omit<Recipe, "brandDark">, scheme: Scheme, card: string): string[] {
  const dark = scheme === "dark";
  const [L, C, H] = toOklch(brand);
  const middle = dark ? clamp(L, 0.68, 0.82) : clamp(L, 0.45, 0.6);
  const ladder = harmony === "single" ? RAMP : STEPS;
  return HUES[harmony].map((offset, i) => {
    const light = i === 0 ? middle : clamp(middle + ladder[i] * spread, dark ? 0.5 : 0.32, dark ? 0.92 : 0.7);
    return ensure(
      fromOklch([light, Math.max(harmony === "single" ? 0 : 0.03, C * vivid * (i > 4 ? 0.85 : 1)), (H + offset + 360) % 360]),
      [card],
      3,
    );
  });
}

export function generate({ brand, brandDark, harmony, vivid, spread }: Recipe, cards: Record<Scheme, string>) {
  const one = (scheme: Scheme) => {
    const source = scheme === "dark" && brandDark ? brandDark : brand;
    const [, C, H] = toOklch(source);
    const heat =
      scheme === "light"
        ? {
            "heat-low": fromOklch([0.94, Math.min(C, 0.03), H]),
            "heat-mid": fromOklch([0.67, C * 0.85, H]),
            "heat-high": fromOklch([0.33, C * 0.7, H]),
          }
        : {
            "heat-low": fromOklch([0.36, C * 0.55, H]),
            "heat-mid": fromOklch([0.66, C * 0.9, H]),
            "heat-high": fromOklch([0.92, C * 0.5, H]),
          };
    return { series: separate(cook({ brand: source, harmony, vivid, spread }, scheme, cards[scheme]), cards[scheme]), heat };
  };
  return { light: one("light"), dark: one("dark") };
}

export function audit(series: string[], card: string): Omit<CheckRow, "scheme">[] {
  if (![card, ...series].every(parseRgb)) return [];
  const lines = series.map((colour, i) => {
    const ratio = against(colour, card);
    return {
      kind: "line",
      label: `Series ${i + 1} on the card`,
      fg: `--charts-series-${i + 1}`,
      bg: "--vui-surface-elevated",
      min: 3,
      ratio,
      ok: ratio >= 2.995,
    };
  });
  const pairs = series.slice(1).map((colour, i) => {
    const { gap, vision, distance } = apart(series[i], colour);
    const { least, label } = VISIONS.find(({ id }) => id === vision)!;
    return {
      kind: "vision",
      label: `Series ${i + 1} and ${i + 2}`,
      fg: `--charts-series-${i + 2}`,
      bg: `--charts-series-${i + 1}`,
      min: least,
      ratio: distance,
      text: distance.toFixed(0),
      note: label,
      vision,
      ok: gap >= 0.995,
    };
  });
  return [...lines, ...pairs];
}
