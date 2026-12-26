import type { ChartDatum, OhlcBar, Rgb } from "./types.ts";

/** `v` kept between `lo` and `hi`. Gives `lo` when `v` is not a finite number. */
export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  if (!(hi > lo)) return lo;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

/** Round up to 1, 2, 5, or 10 times a power of ten. A negative number keeps its sign. */
export function niceMax(v: number): number {
  if (!Number.isFinite(v) || v === 0) return 1;
  const sign = v < 0 ? -1 : 1;
  const av = Math.abs(v);
  const exp = Math.floor(Math.log10(av));
  if (!Number.isFinite(exp)) return sign;
  const p = 10 ** exp;
  const n = av / p;
  const f = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  const out = sign * f * p;
  return Number.isFinite(out) && out !== 0 ? out : sign;
}

/** Largest finite number in `values`, or `fallback` when none qualify. */
export function maxOf(values: ArrayLike<unknown>, fallback = 0): number {
  let m = -Infinity;
  let found = false;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v) && v > m) {
      m = v;
      found = true;
    }
  }
  return found ? m : fallback;
}

/** Smallest finite number in `values`, or `fallback` when none qualify. */
export function minOf(values: ArrayLike<unknown>, fallback = 0): number {
  let m = Infinity;
  let found = false;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v) && v < m) {
      m = v;
      found = true;
    }
  }
  return found ? m : fallback;
}

/** Sum of the finite numbers in `values`. */
export function sumOf(values: ArrayLike<unknown>): number {
  let s = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v)) s += v;
  }
  return s;
}

/** Divide, returning `fallback` when the denominator is 0 or either side is non-finite. */
export function safeDiv(n: number, d: number, fallback = 0): number {
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return fallback;
  const q = n / d;
  return Number.isFinite(q) ? q : fallback;
}

/** A short text for a number, such as "1.25k" or "3M". "–" when it is not finite. */
export function fmtNum(v: number): string {
  if (!Number.isFinite(v)) return "–";
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 999_995_000_000) return sign + trimFixed(a / 1_000_000_000_000) + "T";
  if (a >= 999_995_000) return sign + trimFixed(a / 1_000_000_000) + "B";
  if (a >= 999_995) return sign + trimFixed(a / 1_000_000) + "M";
  if (a >= 999.5) return sign + trimFixed(a / 1000) + "k";
  if (a >= 100) return sign + String(Math.round(a));
  if (a >= 10) return sign + trimFixed(Math.round(a * 10) / 10);
  return sign + trimFixed(Math.round(a * 100) / 100);
}

// One formatter for all calls. `toLocaleString` builds a new one each time.
const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const TENTHS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** A value for a tooltip: grouped thousands, and decimals only where they carry information. */
export function fmtValue(v: number): string {
  if (!Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1000) return (a >= 10_000 ? WHOLE : TENTHS).format(v);
  if (a >= 1) return String(+v.toFixed(a >= 100 ? 1 : 2));
  return String(+v.toPrecision(3));
}

/**
 * A price with enough decimals to tell `step` apart. `fmtNum` rounds 108.6 and
 * 109.4 to the same label, which is wrong for a price level.
 */
export function fmtStep(v: number, step: number): string {
  if (!Number.isFinite(v)) return "–";
  if (Math.abs(v) >= 100_000) return fmtNum(v);
  const size = Math.abs(step);
  const digits = Number.isFinite(size) && size > 0 ? Math.ceil(-Math.log10(size) - 1e-9) : 0;
  return v.toFixed(Math.min(6, Math.max(0, digits)));
}

function trimFixed(v: number): string {
  const s = v.toFixed(2);
  return s.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
}

export interface Rgba extends Rgb {
  a: number;
}

const rgbaCache = new Map<string, Rgba>();
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/**
 * Parse hex, `rgb()`/`rgba()`, or `hsl()`/`hsla()`. Series colors can arrive in
 * any of those forms from a CSS variable. Unknown input is opaque black, which
 * is what an unparsed hex always produced.
 */
