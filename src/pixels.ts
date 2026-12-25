/**
 * Lines and areas with more points than the screen has columns. A path through thousands of
 * points costs far more to fill than to compute, on every kind of canvas. Here each column of
 * device pixels becomes one upright bar, which is the same picture and about the cheapest
 * thing a canvas can draw.
 */
import { drawSmoothPath, hair, pixelRatio, traceSmooth } from "./draw.ts";
import { parseColor } from "./math.ts";
import type { Point } from "./types.ts";

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient | CanvasPattern;

/** How points are joined: straight, by a curve, or by a step that holds the last value. */
export type Join = "straight" | "smooth" | "step";

/** Points on one device pixel from which a line, and a fill, are drawn in columns. */
const LINE_CROWD = 1;
const FILL_CROWD = 0.25;
/** Points on one device pixel from which a curve looks like straight lines. */
const CURVE_CROWD = 0.25;
/** Points in one stroke of a jagged line. */
const RUN = 48;
/** Columns that share one large bar. */
const GROUP = 64;

/** Points on one device pixel. 0 when they do not run from left to right. */
function crowd(points: readonly Point[]): number {
  const width = (points[points.length - 1].x - points[0].x) * pixelRatio();
  return width > 0 ? points.length / width : 0;
}

/** Parts of a line may overlap, because the color hides what is below it. */
function hides(ctx: Ctx, color: string): boolean {
  return ctx.globalAlpha === 1 && parseColor(color).a >= 1;
}

/** Mean height of a line in a column, in device pixels, up to which it is drawn as a path. */
const CALM = 6;

/** Numbers that a pen keeps for a column. */
const PER = 6;
/** One buffer for all pens. A pen is done with it before the next one starts. */
let kept = new Float64Array(PER * 4096);

/**
 * Draws a line that has more points than the screen has columns. Call `to` or `span` from left
 * to right, then `end`. A value that is not finite leaves a gap.
 *
 * Only the lowest and highest point of a column are kept. A calm line becomes a path through
 * them. A jagged one becomes one bar for each column, which fills a hundred times as fast.
 */
export class ColumnPen {
  private ctx: Ctx;
  private ratio = pixelRatio();
  private wide: number;
  private color: string;
  private column = NaN;
  /**
   * End of the buffer in use. It holds for each column: first x and height, lowest and highest
   * point, last height and x.
   */
  private size = 0;

  /** `width` is the line width in CSS pixels. */
  constructor(ctx: Ctx, color: string, width: number) {
    this.ctx = ctx;
    this.color = color;
    this.wide = width;
  }

  to(x: number, y: number): void {
    this.span(x, y, y);
  }

  /** The line passes everything from `lo` to `hi` at this place. `lo` is not above `hi`. */
  span(x: number, lo: number, hi: number): void {
    if (lo - lo !== 0 || hi - hi !== 0) {
      this.end();
      return;
    }
    const column = Math.floor(x * this.ratio);
    const middle = (lo + hi) / 2;
    const at = this.size;
    if (column === this.column) {
      if (lo < kept[at - 4]) kept[at - 4] = lo;
      if (hi > kept[at - 3]) kept[at - 3] = hi;
      kept[at - 2] = middle;
      kept[at - 1] = x;
      return;
    }
    this.column = column;
    if (at === kept.length) {
      const more = new Float64Array(at * 2);
      more.set(kept);
      kept = more;
    }
    kept[at] = x;
    kept[at + 1] = middle;
    kept[at + 2] = lo;
    kept[at + 3] = hi;
    kept[at + 4] = middle;
    kept[at + 5] = x;
    this.size = at + PER;
  }

  /** Draw what was collected. */
  end(): void {
    const { size } = this;
    this.column = NaN;
    if (size === 0) return;
    let travel = 0;
    for (let i = 0; i < size; i += PER) {
      travel += kept[i + 3] - kept[i + 2];
      if (i > 0) travel += Math.abs(kept[i + 1] - kept[i - 2]);
    }
    if ((travel * this.ratio * PER) / size <= CALM) this.path();
    else this.bars();
    this.size = 0;
  }

