import { niceStep } from "./series.ts";

/** A linear axis whose ends and ticks are round numbers. */
export interface Scale {
  lo: number;
  hi: number;
  /** Grid intervals between `lo` and `hi`. */
  steps: number;
  /** Share of the axis at `value`: 0 at `lo`, 1 at `hi`. Not clamped. NaN for a missing value. */
  at(value: number): number;
  /** `at`, held inside 0–1. Bars start here so they never leave the plot. */
  inside(value: number): number;
}

function scale(lo: number, hi: number, steps: number): Scale {
  const span = hi - lo || 1;
  // `null - lo` would be a number and put a missing value at zero.
  const at = (value: number) => (typeof value === "number" ? (value - lo) / span : NaN);
  return { lo, hi, steps, at, inside: (value) => Math.min(1, Math.max(0, at(value))) };
}

/** Use the ends exactly as given. */
export function fixedScale(lo: number, hi: number, steps = 5): Scale {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return scale(0, 1, steps);
  return scale(Math.min(lo, hi), Math.max(lo, hi), steps);
}

/**
 * Round `lo` and `hi` outward to about `target` steps. An axis that already
 * starts near zero is extended to zero.
 */
export function niceScale(lo: number, hi: number, target = 5): Scale {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return scale(0, 1, target);
  let from = Math.min(lo, hi);
  let to = Math.max(lo, hi);
  if (from > 0 && from <= to * 0.5) from = 0;
  if (to < 0 && to >= from * 0.5) to = 0;
  if (from === to) {
    if (from === 0) return scale(0, 1, target);
    const room = Math.abs(from) * 0.1;
    from -= room;
    to += room;
  }
  const step = niceStep((to - from) / target);
  const first = Math.floor(from / step + 1e-9);
  const last = Math.ceil(to / step - 1e-9);
  return scale(+(first * step).toPrecision(12), +(last * step).toPrecision(12), Math.max(1, last - first));
}
