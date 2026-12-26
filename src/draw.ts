import type { Point } from "./types.ts";

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient | CanvasPattern;

/** Widths by font, then by text. When `young` is full it becomes `old`, so texts in use stay. */
let young = new Map<string, Map<string, number>>();
let old = new Map<string, Map<string, number>>();
let widths = 0;
const KEEP = 20_000;

/** Width of `text` in `font`, in CSS pixels. Widths are kept, so asking again is cheap. */
export function measureText(ctx: Ctx, font: string, text: string): number {
  let list = young.get(font);
  const hit = list?.get(text);
  if (hit !== undefined) return hit;
  let width = old.get(font)?.get(text);
  if (width === undefined) {
    const before = ctx.font;
    if (before !== font) ctx.font = font;
    width = ctx.measureText(text).width;
    if (before !== font) ctx.font = before;
  }
  if (widths++ >= KEEP) {
    old = young;
    young = new Map();
    widths = 0;
    list = undefined;
  }
  if (!list) young.set(font, (list = new Map()));
  list.set(text, width);
  return width;
}

export function clearTextCache(): void {
  young.clear();
  old.clear();
  widths = 0;
}

let ratio = 1;

/** Device pixels per CSS pixel of the canvas in use. `ChartBase` sets it before it draws or hit-tests. */
export function setPixelRatio(value: number): void {
  ratio = value > 0 && Number.isFinite(value) ? value : 1;
}

export function pixelRatio(): number {
  return ratio;
}

/** Nearest edge between two device pixels. A fill that ends here has no gray fringe. */
export function snap(v: number): number {
  return Math.round(v * ratio) / ratio;
}

/** Line width of a line that is switched off. The canvas ignores a width of 0 and would keep the last one. */
export const NONE = 1e-6;

/** `width` as a whole number of device pixels, at least one. 1px stays one sharp pixel at 125% and 150%. */
export function hair(width = 1): number {
  if (!(width > 0)) return NONE;
  // A card 476.6px wide has a ratio of 0.9993. The margin keeps 2px from becoming one.
  return Math.max(1, Math.floor(width * ratio + 0.02)) / ratio;
}

/** Center of a straight line that covers whole device pixels. Stroke it with `hair(width)`. */
export function crisp(v: number, width = 1): number {
  return snap(v) + hair(width) / 2;
}

/** `hair`, or nothing for a width of zero. */
export function thin(width: number): number {
  return width > 0 ? hair(width) : 0;
}

/** Sizes from the CSS variables of the chart being drawn. */
export interface DrawSizes {
  gap: number;
  cellRadius: number;
  barMaxWidth: number;
  barRatio: number;
}

let sizes: Readonly<DrawSizes> = { gap: 2, cellRadius: -1, barMaxWidth: 56, barRatio: 0 };

export function setDrawSizes(next: Readonly<DrawSizes>): void {
  sizes = next;
}

/** Arcs, rings, and cells unfold while a chart enters. `share` is 1 at rest. */
let pop = { share: 1, width: 1 };

export function setPop(share = 1, width = 1): void {
  pop = { share, width };
}

/** Share for a mark at `x`. The marks follow each other from left to right. */
export function popAt(x: number): number {
  if (pop.share === 1) return 1;
  const late = Math.min(1, Math.max(0, x / pop.width)) * 0.5;
  return Math.min(1, Math.max(0, (pop.share - late) / 0.5));
}

/** Fill a rectangle on whole device pixels. A box with any size stays at least one pixel. */
export function fillBox(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  if (!(w > 0) || !(h > 0)) return;
  const left = snap(x);
  const top = snap(y);
  ctx.fillRect(left, top, Math.max(1 / ratio, snap(x + w) - left), Math.max(1 / ratio, snap(y + h) - top));
}

export interface CornerRadii {
  tl?: number;
  tr?: number;
  br?: number;
  bl?: number;
}

/**
 * Per-corner radii that fit the box. Adjacent corners are scaled down so they
 * cannot overlap. This does not force a "less than a pill" cap — callers that
 * want a corner instead of a stadium pass the result of `fitRadius`.
 */