  private path(): void {
    const { ctx, size } = this;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.wide;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < size; i += PER) {
      const x = kept[i];
      const first = kept[i + 1];
      const lo = kept[i + 2];
      const hi = kept[i + 3];
      const last = kept[i + 4];
      const end = kept[i + 5];
      if (i === 0) ctx.moveTo(x, first);
      else ctx.lineTo(x, first);
      if (lo < Math.min(first, last)) ctx.lineTo((x + end) / 2, lo);
      if (hi > Math.max(first, last)) ctx.lineTo((x + end) / 2, hi);
      if (end > x) ctx.lineTo(end, last);
      // Short strokes that meet end to end fill much faster than a long one with as many corners.
      if (i % (PER * RUN) === 0 && i > 0) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(end, last);
      }
    }
    ctx.stroke();
  }

  private bars(): void {
    const { ctx, ratio, size } = this;
    const wide = hair(this.wide);
    // Bars of a translucent color must not overlap.
    const solid = hides(ctx, this.color);
    const shift = solid ? Math.floor((wide * ratio - 1) / 2) : 0;
    ctx.fillStyle = this.color;
    let last = kept[1];
    for (let i = 0; i < size; i += PER) {
      const lo = Math.min(last, kept[i + 2]);
      const hi = Math.max(last, kept[i + 3]);
      last = kept[i + 4];
      const column = Math.floor(kept[i] * ratio);
      const next = i + PER < size ? Math.floor(kept[i + PER] * ratio) : column + 1;
      const across = solid ? (next - column - 1) / ratio + wide : (next - column) / ratio;
      ctx.fillRect((column - shift) / ratio, lo - wide / 2, across, hi - lo + wide);
    }
  }
}

/**
 * A line through `n` places. A height that is not finite leaves a gap. A jagged line is stroked
 * in short runs: one path with a thousand steep edges takes ten times as long to fill.
 */
export function strokePlaces(
  ctx: Ctx,
  n: number,
  x: (i: number) => number,
  y: (i: number) => number,
  color: string,
  width: number,
): void {
  if (n < 2) return;
  let travel = 0;
  for (let i = 1, before = y(0); i < n; i++) {
    const height = y(i);
    if (height - before === height - before) travel += Math.abs(height - before);
    before = height;
  }
  const jagged = n > RUN * 2 && travel > (x(n - 1) - x(0)) * 6;
  const run = jagged && ctx.getLineDash().length === 0 && hides(ctx, color) ? RUN : n;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  // Runs share a segment, so the corner between them is complete.
  for (let from = 0; from < n - 1; from += run) {
    ctx.beginPath();
    let open = false;
    for (let i = from, end = Math.min(n, from + run + 2); i < end; i++) {
      const height = y(i);
      if (height - height !== 0) open = false;
      else if (open) ctx.lineTo(x(i), height);
      else {
        ctx.moveTo(x(i), height);
        open = true;
      }
    }
    ctx.stroke();
  }
}

/** A line through `points`. */
export function strokeLine(
  ctx: Ctx,
  points: readonly Point[],
  color: string,
  width: number,
  join: Join = "straight",
): void {
  if (points.length < 2 || !(width > 0.01)) return;
  const dense = crowd(points);
  if (dense >= LINE_CROWD && ctx.getLineDash().length === 0) {
    const pen = new ColumnPen(ctx, color, width);
    for (const { x, y } of points) pen.to(x, y);
    pen.end();
    return;
  }
  if (join === "straight" || (join === "smooth" && dense >= CURVE_CROWD)) {
    strokePlaces(
      ctx,
      points.length,
      (i) => points[i].x,
      (i) => points[i].y,
      color,
      width,
    );
    return;
  }
  ctx.beginPath();
  trace(ctx, points, join, false, true);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = join === "step" ? "miter" : "round";
  ctx.stroke();
}

/** The area from `top` down to `bottom`: a second line with the same x, or one height. */
export function fillArea(
  ctx: Ctx,
  top: readonly Point[],
  bottom: readonly Point[] | number,
  fill: Fill,
  join: Join = "straight",
): void {
  const n = top.length;
  if (n < 2) return;
  ctx.fillStyle = fill;
  const flat = typeof bottom === "number";
  if (crowd(top) >= FILL_CROWD) {
    columns(
      ctx,
      n,
      (i) => top[i].x,
      (i) => top[i].y,
      flat ? () => bottom : (i) => bottom[i].y,
      join === "step",
    );
    return;
  }
  ctx.beginPath();
  trace(ctx, top, join, false, true);
  if (flat) {
    ctx.lineTo(top[n - 1].x, bottom);
    ctx.lineTo(top[0].x, bottom);
  } else trace(ctx, bottom, join, true, false);
  ctx.closePath();
  ctx.fill();
}

