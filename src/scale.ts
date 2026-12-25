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

/** State of the frame being drawn. Set by `ChartBase` around `render`, at rest otherwise. */
interface Frame {
  /** 0–1. Below 1 every value stands between the zero line and its place. */
  grow: number;
  /** Scales in the order the chart asked for them. */
  tape: Scale[] | null;
  /** The scales before and after a change of rows, and how far the change has come. */
  blend: { from: readonly Scale[]; to: readonly Scale[]; t: number; next: number } | null;
}

const frame: Frame = { grow: 1, tape: null, blend: null };

export function setScaleFrame(
  grow: number,
  tape: Scale[] | null = null,
  blend: { from: readonly Scale[]; to: readonly Scale[]; t: number } | null = null,
): void {
  frame.grow = grow;
  frame.tape = tape;
  frame.blend = blend && { ...blend, next: 0 };
}

/** `lo` and `hi` label the axis. `from` and `to` are where the values stand on it. */
function scale(lo: number, hi: number, steps: number, from = lo, to = hi): Scale {
  const span = to - from || 1;
  const zero = Math.min(1, Math.max(0, -from / span));
  // `null - lo` would be a number and put a missing value at zero.
  const at = (value: number) => {
    if (typeof value !== "number") return NaN;
    const share = (value - from) / span;
    return frame.grow === 1 ? share : zero + (share - zero) * frame.grow;
  };
  return { lo, hi, steps, at, inside: (value) => Math.min(1, Math.max(0, at(value))) };
}

function issue(made: Scale): Scale {
  const { blend, tape } = frame;
  tape?.push(made);
  if (!blend) return made;
  const a = blend.from[blend.next];
  const b = blend.to[blend.next++];
  if (!a || !b) return made;
  const mix = (x: number, y: number) => x + (y - x) * blend.t;
  // The labels are the new ones from the start. Only the marks travel.
  return scale(b.lo, b.hi, b.steps, mix(a.lo, b.lo), mix(a.hi, b.hi));
}

/** Use the ends exactly as given. */
export function fixedScale(lo: number, hi: number, steps = 5): Scale {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return issue(scale(0, 1, steps));
  return issue(scale(Math.min(lo, hi), Math.max(lo, hi), steps));
}

/**
 * Round `lo` and `hi` outward to about `target` steps. Of the round axes that hold
 * the values, the one with the least empty space wins. An axis that already starts
 * near zero is extended to zero.
 */
export function niceScale(lo: number, hi: number, target = 5): Scale {
  return issue(roundScale(lo, hi, target));
}

function roundScale(lo: number, hi: number, target: number): Scale {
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
  let best: Scale | null = null;
  let cost = Infinity;
  for (const want of [target, target - 1, target + 1, target - 2, target + 2]) {
    if (want < 1) continue;
    const step = niceStep((to - from) / want);
    const first = Math.floor(from / step + 1e-9);
    const last = Math.ceil(to / step - 1e-9);
    const steps = Math.max(1, last - first);
    const empty = 1 - (to - from) / (steps * step);
    // 0, 250, 500 is harder to read than 0, 200, 400.
    const odd = /^25/.test(String(+step.toPrecision(3)).replace(/^0\.0*/, "")) ? 0.05 : 0;
    const price = empty + Math.abs(steps - target) * 0.03 + odd;
    if (price >= cost - 1e-9) continue;
    cost = price;
    best = scale(+(first * step).toPrecision(12), +(last * step).toPrecision(12), steps);
  }
  return best ?? scale(from, to, 1);
}