export function cornerRadii(
  width: number,
  height: number,
  requested: number | CornerRadii = 0,
): [number, number, number, number] {
  const w = Math.abs(width);
  const h = Math.abs(height);
  if (!(w >= 2) || !(h >= 2)) return [0, 0, 0, 0];
  const src: CornerRadii =
    typeof requested === "number"
      ? { tl: requested, tr: requested, br: requested, bl: requested }
      : requested;
  let tl = Math.min(Math.max(0, src.tl ?? 0), w / 2, h / 2);
  let tr = Math.min(Math.max(0, src.tr ?? 0), w / 2, h / 2);
  let br = Math.min(Math.max(0, src.br ?? 0), w / 2, h / 2);
  let bl = Math.min(Math.max(0, src.bl ?? 0), w / 2, h / 2);
  const fit = (a: number, b: number, limit: number): number => {
    const sum = a + b;
    return sum > limit && sum > 0 ? limit / sum : 1;
  };
  const sx = Math.min(fit(tl, tr, w), fit(bl, br, w));
  tl *= sx;
  tr *= sx;
  bl *= sx;
  br *= sx;
  const sy = Math.min(fit(tl, bl, h), fit(tr, br, h));
  tl *= sy;
  bl *= sy;
  tr *= sy;
  br *= sy;
  return [tl, tr, br, bl];
}

/** Trace a rounded rectangle on whole device pixels. */
export function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | CornerRadii = 0,
): void {
  let rx = x;
  let ry = y;
  let rw = w;
  let rh = h;
  if (rw < 0) {
    rx += rw;
    rw = -rw;
  }
  if (rh < 0) {
    ry += rh;
    rh = -rh;
  }
  if (!(rw > 0) || !(rh > 0)) {
    ctx.beginPath();
    return;
  }
  const right = snap(rx + rw);
  const bottom = snap(ry + rh);
  rx = snap(rx);
  ry = snap(ry);
  rw = Math.max(1 / ratio, right - rx);
  rh = Math.max(1 / ratio, bottom - ry);
  const [tl, tr, br, bl] = cornerRadii(rw, rh, r);
  ctx.beginPath();
  if (tl + tr + br + bl < 0.05) {
    ctx.rect(rx, ry, rw, rh);
    return;
  }
  if (typeof ctx.roundRect === "function" && tl === tr && tr === br && br === bl) {
    ctx.roundRect(rx, ry, rw, rh, tl);
    return;
  }
  ctx.moveTo(rx + tl, ry);
  ctx.lineTo(rx + rw - tr, ry);
  ctx.arcTo(rx + rw, ry, rx + rw, ry + tr, tr);
  ctx.lineTo(rx + rw, ry + rh - br);
  ctx.arcTo(rx + rw, ry + rh, rx + rw - br, ry + rh, br);
  ctx.lineTo(rx + bl, ry + rh);
  ctx.arcTo(rx, ry + rh, rx, ry + rh - bl, bl);
  ctx.lineTo(rx, ry + tl);
  ctx.arcTo(rx, ry, rx + tl, ry, tl);
  ctx.closePath();
}

/**
 * Catmull-Rom spline converted to cubic beziers so the stroke passes through
 * every point (the previous midpoint quadratic did not).
 */
export function drawSmoothPath(ctx: Ctx, pts: readonly Point[]): void {
  traceSmooth(ctx, pts, false, true);
}

/** Trace a closed band between two smooth lines. Fill or stroke it afterwards. */
export function fillSmoothBand(ctx: Ctx, topPts: readonly Point[], botPts: readonly Point[]): void {
  if (topPts.length < 2 || botPts.length < 2) return;
  ctx.beginPath();
  traceSmooth(ctx, topPts, false, true);
  traceSmooth(ctx, botPts, true, false);
  ctx.closePath();
}

export function traceSmooth(ctx: Ctx, pts: readonly Point[], reverse: boolean, move: boolean): void {
  const n = pts.length;
  if (n < 2) return;
  const at = (i: number): Point => (reverse ? pts[n - 1 - i] : pts[i]);
  const first = at(0);
  if (move) ctx.moveTo(first.x, first.y);
  else ctx.lineTo(first.x, first.y);
  if (n === 2) {
    const second = at(1);
    ctx.lineTo(second.x, second.y);
    return;
  }
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1 < 0 ? 0 : i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2 >= n ? n - 1 : i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2.x, p2.y);
  }
}

