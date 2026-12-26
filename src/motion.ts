/**
 * Movement of one chart: how it enters, how it changes to new rows, and how marks fade
 * while one is hovered. Everything is a function of time, so a slow frame skips ahead
 * instead of making the movement longer.
 */

/** How the speed of a movement changes on the way. */
export type Easing = "linear" | "ease-out" | "ease-in-out";

/** What `options.animation` accepts besides `true` and `false`. Milliseconds. `false` or 0 leaves a part out. */
export interface AnimationOptions {
  /** The first drawing. Default 600. */
  enter?: number | boolean;
  /** From one set of rows to the next. Default 400. */
  update?: number | boolean;
  /** Fading on hover. Default 140. */
  hover?: number | boolean;
  easing?: Easing;
}

export interface MotionTiming {
  enter: number;
  update: number;
  hover: number;
  easing: Easing;
}

export const DEFAULT_TIMING: Readonly<MotionTiming> = {
  enter: 600,
  update: 400,
  hover: 140,
  easing: "ease-out",
};

export const NO_MOTION: Readonly<MotionTiming> = { enter: 0, update: 0, hover: 0, easing: "linear" };

export function ease(t: number, easing: Easing): number {
  const x = Math.min(1, Math.max(0, t));
  if (easing === "linear") return x;
  return easing === "ease-in-out" ? (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2) : 1 - (1 - x) ** 3;
}

/** Settings from the options of a chart on top of `base`. */
export function timingOf(
  given: boolean | AnimationOptions | undefined,
  base: Readonly<MotionTiming>,
): Readonly<MotionTiming> {
  if (given === false) return NO_MOTION;
  if (given === true || given == null) return base;
  const pick = (value: number | boolean | undefined, usual: number) =>
    value === false ? 0 : typeof value === "number" && value >= 0 ? value : usual;
  return {
    enter: pick(given.enter, base.enter),
    update: pick(given.update, base.update),
    hover: pick(given.hover, base.hover),
    easing: given.easing ?? base.easing,
  };
}

/** The pointer often crosses a gap on its way to the next mark. The last mark stays lit that long. */
export const HOLD = 110;

/** The same while the pointer is still over the chart, on its way across an empty part. */
export const LINGER = 360;

/**
 * Which marks are lit. `dim` says how far the other marks have stepped back. Both move
 * toward the hovered mark, so nothing jumps between full and faint color.
 */
export class HoverFade {
  dim = 0;
  /** Eased index of the hovered mark, for a cursor that slides. */
  at = -1;
  /** The mark that is lit, or -1. Lags behind `hoverIdx` by `HOLD` when the pointer leaves a mark. */
  aim = -1;
  private lit = new Map<number, number>();
  private left = 0;

  /** How far mark `index` is lit, 0–1. */
  of(index: number): number {
    return this.lit.get(index) ?? 0;
  }

  /** Jump to the end of the movement. */
  settle(index: number): void {
    this.lit.clear();
    this.aim = index;
    this.left = 0;
    this.dim = index >= 0 ? 1 : 0;
    if (index >= 0) this.lit.set(index, 1);
    this.at = index;
  }

  /** Move on by `dt` milliseconds. True while there is more to come. */
  step(index: number, now: number, dt: number, duration: number, hold: number = HOLD): boolean {
    let waiting = false;
    if (index >= 0) {
      this.aim = index;
      this.left = 0;
    } else if (this.aim >= 0) {
      if (this.left === 0) this.left = now;
      if (now - this.left < hold) waiting = true;
      else {
        this.aim = -1;
        this.left = 0;
      }
    }
    if (!(duration > 0)) {
      const left = this.left;
      this.settle(this.aim);
      this.left = left;
      return waiting;
    }
    const k = 1 - Math.exp((-dt * 4) / duration);
    const aim = this.aim;
    const near = (from: number, to: number) => (Math.abs(to - from) < 0.012 ? to : from + (to - from) * k);
    const wasDark = this.dim === 0;
    // The others come back slower than they step back. A quick return reads as a flash.
    const back = 1 - Math.exp((-dt * 2) / duration);
    if (aim >= 0) this.dim = near(this.dim, 1);
    else this.dim = this.dim < 0.012 ? 0 : this.dim * (1 - back);
    let moving = waiting || (this.dim !== 0 && this.dim !== 1);
    if (aim >= 0 && !this.lit.has(aim)) this.lit.set(aim, 0);
    for (const [key, value] of this.lit) {
      const next = near(value, key === aim ? 1 : 0);
      if (next === 0) this.lit.delete(key);
      else this.lit.set(key, next);
      if (next !== 0 && next !== 1) moving = true;
    }
    if (aim >= 0) {
      // A cursor that was off appears at its place. One that is on slides there.
      const next = wasDark || this.at < 0 ? aim : this.at + (aim - this.at) * Math.min(1, k * 1.6);
      this.at = Math.abs(next - aim) < 0.01 ? aim : next;
      if (this.at !== aim) moving = true;
    }
    return moving;
  }
}

/** Fields that name a place, a group, or a color slot. Halfway between two of them there is nothing. */
const FIXED = new Set([
  "idx",
  "r",
  "row",
  "column",
  "cat",
  "group",
  "stage",
  "period",
  "cohort",
  "week",
  "day",
  "source",
  "target",
  "id",
]);

function mix(from: unknown, to: unknown, t: number, depth: number): unknown {
  if (typeof to === "number") {
    return typeof from === "number" && Number.isFinite(from) && Number.isFinite(to)
      ? from + (to - from) * t
      : to;
  }
  if (depth > 4 || typeof to !== "object" || to === null || to instanceof Date) return to;
  if (typeof from !== "object" || from === null) return to;
  if (Array.isArray(to)) {
    return Array.isArray(from) ? to.map((item, i) => mix(from[i], item, t, depth + 1)) : to;
  }
  return mixRow(from as Record<string, unknown>, to as Record<string, unknown>, t, depth + 1);
}

function mixRow(
  from: Record<string, unknown>,
  to: Record<string, unknown>,
  t: number,
  depth: number,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(to)) {
    // `c` is a column in a heatmap and the close of a candle.
    const still = FIXED.has(key) || (key === "c" && !("o" in to)) || (key === "x" && !("y" in to));
    out[key] = still ? to[key] : mix(from[key], to[key], t, depth);
  }
  return out;
}

/** Rows on their way from one dataset to the next. Rows are matched by position. */
export function mixRows<T extends object>(from: readonly T[], to: readonly T[], t: number): T[] {
  return to.map((row, i) =>
    from[i] ? (mixRow(from[i] as Record<string, unknown>, row as Record<string, unknown>, t, 0) as T) : row,
  );
}
