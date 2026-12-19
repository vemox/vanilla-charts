import { niceStep } from "./series.ts";

/** Turn raw observations into the shapes the distribution charts draw. */

export interface Bin {
  low: number;
  high: number;
  count: number;
}

export interface Quartiles {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

function numbers(values: readonly unknown[]): number[] {
  return values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
}

/** Linear-interpolated quantile of an ascending array. `p` is 0–1. */
export function quantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const at = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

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

export interface Density {
  lo: number;
  hi: number;
  /** Density at even steps from `lo` to `hi`, scaled so the peak is 1. */
  curve: number[];
}

/** Gaussian kernel density. `lo` and `hi` default to the data range plus one bandwidth. */
export function densityOf(values: readonly unknown[], points = 48, lo?: number, hi?: number): Density | null {
  const list = numbers(values);
  if (list.length === 0) return null;
  const width = bandwidth(list);
  const from = lo ?? list.reduce((a, b) => Math.min(a, b), Infinity) - width;
  const to = hi ?? list.reduce((a, b) => Math.max(a, b), -Infinity) + width;
  const curve = Array.from({ length: points }, (_, i) => {
    const x = from + (i / (points - 1)) * (to - from);
    let sum = 0;
    for (const v of list) sum += Math.exp(-0.5 * ((x - v) / width) ** 2);
    return sum;
  });
  const peak = curve.reduce((a, b) => Math.max(a, b), 0) || 1;
  return { lo: from, hi: to, curve: curve.map((v) => v / peak) };
}