export function parseColor(input: string): Rgba {
  const cached = rgbaCache.get(input);
  if (cached) return cached;
  const out = readColor(input.trim()) ?? BLACK;
  if (rgbaCache.size > 512) rgbaCache.clear();
  rgbaCache.set(input, out);
  return out;
}

function readColor(c: string): Rgba | null {
  if (c === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (/^#?[0-9a-fA-F]{3,8}$/.test(c)) {
    let h = c.replace("#", "");
    if (h.length === 3 || h.length === 4) h = [...h].map((ch) => ch + ch).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = Number.parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? Number.parseInt(h.slice(6), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
  }
  const fn = /^(rgb|hsl)a?\(([^)]*)\)$/.exec(c);
  if (!fn) return null;
  const words = fn[2].trim().split(/[\s,/]+/);
  const parts = words.map((v) => Number.parseFloat(v));
  if (parts.length < 3 || parts.some((v) => !Number.isFinite(v))) return null;
  const a = parts.length > 3 ? clamp(words[3].endsWith("%") ? parts[3] / 100 : parts[3], 0, 1) : 1;
  if (fn[1] === "rgb") {
    const [r, g, b] = parts.map((v, i) =>
      words[i].endsWith("%") ? Math.round(clamp(v, 0, 100) * 2.55) : clamp(v, 0, 255),
    );
    return { r, g, b, a };
  }
  const hue = ((parts[0] % 360) + 360) % 360;
  const s = clamp(parts[1] / 100, 0, 1);
  const l = clamp(parts[2] / 100, 0, 1);
  const k = (n: number) => (n + hue / 30) % 12;
  const f = (n: number) =>
    Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return { r: f(0), g: f(8), b: f(4), a };
}

/** RGB channels of a hex, rgb, or hsl color. The name is kept for callers. */
export function hexToRgb(hex: string): Rgb {
  const { r, g, b } = parseColor(hex);
  return { r, g, b };
}

/** `color` at `a` opacity. A color that is already translucent stays at least that translucent. */
export function rgba(color: string, a: number): string {
  const c = parseColor(color);
  const alpha = clamp(a, 0, 1) * c.a;
  return `rgba(${c.r},${c.g},${c.b},${+alpha.toFixed(4)})`;
}

/** Linear mix in sRGB. `t` 0 is `from`, 1 is `to`. */
export function mixColor(from: string, to: string, t: number): string {
  const a = parseColor(from);
  const b = parseColor(to);
  const k = clamp(t, 0, 1);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * k);
  const alpha = +(a.a + (b.a - a.a) * k).toFixed(4);
  return `rgba(${mix(a.r, b.r)},${mix(a.g, b.g)},${mix(a.b, b.b)},${alpha})`;
}