/** Limit drawing to a rectangle until the next `ctx.restore()`. */
export function clipRect(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.rect(x, y, Math.max(0, w), Math.max(0, h));
  ctx.clip();
}

const TAU = Math.PI * 2;

export interface ArcSpan {
  index: number;
  a0: number;
  a1: number;
}

/**
 * Lay wedges out along `span` radians.
 * `gap` is the angular space between neighbors (radians). A single wedge that
 * fills the span gets no gap, so a 100% circle is actually closed.
 * Pass `capacity` when values are absolute (percent of 100). Omit it when the
 * weights are parts of a whole and should always consume `span`.
 */
export function layoutArcs(
  weights: readonly number[],
  opts?: { start?: number; span?: number; gap?: number; capacity?: number },
): ArcSpan[] {
  const start = opts?.start ?? -Math.PI / 2;
  const span = opts?.span ?? TAU;
  const requested = Math.max(0, opts?.gap ?? 0);
  if (!(span > 0)) return [];
  const clean = weights.map((w) => (typeof w === "number" && Number.isFinite(w) && w > 0 ? w : 0));
  const active: number[] = [];
  for (let i = 0; i < clean.length; i++) if (clean[i] > 0) active.push(i);
  const n = active.length;
  if (n === 0) return [];
  const total = clean.reduce((a, b) => a + b, 0);
  const capacity = opts?.capacity;
  const fills = capacity === undefined || !(capacity > 0) || total >= capacity * (1 - 1e-6);
  const closed = Math.abs(span - TAU) < 1e-4;
  const gapCount = n <= 1 ? 0 : closed && fills ? n : n - 1;
  const base = fills || !(capacity && capacity > 0) ? span : span * Math.min(1, total / capacity);
  let gap = gapCount === 0 ? 0 : requested;
  if (gapCount > 0) {
    const budget = base * 0.18;
    if (gap * gapCount > budget) gap = budget / gapCount;
  }
  const usable = Math.max(0, base - gap * gapCount);
  const out: ArcSpan[] = [];
  const turn = (angle: number) => start + (angle - start) * pop.share;
  let acc = start;
  for (let k = 0; k < active.length; k++) {
    const i = active[k];
    const sweep = (clean[i] / total) * usable;
    out.push({ index: i, a0: turn(acc), a1: turn(acc + sweep) });
    const last = k === active.length - 1;
    const closing = closed && fills && n > 1;
    acc += sweep + (!last || closing ? gap : 0);
  }
  return out;
}

/** Convert a pixel gap at `radius` into radians. */
export function arcGap(radius: number, gapPx = 1.5): number {
  if (!(radius > 1) || !(gapPx > 0)) return 0;
  return gapPx / radius;
}

/** Whether `angle` lies between `a0` and `a1`, in radians, also across a full turn. */
export function angleInSpan(angle: number, a0: number, a1: number): boolean {
  const sweep = a1 - a0;
  if (sweep >= TAU - 1e-3) return true;
  let a = angle;
  while (a < a0) a += TAU;
  while (a >= a0 + TAU) a -= TAU;
  return a + 1e-6 >= a0 && a < a1 - 1e-6;
}

/**
 * Corner radius that cannot exceed the box, and that stays a corner rather
 * than turning a short or narrow bar into a pill. `0.32 * min(w, h)` is the cap.
 */
export function fitRadius(width: number, height: number, requested = 4): number {
  const w = Math.abs(width);
  const h = Math.abs(height);
  if (!(w >= 2) || !(h >= 2)) return 0;
  return Math.min(Math.max(0, requested), w / 2, h / 2, Math.min(w, h) * 0.32);
}

/** Corners of a bar: the free end is round, the end on the baseline is square. */
export function barCorners(
  width: number,
  height: number,
  radius: number,
  end: "up" | "down" | "left" | "right",
): CornerRadii {
  const r = Math.min(fitRadius(width, height, radius), Math.max(0, radius));
  if (end === "up") return { tl: r, tr: r };
  if (end === "down") return { bl: r, br: r };
  return end === "right" ? { tr: r, br: r } : { tl: r, bl: r };
}

