import type { Point } from "./types.ts";

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient | CanvasPattern;

const textWidthCache = new Map<string, number>();

export function measureText(ctx: Ctx, font: string, text: string): number {
  const key = font + "\0" + text;
  const hit = textWidthCache.get(key);
  if (hit !== undefined) return hit;
  const prev = ctx.font;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  ctx.font = prev;
  if (textWidthCache.size > 4000) textWidthCache.clear();
  textWidthCache.set(key, w);
  return w;
}

export function clearTextCache(): void {
  textWidthCache.clear();
}

/** Stroke-aligned half-pixel coordinate for 1px lines. */
export function crisp(v: number): number {
  return Math.round(v) + 0.5;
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

export function fillSmoothBand(ctx: Ctx, topPts: readonly Point[], botPts: readonly Point[]): void {
  if (topPts.length < 2 || botPts.length < 2) return;
  ctx.beginPath();
  traceSmooth(ctx, topPts, false, true);
  traceSmooth(ctx, botPts, true, false);
  ctx.closePath();
}

function traceSmooth(ctx: Ctx, pts: readonly Point[], reverse: boolean, move: boolean): void {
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
  let acc = start;
  for (let k = 0; k < active.length; k++) {
    const i = active[k];
    const sweep = (clean[i] / total) * usable;
    out.push({ index: i, a0: acc, a1: acc + sweep });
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

/** Proportional cell inset. The gap is capped so large cells stay tight. */
export function cellBox(
  x: number,
  y: number,
  w: number,
  h: number,
): { x: number; y: number; w: number; h: number; r: number } {
  const gx = Math.min(Math.max(0, w) * 0.14, 3);
  const gy = Math.min(Math.max(0, h) * 0.14, 3);
  const iw = Math.max(0, w - gx);
  const ih = Math.max(0, h - gy);
  return {
    x: x + (w - iw) / 2,
    y: y + (h - ih) / 2,
    w: iw,
    h: ih,
    r: fitRadius(iw, ih, Math.min(iw, ih) * 0.2),
  };
}

/** True when the pointer is on the painted cell, not the gutter `cellBox` cuts out. */
export function pointInCell(mx: number, my: number, x: number, y: number, w: number, h: number): boolean {
  const box = cellBox(x, y, w, h);
  return mx >= box.x && my >= box.y && mx <= box.x + box.w && my <= box.y + box.h;
}

/** Equal slots. `fill` is the fraction of each slot occupied by the bar. */
export function bandLayout(
  plotSize: number,
  count: number,
  fill = 0.72,
): { slot: number; size: number; gap: number } {
  if (!(count > 0) || !(plotSize > 0)) return { slot: 0, size: 0, gap: 0 };
  const slot = plotSize / count;
  const frac = Math.min(0.94, Math.max(0.45, fill));
  let size = slot * frac;
  let gap = slot - size;
  if (count > 1 && gap < 1 && slot > 3) {
    gap = 1;
    size = slot - gap;
  }
  if (size < 1) {
    size = Math.min(slot, 1);
    gap = Math.max(0, slot - size);
  }
  return { slot, size, gap };
}

/**
 * Grouped bars: a proportional pad between groups and a smaller proportional
 * gap between series. The series never spill into the next group.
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
  const inner = slot * (series === 1 ? 0.72 : 0.8);
  const gapFactor = 0.22;
  const bar = inner / (series + Math.max(0, series - 1) * gapFactor);
  const innerGap = series > 1 ? bar * gapFactor : 0;
  const used = series * bar + Math.max(0, series - 1) * innerGap;
  return { slot, bar, innerGap, pad: Math.max(0, (slot - used) / 2) };
}

export function fillWedge(
  ctx: Ctx,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  a0: number,
  a1: number,
  fill: Fill,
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
  ctx.arc(cx, cy, outer, a0, a1);
  if (inner > 0.5) ctx.arc(cx, cy, inner, a1, a0, true);
  else ctx.lineTo(cx, cy);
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
  const f = Math.max(0, Math.min(1, frac));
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
 * One vertical stack sitting on `baseline` (canvas y).
 * Positive pieces grow upward, negative pieces downward. When both signs are
 * present the baseline edge stays square so the two piles meet flush; every
 * other outer corner is rounded. A subpixel overlap kills the antialiased
 * hairline without moving the measured boundary by more than a pixel.
 */
export function fillStackedColumn(
  ctx: Ctx,
  x: number,
  baseline: number,
  width: number,
  pieces: readonly StackPiece[],
  radius = 4,
): void {
  const pos: StackPiece[] = [];
  const neg: StackPiece[] = [];
  for (const piece of pieces) {
    if (!Number.isFinite(piece.size) || Math.abs(piece.size) <= 0.2) continue;
    if (piece.size > 0) pos.push(piece);
    else neg.push({ size: -piece.size, fillStyle: piece.fillStyle });
  }
  const both = pos.length > 0 && neg.length > 0;
  if (pos.length) {
    fillStack(
      ctx,
      pos,
      width,
      radius,
      (total, r) => {
        roundRect(ctx, x, baseline - total, width, total, both ? { tl: r, tr: r, br: 0, bl: 0 } : r);
      },
      (offset, size, bleed) => {
        const cross = both && offset === 0 ? 0.5 : 0;
        ctx.rect(x, baseline - offset - size, width, size + bleed + cross);
      },
    );
  }
  if (neg.length) {
    fillStack(
      ctx,
      neg,
      width,
      radius,
      (total, r) => {
        roundRect(ctx, x, baseline, width, total, both ? { tl: 0, tr: 0, br: r, bl: r } : r);
      },
      (offset, size, bleed) => {
        const cross = both && offset === 0 ? 0.5 : 0;
        ctx.rect(x, baseline + offset - bleed - cross, width, size + bleed + cross);
      },
    );
  }
}

/** Horizontal stack growing to the right from `origin`. */
export function fillStackedRow(
  ctx: Ctx,
  y: number,
  origin: number,
  height: number,
  pieces: readonly StackPiece[],
  radius = 4,
): void {
  fillStack(
    ctx,
    pieces,
    height,
    radius,
    (total, r) => {
      roundRect(ctx, origin, y, total, height, r);
    },
    (offset, size, bleed) => {
      ctx.rect(origin + offset - bleed, y, size + bleed, height);
    },
  );
}

function fillStack(
  ctx: Ctx,
  pieces: readonly StackPiece[],
  cross: number,
  radius: number,
  clip: (total: number, radius: number) => void,
  piece: (offset: number, size: number, bleed: number) => void,
): void {
  const parts = pieces.filter((p) => p.size > 0.2 && Number.isFinite(p.size));
  if (parts.length === 0 || !(Math.abs(cross) > 0)) return;
  const total = parts.reduce((sum, p) => sum + p.size, 0);
  if (!(total > 0)) return;
  const r = fitRadius(cross, total, radius);
  ctx.save();
  clip(total, r);
  ctx.clip();
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const size = parts[i].size;
    const bleed = i === 0 ? 0 : 0.75;
    ctx.beginPath();
    piece(offset, size, bleed);
    ctx.fillStyle = parts[i].fillStyle;
    ctx.fill();
    offset += size;
  }
  ctx.restore();
}

/**
 * Decide which axis labels can be drawn without overlapping.
 * The first and last labels are kept. A later label drops any middle label it
 * would collide with, including the last label versus its neighbors.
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
  let lastRight = -Infinity;
  for (let i = 0; i < n; i++) {
    const { left, right } = box(i);
    const must = i === 0 || i === n - 1;
    if (must || left > lastRight + gap) {
      keep[i] = true;
      lastRight = right;
    }
  }
  if (n > 1 && keep[n - 1]) {
    const last = box(n - 1);
    for (let i = 1; i < n - 1; i++) {
      if (!keep[i]) continue;
      if (box(i).right + gap > last.left) keep[i] = false;
    }
  }
  return keep;
}
