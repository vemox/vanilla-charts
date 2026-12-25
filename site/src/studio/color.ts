/** Color math for the picker, the palette generator, and the checks. */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
/** Lightness 0–1, chroma 0–0.4, hue in degrees. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const known = new Map<string, Rgba | null>();
let pixel: CanvasRenderingContext2D | null = null;

/** Any CSS color as sRGB. Null for text that is no color, and for `var()`, which only the page can resolve. */
export function parse(text: string): Rgba | null {
  const key = text.trim();
  const hit = known.get(key);
  if (hit !== undefined) return hit;
  let out: Rgba | null = null;
  if (key && !key.includes("var(") && CSS.supports("color", key)) {
    pixel ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    if (pixel) {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = key;
      pixel.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
      out = { r, g, b, a: Math.round((a / 255) * 100) / 100 };
    }
  }
  if (known.size > 2000) known.clear();
  known.set(key, out);
  return out;
}

const pair = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0");

/** `#rrggbb`, or `#rrggbbaa` when it is translucent. */
export function hex({ r, g, b, a }: Rgba): string {
  return `#${pair(r)}${pair(g)}${pair(b)}${a < 1 ? pair(a * 255) : ""}`;
}

/** `top` painted over an opaque `ground`. */
export function over(top: Rgba, ground: Rgba): Rgba {
  const mix = (a: number, b: number) => a * top.a + b * (1 - top.a);
  return { r: mix(top.r, ground.r), g: mix(top.g, ground.g), b: mix(top.b, ground.b), a: 1 };
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
type Triple = [number, number, number];
const linear = ({ r, g, b }: Rgba): Triple => [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)];