export interface RingBand {
  index: number;
  mid: number;
  width: number;
  inner: number;
  outer: number;
}

/**
 * Concentric rings, index 0 = outermost. Thickness is identical and the gap
 * between rings is uniform, capped so it cannot eat the band.
 */
export function ringStack(innerLimit: number, outerLimit: number, count: number, gapPx = 2.5): RingBand[] {
  if (!(count > 0) || !(outerLimit > innerLimit + 1)) return [];
  const span = outerLimit - innerLimit;
  let gap = Math.max(0, gapPx);
  const maxGap = (span / count) * 0.2;
  if (gap > maxGap) gap = maxGap;
  let width = (span - gap * Math.max(0, count - 1)) / count;
  if (!(width >= 1.25)) {
    gap = 0;
    width = span / count;
  }
  if (!(width >= 1)) return [];
  const out: RingBand[] = [];
  for (let i = 0; i < count; i++) {
    const outer = outerLimit - i * (width + gap);
    const inner = outer - width;
    out.push({ index: i, mid: (inner + outer) / 2, width, inner, outer });
  }
  return out;
}

/** Stroke width that stays a ring, not a disk, on a small radius. */
export function fitRingWidth(radius: number, preferred: number): number {
  if (!(radius > 0) || !(preferred > 0)) return 0;
  return Math.min(preferred, Math.max(2, radius * 0.18));
}

/** Painted part of a grid cell: whole device pixels, with the same gap between all cells. */
export function cellBox(
  x: number,
  y: number,
  w: number,
  h: number,
): { x: number; y: number; w: number; h: number; r: number } {
  const gap = thin(Math.min(w, h) >= 14 ? sizes.gap : sizes.gap / 2);
  const left = snap(x);
  const top = snap(y);
  const iw = Math.max(0, snap(x + w) - left - gap);
  const ih = Math.max(0, snap(y + h) - top - gap);
  const r = sizes.cellRadius >= 0 ? sizes.cellRadius : Math.min(iw, ih) < 32 ? 2 : 4;
  const pop = popAt(x + w / 2);
  if (pop === 1) return { x: left, y: top, w: iw, h: ih, r: fitRadius(iw, ih, r) };
  const pw = snap(iw * pop);
  const ph = snap(ih * pop);
  return { x: left + (iw - pw) / 2, y: top + (ih - ph) / 2, w: pw, h: ph, r: fitRadius(pw, ph, r) };
}

/** True when the pointer is on the cell. The gutter belongs to it, so there is no dead strip between cells. */
export function pointInCell(mx: number, my: number, x: number, y: number, w: number, h: number): boolean {
  return mx >= x && my >= y && mx <= x + w && my <= y + h;
}

/**
 * Equal slots. `fill` is the fraction of each slot occupied by the bar. The bar is
 * a whole number of device pixels, so every bar of a chart has the same width.
 */
export function bandLayout(
  plotSize: number,
  count: number,
  fill = 0.72,
): { slot: number; size: number; gap: number } {
  if (!(count > 0) || !(plotSize > 0)) return { slot: 0, size: 0, gap: 0 };
  const slot = plotSize / count;
  const frac = Math.min(0.94, Math.max(0.05, fill < 0.9 && sizes.barRatio > 0 ? sizes.barRatio : fill));
  // Bins touch, so only separate bars are held to the widest size.
  let size = frac < 0.9 ? Math.min(slot * frac, sizes.barMaxWidth) : slot * frac;
  if (count > 1 && slot > 3) size = Math.min(size, slot - 1);
  size = Math.floor(size * ratio + 0.02) / ratio;
  if (size < 1) size = Math.min(slot, 1);
  return { slot, size, gap: slot - size };
}

/** Bars that share their edges, such as histogram bins, with one hairline between them. */
export function binEdges(plotSize: number, count: number, i: number): { x: number; size: number } {
  const x = snap((i / count) * plotSize);
  const end = snap(((i + 1) / count) * plotSize);
  return { x, size: Math.max(1 / ratio, end - x - (end - x > 3 ? thin(sizes.gap / 2) : 0)) };
}