const group = new Float64Array(GROUP * 2);

/**
 * Upright bars between two heights for every device column from the first to the last `x`.
 * Points that share a column are averaged. A column without a point lies on the line between
 * its neighbors, or has the height of the last one with `hold`.
 */
export function columns(
  ctx: Ctx,
  n: number,
  x: (i: number) => number,
  top: (i: number) => number,
  bottom: (i: number) => number,
  hold = false,
): void {
  const ratio = pixelRatio();
  let before = NaN;
  let topBefore = NaN;
  let bottomBefore = NaN;
  /** Tops and bottoms of the columns from `start` on. */
  let start = 0;
  let size = 0;
  const flush = () => {
    if (size === 0) return;
    // What all columns have in common is one bar. A gradient makes a thousand tall ones slow.
    let from = -Infinity;
    let to = Infinity;
    for (let c = 0; c < size; c++) {
      if (group[c * 2] > from) from = group[c * 2];
      if (group[c * 2 + 1] < to) to = group[c * 2 + 1];
    }
    from = Math.ceil(from * ratio) / ratio;
    to = Math.floor(to * ratio) / ratio;
    const common = to - from > 4;
    if (common) ctx.fillRect(start / ratio, from, size / ratio, to - from);
    // Each small bar in a gradient is as costly to set up as a large one. One outline is not.
    const whole = typeof ctx.fillStyle !== "string";
    if (whole) ctx.beginPath();
    const part = (c: number, a: number, b: number) => {
      if (!(b > a)) return;
      if (whole) ctx.rect((start + c) / ratio, a, 1 / ratio, b - a);
      else ctx.fillRect((start + c) / ratio, a, 1 / ratio, b - a);
    };
    for (let c = 0; c < size; c++) {
      const a = group[c * 2];
      const b = group[c * 2 + 1];
      if (common) {
        part(c, a, from);
        part(c, to, b);
      } else part(c, a, b);
    }
    if (whole) ctx.fill();
    size = 0;
  };
  const bar = (column: number, a: number, b: number) => {
    if (size === GROUP || column !== start + size) {
      flush();
      start = column;
    }
    group[size * 2] = Math.min(a, b);
    group[size * 2 + 1] = Math.max(a, b);
    size++;
  };
  for (let i = 0; i < n;) {
    const column = Math.floor(x(i) * ratio);
    let a = 0;
    let b = 0;
    let used = 0;
    for (; i < n && Math.floor(x(i) * ratio) === column; i++) {
      const [t, u] = [top(i), bottom(i)];
      if (t - t !== 0 || u - u !== 0) continue;
      a += t;
      b += u;
      used++;
    }
    if (used === 0) {
      before = NaN;
      continue;
    }
    a /= used;
    b /= used;
    for (let c = before + 1; c < column; c++) {
      const share = hold ? 0 : (c - before) / (column - before);
      bar(c, topBefore + (a - topBefore) * share, bottomBefore + (b - bottomBefore) * share);
    }
    bar(column, a, b);
    before = column;
    topBefore = a;
    bottomBefore = b;
  }
  flush();
}

function trace(ctx: Ctx, points: readonly Point[], join: Join, reverse: boolean, move: boolean): void {
  if (join === "smooth") {
    if (move) drawSmoothPath(ctx, points);
    else traceSmooth(ctx, points, reverse, false);
    return;
  }
  const n = points.length;
  let open = !move;
  for (let k = 0; k < n; k++) {
    const { x, y } = points[reverse ? n - 1 - k : k];
    if (y - y !== 0) {
      open = !move;
      continue;
    }
    if (!open) ctx.moveTo(x, y);
    else {
      if (join === "step" && k > 0) ctx.lineTo(x, points[k - 1].y);
      ctx.lineTo(x, y);
    }
    open = true;
  }
}