/** WCAG contrast of two opaque colors, 1–21. */
export function contrast(a: Rgba, b: Rgba): number {
  const light = (color: Rgba) => {
    const [r, g, bl] = linear(color);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function labOf([r, g, b]: Triple): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function linearOf(l: number, a: number, b: number): Triple {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
}

export function toOklch(color: Rgba): Oklch {
  const [l, a, b] = labOf(linear(color));
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** The nearest color a screen can show: chroma gives way, lightness and hue stay. */
export function fromOklch({ l, c, h }: Oklch): Rgba {
  const angle = (h * Math.PI) / 180;
  const at = (chroma: number) => linearOf(clamp(l, 0, 1), Math.cos(angle) * chroma, Math.sin(angle) * chroma);
  const fits = (rgb: Triple) => rgb.every((v) => v >= -1e-4 && v <= 1.0001);
  let rgb = at(c);
  if (!fits(rgb)) {
    let [lo, hi] = [0, c];
    for (let i = 0; i < 18; i++) {
      const middle = (lo + hi) / 2;
      if (fits(at(middle))) lo = middle;
      else hi = middle;
    }
    rgb = at(lo);
  }
  const [r, g, b] = rgb.map((v) => Math.round(toGamma(clamp(v, 0, 1)) * 255));
  return { r, g, b, a: 1 };
}

export type Vision = "normal" | "protan" | "deutan" | "tritan" | "gray";

/** Machado, Oliveira, and Fernandes (2009), full severity, on linear RGB. */
export const VISION: Record<Exclude<Vision, "normal">, readonly number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  gray: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};

/** How far two colors are apart for a reader, 0–100. Below 8 a line and its neighbor look alike. */
export function distance(a: Rgba, b: Rgba, vision: Vision = "normal"): number {
  const see = (color: Rgba): Triple => {
    const rgb = linear(color);
    if (vision === "normal") return labOf(rgb);
    const m = VISION[vision];
    const row = (i: number) => clamp(m[i] * rgb[0] + m[i + 1] * rgb[1] + m[i + 2] * rgb[2], 0, 1);
    return labOf([row(0), row(3), row(6)]);
  };
  const [p, q] = [see(a), see(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100;
}

/** The color with its lightness moved until it has `least` contrast on `ground`. */
export function readable(color: Rgba, ground: Rgba, least: number): Rgba {
  if (contrast(color, ground) >= least) return color;
  const base = toOklch(color);
  const up = toOklch(ground).l < 0.6;
  for (let step = 0.01; step < 1; step += 0.01) {
    const next = fromOklch({ ...base, l: base.l + (up ? step : -step) });
    if (contrast(next, ground) >= least) return next;
  }
  return up ? { r: 255, g: 255, b: 255, a: 1 } : { r: 0, g: 0, b: 0, a: 1 };
}

export type Harmony = "wheel" | "analogous" | "split" | "triad" | "duo" | "single";

export const HARMONIES: readonly (readonly [Harmony, string])[] = [
  ["wheel", "Full wheel"],
  ["analogous", "Neighbors"],
  ["split", "Split"],
  ["triad", "Triad"],
  ["duo", "Opposites"],
  ["single", "One hue"],
];

/** Offsets from the brand hue. Neighbors in the list are far apart where the harmony allows it. */
const HUES: Record<Harmony, readonly number[]> = {
  wheel: [0, 45, 90, 135, 180, 225, 270, 315],
  analogous: [0, 40, -35, 75, -65, 20, -15, 58],
  split: [0, 150, 210, 20, 170, 230, -20, 130],
  triad: [0, 120, 240, 25, 145, 265, -25, 95],
  duo: [0, 180, 18, 198, -18, 162, 36, 216],
  single: [0, 0, 0, 0, 0, 0, 0, 0],
};

/** Lightness steps around the brand color, so series also differ without their hue. */
const STEPS = [0, 0.11, -0.08, 0.05, 0.16, -0.13, 0.09, -0.04];
const RAMP = [0, 0.2, -0.13, 0.3, 0.1, -0.2, 0.25, -0.07];

export interface Recipe {
  brand: string;
  harmony: Harmony;
  /** Share of the brand color's chroma, 0–1.6. */
  vivid: number;
  /** How far the lightness steps reach, 0–1.5. */
  spread: number;
  /** Tint of card and text with the brand hue, 0–1. */
  tint: number;
}

/** Smallest distance that still counts, by kind of vision. */
export const LEAST: Record<Exclude<Vision, "gray">, number> = { normal: 15, protan: 8, deutan: 8, tritan: 8 };

/** Distance of two colors for the reader who has the hardest time with them. Below 1 is too close. */
export function apart(a: Rgba, b: Rgba): { gap: number; vision: keyof typeof LEAST } {
  let worst: { gap: number; vision: keyof typeof LEAST } = { gap: Infinity, vision: "normal" };
  for (const vision of Object.keys(LEAST) as (keyof typeof LEAST)[]) {
    const gap = distance(a, b, vision) / LEAST[vision];
    if (gap < worst.gap) worst = { gap, vision };
  }
  return worst;
}

/**
 * The order in which neighbors differ most, for all given sets at once. The first color
 * keeps its place, because it is the brand. Returns positions, such as `[0, 3, 1, …]`.
 */
export function arrange(...sets: readonly (readonly Rgba[])[]): number[] {
  const count = sets[0].length;
  const gaps = Array.from({ length: count }, (_, i) =>
    Array.from({ length: count }, (_, k) => Math.min(...sets.map((set) => (i === k ? Infinity : apart(set[i], set[k]).gap)))),
  );
  let best: number[] = [];
  let score = -1;
  const walk = (order: number[], least: number) => {
    if (least <= score) return;
    if (order.length === count) {
      best = order;
      score = least;
      return;
    }
    for (let next = 1; next < count; next++)
      if (!order.includes(next)) walk([...order, next], Math.min(least, gaps[order[order.length - 1]][next]));
  };
  walk([0], Infinity);
  return best;
}

/** One recipe for both schemes, with the series in the same order in both. */
export function generate(recipe: Recipe): Record<"dark" | "light", Record<string, string>> {
  const dark = cook(recipe, "dark");
  const light = cook(recipe, "light");
  const sorted = reorder(dark, light);
  return { dark: separate(sorted.dark), light: separate(sorted.light) };
}

const SERIES = Array.from({ length: 8 }, (_, i) => `series-${i + 1}`);

const NUDGES: readonly Oklch[] = [0.03, 0.06, 0.1, 0.15, 0.2]
  .flatMap((l) => [l, -l])
  .flatMap((l) => [{ l, c: 0, h: 0 }, { l, c: 0.03, h: 0 }, { l, c: -0.03, h: 0 }])
  .concat([12, -12, 24, -24].map((h) => ({ l: 0, c: 0, h })));

/**
 * Move series colors as little as needed until every neighbor can be told apart, and each
 * still has 3 : 1 on the card. The first one moves last, because it is the brand.
 */
export function separate<T extends Record<string, string>>(vars: T): T {
  const ground = over(parse(vars.background) ?? { r: 0, g: 0, b: 0, a: 1 }, { r: 0, g: 0, b: 0, a: 1 });
  const colors = SERIES.map((name) => readable(parse(vars[name]) as Rgba, ground, 3));
  const gapAt = (i: number, color: Rgba) =>
    Math.min(i > 0 ? apart(color, colors[i - 1]).gap : Infinity, i < 7 ? apart(color, colors[i + 1]).gap : Infinity);
  for (let round = 0; round < 60; round++) {
    const at = SERIES.slice(1).findIndex((_, i) => apart(colors[i], colors[i + 1]).gap < 1);
    if (at < 0) break;
    let best = { score: gapAt(at + 1, colors[at + 1]), i: at + 1, color: colors[at + 1] };
    for (const i of [at + 1, at]) {
      // The brand color stays, unless its neighbor alone cannot solve it.
      if (i === 0 && best.color !== colors[best.i]) break;
      const from = toOklch(colors[i]);
      for (const { l, c, h } of NUDGES) {
        const color = fromOklch({ l: clamp(from.l + l, 0, 1), c: Math.max(0, from.c + c), h: from.h + h });
        if (contrast(color, ground) < 3) continue;
        // Beyond "enough", the smaller change wins.
        const score = Math.min(1.05, gapAt(i, color)) - (Math.abs(l) + Math.abs(c) + Math.abs(h) / 400) * 0.1;
        if (score > best.score) best = { score, i, color };
      }
    }
    if (best.color === colors[best.i]) break;
    colors[best.i] = best.color;
  }
  return { ...vars, ...Object.fromEntries(SERIES.map((name, i) => [name, hex(colors[i])])) };
}

export function reorder<T extends Record<string, string>>(dark: T, light: T): { dark: T; light: T } {
  const colors = (vars: T) => SERIES.map((name) => parse(vars[name]) as Rgba);
  const order = arrange(colors(dark), colors(light));
  const apply = (vars: T): T => ({ ...vars, ...Object.fromEntries(SERIES.map((name, i) => [name, vars[SERIES[order[i]]]])) });
  return { dark: apply(dark), light: apply(light) };
}

/** Eight series colors and matching surfaces for one scheme. Names are without `--charts-`. */
function cook(recipe: Recipe, scheme: "dark" | "light"): Record<string, string> {
  const brand = toOklch(parse(recipe.brand) ?? { r: 21, g: 198, b: 225, a: 1 });
  const dark = scheme === "dark";
  const chroma = (share: number) => brand.c * recipe.vivid * share;
  const surface = (l: number, c: number) => hex(fromOklch({ l, c: c * recipe.tint, h: brand.h }));
  const out: Record<string, string> = {
    background: dark ? surface(0.2, 0.05) : surface(0.985, 0.022),
    foreground: dark ? surface(0.95, 0.02) : surface(0.23, 0.05),
    "muted-color": dark ? surface(0.7, 0.05) : surface(0.5, 0.05),
  };
  const ground = parse(out.background) as Rgba;
  const middle = dark ? clamp(brand.l, 0.62, 0.8) : clamp(brand.l, 0.45, 0.62);
  const ladder = recipe.harmony === "single" ? RAMP : STEPS;
  HUES[recipe.harmony].forEach((offset, i) => {
    const l = i === 0 ? middle : clamp(middle + ladder[i] * recipe.spread, dark ? 0.5 : 0.32, dark ? 0.92 : 0.7);
    const made = fromOklch({ l, c: Math.max(0.02 * recipe.vivid, chroma(i > 4 ? 0.85 : 1)), h: (brand.h + offset + 360) % 360 });
    out[`series-${i + 1}`] = hex(readable(made, ground, 3));
  });
  out.primary = out["series-1"];
  return out;
}