/**
 * Grouped bars: a pad between groups and a small fixed gap between series.
 * The series never spill into the next group. Bars and gaps are whole device pixels.
 */
export function groupedBarLayout(
  plotSize: number,
  groups: number,
  series: number,
): { slot: number; bar: number; innerGap: number; pad: number } {
  if (!(groups > 0) || !(series > 0) || !(plotSize > 0)) {
    return { slot: 0, bar: 0, innerGap: 0, pad: 0 };
  }
  const slot = plotSize / groups;
  const inner = slot * (sizes.barRatio || (series === 1 ? 0.72 : 0.78));
  const gaps = series - 1;
  let innerGap = gaps > 0 && inner / series >= 5 ? thin(sizes.gap) : 0;
  let bar = Math.floor(Math.min((inner - gaps * innerGap) / series, sizes.barMaxWidth) * ratio) / ratio;
  if (!(bar > 0)) {
    innerGap = 0;
    bar = inner / series;
  }
  const used = series * bar + gaps * innerGap;
  return { slot, bar, innerGap, pad: Math.max(0, (slot - used) / 2) };
}

/**
 * Fill a ring segment. `gap` is the distance in pixels to the next segment. It is the
 * same at the inner and outer edge, where an angle alone would make a wedge-shaped gap.
 */
