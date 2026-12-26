import { niceStep } from "./series.ts";

/** Turn raw observations into the shapes the distribution charts draw. */

/** Values counted between `low` and `high`. */
export interface Bin {
  low: number;
  high: number;
  count: number;
}

/** Lowest value, first quartile, median, third quartile, and highest value. */
export interface Quartiles {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

function numbers(values: readonly unknown[]): number[] {
  const out: number[] = [];
  for (const v of values) if (typeof v === "number" && Number.isFinite(v)) out.push(v);
  return out;
}

/** Linear-interpolated quantile of an ascending array. `p` is 0–1. */
export function quantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const at = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

/** Quartiles of the finite numbers in `values`, or null without any. */
export function quartiles(values: readonly unknown[]): Quartiles | null {
  const sorted = numbers(values).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  return {
    min: sorted[0],
    q1: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q3: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1],
  };
}

/** Equal-width bins. Without `count` the edges are round numbers, about as many as Sturges' rule asks for. */
export function binValues(values: readonly unknown[], count?: number): Bin[] {
  const list = numbers(values);
  if (list.length === 0) return [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of list) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (lo === hi) return [{ low: lo, high: hi, count: list.length }];
  let n = Math.min(400, Math.floor(count ?? 0));
  if (!(n >= 1)) {
    const step = niceStep((hi - lo) / Math.min(40, Math.max(5, Math.ceil(Math.log2(list.length)) + 1)));
    lo = Math.floor(lo / step + 1e-9) * step;
    n = Math.max(1, Math.ceil((hi - lo) / step - 1e-9));
    hi = lo + n * step;
  }
  const width = (hi - lo) / n;
  const bins = Array.from({ length: n }, (_, i): Bin => ({
    low: lo + i * width,
    high: lo + (i + 1) * width,
    count: 0,
  }));
  for (const v of list) bins[Math.min(n - 1, Math.floor((v - lo) / width))].count++;
  return bins;
}

/** Silverman's rule of thumb. */
function bandwidth(list: readonly number[]): number {
  const n = list.length;
  const mean = list.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return 1.06 * (sd || Math.abs(mean) * 0.1 || 1) * n ** -0.2;
}

/** A smooth curve of how often values occur between `lo` and `hi`. */
export interface Density {
  lo: number;
  hi: number;
  /** Density at even steps from `lo` to `hi`, scaled so the peak is 1. */
  curve: number[];
}

/** Bandwidths from a point within which a value counts. */
const REACH = 5;

/**
 * Values between `lo` and `hi` as places and weights. Many values are put together in cells of
 * `cell`, each at the mean of its values, so the density of a million costs as much as that of a thousand.
 */
function gather(list: readonly number[], cell: number, lo: number, hi: number): [number[], number[]] {
  const count = Math.ceil((hi - lo) / cell);
  if (list.length < 500 || !(count < list.length)) return [list as number[], list.map(() => 1)];
  const sum = new Float64Array(count);
  const used = new Float64Array(count);
  for (const v of list) {
    const k = Math.floor((v - lo) / cell);
    if (!(k >= 0 && k < count)) continue;
    sum[k] += v - lo;
    used[k]++;
  }
  const at: number[] = [];
  const weight: number[] = [];
  for (let k = 0; k < count; k++) {
    if (used[k] === 0) continue;
    at.push(lo + sum[k] / used[k]);
    weight.push(used[k]);
  }
  return [at, weight];
}

/** Gaussian kernel density. `lo` and `hi` default to the data range plus one bandwidth. */
export function densityOf(values: readonly unknown[], points = 48, lo?: number, hi?: number): Density | null {
  const list = numbers(values);
  if (list.length === 0) return null;
  const width = bandwidth(list);
  const from = lo ?? list.reduce((a, b) => Math.min(a, b), Infinity) - width;
  const to = hi ?? list.reduce((a, b) => Math.max(a, b), -Infinity) + width;
  const step = (to - from) / (points - 1);
  const [at, weight] = gather(list, width / 8, from - width * REACH, to + width * REACH);
  const curve = new Array<number>(points).fill(0);
  for (let k = 0; k < at.length; k++) {
    // Farther away than this, a value adds less than one part in a hundred thousand.
    const first = step > 0 ? Math.max(0, Math.ceil((at[k] - width * REACH - from) / step)) : 0;
    const last =
      step > 0 ? Math.min(points - 1, Math.floor((at[k] + width * REACH - from) / step)) : points - 1;
    for (let i = first; i <= last; i++) {
      const away = (from + i * step - at[k]) / width;
      curve[i] += weight[k] * Math.exp(-0.5 * away * away);
    }
  }
  const peak = curve.reduce((a, b) => Math.max(a, b), 0) || 1;
  return { lo: from, hi: to, curve: curve.map((v) => v / peak) };
}