/** WCAG relative luminance of an opaque color. */
export function luminance(c: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

const INK_DARK = "#04121c";
const INK_LIGHT = "#f4fbfd";

/**
 * Text color for a label painted on `fill`. A translucent fill is composited
 * over `backdrop` first, so a faint cell on a light card gets dark text.
 */
export function readableOn(fill: string, backdrop: string): string {
  const f = parseColor(fill);
  const b = parseColor(backdrop);
  const over = (x: number, y: number) => x * f.a + y * (1 - f.a);
  const l = luminance({ r: over(f.r, b.r), g: over(f.g, b.g), b: over(f.b, b.b) });
  const dark = (l + 0.05) / (luminance(parseColor(INK_DARK)) + 0.05);
  const light = (luminance(parseColor(INK_LIGHT)) + 0.05) / (l + 0.05);
  return dark >= light ? INK_DARK : INK_LIGHT;
}

/** Card tokens a legend dot may reference. They follow the theme without a redraw. */
export function isCardToken(input: string): boolean {
  return /^var\(--cc-(?:fg|muted|faint|accent|good|bad|hairline|series-[1-8])\)$/.test(input.trim());
}

const NUMBER = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
const NEXT = "(?:\\s*,\\s*|\\s+)";
const ALPHA = `(?:\\s*[,/]\\s*${NUMBER}%?)?\\s*\\)$`;
const RGB_FORM = new RegExp(`^rgba?\\(\\s*${NUMBER}%?${NEXT}${NUMBER}%?${NEXT}${NUMBER}%?${ALPHA}`);
const HSL_FORM = new RegExp(`^hsla?\\(\\s*${NUMBER}(?:deg)?${NEXT}${NUMBER}%${NEXT}${NUMBER}%${ALPHA}`);

/** Whether `input` is a hex, `rgb()`, or `hsl()` color, `transparent`, or `currentColor`. */
export function isSafeColor(input: string): boolean {
  const c = input.trim();
  if (c.length === 0 || c.length > 80) return false;
  return (
    /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(c) ||
    RGB_FORM.test(c) ||
    HSL_FORM.test(c) ||
    /^(?:transparent|currentColor)$/.test(c)
  );
}

/**
 * Nearest point index for a line/area chart.
 * `relX` is already relative to the plot's left edge.
 * Returns -1 when there is nothing to hit.
 */
export function nearestIndexByRatio(relX: number, plotWidth: number, count: number): number {
  if (count <= 0) return -1;
  if (count === 1) return relX >= -12 && relX <= plotWidth + 12 ? 0 : -1;
  if (!(plotWidth > 0) || !Number.isFinite(relX)) return -1;
  if (relX < -12 || relX > plotWidth + 12) return -1;
  return clamp(Math.round((relX / plotWidth) * (count - 1)), 0, count - 1);
}

/** Bar/column index for fixed-width slots. Returns -1 when `count` is 0. */
export function indexBySlot(mx: number, x0: number, slotWidth: number, count: number): number {
  if (count <= 0) return -1;
  if (!(slotWidth > 0) || !Number.isFinite(mx)) return -1;
  if (mx < x0 - 4 || mx > x0 + slotWidth * count + 4) return -1;
  return clamp(Math.floor((mx - x0) / slotWidth), 0, count - 1);
}

/** `v` when it is a finite number, else `fallback`. */
export function finite(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** One OHLC step. Reads and writes `chart.last` (the previous close). */
export function genOhlcBar(chart: { last?: number }, step = 8): OhlcBar {
  const stride = Number.isFinite(step) && step > 0 ? step : 8;
  const o = finite(chart.last, 100);
  const c = o + (Math.random() - 0.5) * stride;
  const h = Math.max(o, c) + Math.random() * (stride / 2);
  const l = Math.min(o, c) - Math.random() * (stride / 2);
  chart.last = c;
  const round = (v: number) => Math.round(v * 100) / 100;
  return { o: round(o), h: round(h), l: round(l), c: round(c) };
}

export function isChartDatum(value: unknown): value is ChartDatum {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Mean of finite numbers. `null` when `values` has no finite entry. */
export function meanOf(values: ArrayLike<unknown>): number | null {
  let s = 0;
  let n = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v)) {
      s += v;
      n += 1;
    }
  }
  return n === 0 ? null : s / n;
}

/** Sample standard deviation (n − 1). Returns 0 for fewer than two finite values. */
export function stdevOf(values: ArrayLike<unknown>): number {
  const nums: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v)) nums.push(v);
  }
  if (nums.length < 2) return 0;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  let acc = 0;
  for (const v of nums) {
    const d = v - mean;
    acc += d * d;
  }
  return Math.sqrt(acc / (nums.length - 1));
}

/**
 * Largest-remainder rounding so integer parts sum to `target`
 * (used by pie / donut / waffle so slices don't drift off 100).
 */
export function largestRemainder(weights: readonly number[], target = 100): number[] {
  const clean = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const total = clean.reduce((a, b) => a + b, 0);
  if (total <= 0 || target === 0) return clean.map(() => 0);
  const exact = clean.map((w) => (w / total) * target);
  const floors = exact.map((v) => Math.floor(v));
  let leftover = Math.round(target - floors.reduce((a, b) => a + b, 0));
  const order = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  const out = floors.slice();
  for (let k = 0; k < order.length && leftover > 0; k++) {
    out[order[k].i] += 1;
    leftover -= 1;
  }
  return out;
}