export function fillWedge(
  ctx: Ctx,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  a0: number,
  a1: number,
  fill: Fill,
  gap = 0,
): void {
  let inner = rInner;
  let outer = rOuter;
  if (!(outer > 0)) return;
  if (inner < 0) inner = 0;
  if (inner > outer) {
    const swap = inner;
    inner = outer;
    outer = swap;
  }
  const sweep = a1 - a0;
  if (!(sweep > 1e-4)) return;
  const full = sweep >= TAU - 1e-3;
  ctx.beginPath();
  if (full && inner <= 0.5) {
    ctx.arc(cx, cy, outer, 0, TAU);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    return;
  }
  if (full) {
    ctx.arc(cx, cy, outer, 0, TAU);
    ctx.moveTo(cx + inner, cy);
    ctx.arc(cx, cy, inner, TAU, 0, true);
    ctx.fillStyle = fill;
    ctx.fill("evenodd");
    return;
  }
  const half = Math.max(0, gap) / 2;
  const cutOuter = Math.min(sweep * 0.45, half / outer);
  ctx.arc(cx, cy, outer, a0 + cutOuter, a1 - cutOuter);
  if (inner > 0.5) {
    const cutInner = Math.min(sweep * 0.45, half / inner);
    ctx.arc(cx, cy, inner, a1 - cutInner, a0 + cutInner, true);
  } else {
    // The tip of a pie slice moves out along its middle, so the gap stays parallel.
    const reach =
      half > 0 ? Math.min(outer * 0.3, half / Math.max(0.05, Math.sin(Math.min(sweep, Math.PI) / 2))) : 0;
    const middle = (a0 + a1) / 2;
    ctx.lineTo(cx + Math.cos(middle) * reach, cy + Math.sin(middle) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/**
 * Circular progress stroke. A full turn is a closed circle with butt caps so
 * the join does not gap or bulge. Partial arcs use round caps inset by the
 * cap radius so the painted ends still match the data angles.
 */
export function strokeRing(
  ctx: Ctx,
  cx: number,
  cy: number,
  radius: number,
  frac: number,
  width: number,
  color: string,
  track = "",
): void {
  if (!(radius > 0) || !(width > 0)) return;
  const f = Math.max(0, Math.min(1, frac)) * pop.share;
  ctx.lineWidth = width;
  ctx.lineCap = "butt";
  if (track) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.strokeStyle = track;
    ctx.stroke();
  }
  if (f <= 0) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  if (f >= 0.999) {
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
    return;
  }
  const start = -Math.PI / 2;
  const sweep = f * TAU;
  const cap = width / 2 / radius;
  if (sweep > cap * 2 + 0.02) {
    ctx.lineCap = "round";
    ctx.arc(cx, cy, radius, start + cap, start + sweep - cap);
  } else {
    ctx.arc(cx, cy, radius, start, start + sweep);
  }
  ctx.stroke();
  ctx.lineCap = "butt";
}

export interface StackPiece {
  size: number;
  fillStyle: Fill;
}

/**
 * One vertical stack sitting on `baseline` (canvas y). Positive pieces grow upward,
 * negative pieces downward. The free ends are rounded, the baseline stays square, and
 * a hairline of the card shows between pieces. All edges are whole device pixels.
 */
export function fillStackedColumn(
  ctx: Ctx,
  x: number,
  baseline: number,
  width: number,
  pieces: readonly StackPiece[],
  radius = 4,
): void {
  const base = snap(baseline);
  fillStack(ctx, pieces, width, radius, (from, to, last, r) => {
    const up = to > from;
    const corner = last ? r : 0;
    roundRect(
      ctx,
      x,
      base - to,
      width,
      to - from,
      up ? { tl: corner, tr: corner } : { bl: corner, br: corner },
    );
  });
}

/** Horizontal stack growing from `origin`: positive pieces to the right, negative ones to the left. */
export function fillStackedRow(
  ctx: Ctx,
  y: number,
  origin: number,
  height: number,
  pieces: readonly StackPiece[],
  radius = 4,
): void {
  const base = snap(origin);
  fillStack(ctx, pieces, height, radius, (from, to, last, r) => {
    const right = to > from;
    const corner = last ? r : 0;
    roundRect(
      ctx,
      base + from,
      y,
      to - from,
      height,
      right ? { tr: corner, br: corner } : { tl: corner, bl: corner },
    );
  });
}

function fillStack(
  ctx: Ctx,
  pieces: readonly StackPiece[],
  cross: number,
  radius: number,
  trace: (from: number, to: number, last: boolean, radius: number) => void,
): void {
  if (!(Math.abs(cross) > 0)) return;
  for (const sign of [1, -1]) {
    const parts = pieces.filter((p) => Number.isFinite(p.size) && p.size * sign > 0.2);
    let from = 0;
    parts.forEach((part, i) => {
      const last = i === parts.length - 1;
      const to = from + Math.abs(part.size);
      const size = snap(to) - snap(from);
      const gap = !last && size > hair() * 2 ? Math.min(size - hair(), thin(sizes.gap / 2)) : 0;
      if (size > 0 && part.fillStyle) {
        trace(sign * snap(from), sign * (snap(to) - gap), last, fitRadius(cross, size, radius));
        ctx.fillStyle = part.fillStyle;
        ctx.fill();
      }
      from = to;
    });
  }
}

/**
 * Decide which axis labels can be drawn without overlapping: every label, else every
 * second, every third, and so on, so the ones that stay are evenly spaced. When not
 * even three fit, the two ends are kept.
 */
export function cullAxisLabels(
  widths: readonly number[],
  xs: readonly number[],
  aligns: readonly CanvasTextAlign[],
  gap = 8,
): boolean[] {
  const n = Math.min(widths.length, xs.length, aligns.length);
  const keep = new Array<boolean>(n).fill(false);
  const box = (i: number): { left: number; right: number } => {
    const width = widths[i] ?? 0;
    const x = xs[i] ?? 0;
    const align = aligns[i] ?? "center";
    const left = align === "left" ? x : align === "right" ? x - width : x - width / 2;
    return { left, right: left + width };
  };
  if (n === 0) return keep;
  for (let step = 1; step * 2 < n || step === 1; step++) {
    let fits = true;
    for (let i = step; i < n && fits; i += step) fits = box(i).left >= box(i - step).right + gap;
    if (!fits) continue;
    for (let i = 0; i < n; i += step) keep[i] = true;
    return keep;
  }
  keep[0] = true;
  if (n > 1 && box(n - 1).left >= box(0).right + 2) keep[n - 1] = true;
  return keep;
}

/** Column of a candle around `x`: a crisp wick at `mid` and a body of whole device pixels, centered on it. */
export function candleBox(x: number, width: number, line = 1): { mid: number; x: number; w: number } {
  const wick = Math.max(1, Math.round(hair(line) * ratio));
  let body = Math.max(wick, Math.round(width * ratio));
  if ((body - wick) % 2 !== 0) body = body > wick + 1 ? body - 1 : body + 1;
  const mid = crisp(x, line);
  return { mid, x: mid - body / ratio / 2, w: body / ratio };
}
