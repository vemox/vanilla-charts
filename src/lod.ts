/**
 * Level-of-detail, hit testing, and append retention.
 * Pure functions: no DOM, no chart instances. Decimated vertices are raw
 * source indices (min/max envelope), never invented samples.
 */
import { bandLayout } from "./draw.ts";

export interface SegmentHit {
  dist: number;
  x: number;
  y: number;
  /** 0 at the start point, 1 at the end point. */
  t: number;
}

export interface SeriesHit {
  sourceIndex: number;
  seriesIndex: number;
  dist: number;
  x: number;
  y: number;
  left: number;
  right: number;
}

export interface ScreenGrid {
  cols: number;
  rows: number;
  x0: number;
  y0: number;
  cell: number;
  /** Points stored in each cell. */
  counts: Uint32Array;
  /** Prefix sums, length cols*rows+1. */
  offsets: Uint32Array;
  indices: Uint32Array;
  placed: number;
}

export interface GridHit {
  index: number;
  dist: number;
  aggregateCount: number;
}

export interface Bin2D {
  cols: number;
  rows: number;
  counts: Uint32Array;
  /** First raw index in the bin, or -1. */
  first: Int32Array;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): SegmentHit {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = 0;
  if (len2 > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const x = ax + t * dx;
  const y = ay + t * dy;
  return { dist: Math.hypot(px - x, py - y), x, y, t };
}

/**
 * Min/max envelope. Keeps the first and last index and, in every bucket,
 * the minimum and the maximum in index order so spikes survive.
 * Output length is at most `target` and is strictly increasing.
 */
export function decimateMinMax(n: number, yAt: (index: number) => number, target: number): number[] {
  if (n <= 0) return [];
  const want = Math.max(2, target | 0);
  if (n <= want) {
    const all = new Array<number>(n);
    for (let i = 0; i < n; i++) all[i] = i;
    return all;
  }
  const buckets = Math.floor((want - 2) / 2);
  if (buckets < 1) return [0, n - 1];
  const out: number[] = [0];
  const interior = n - 2;
  for (let b = 0; b < buckets; b++) {
    const start = 1 + Math.floor((b * interior) / buckets);
    const end = 1 + Math.floor(((b + 1) * interior) / buckets);
    let minI = -1;
    let maxI = -1;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = start; i < end; i++) {
      const v = yAt(i);
      if (!Number.isFinite(v)) continue;
      if (v < minV) {
        minV = v;
        minI = i;
      }
      if (v > maxV) {
        maxV = v;
        maxI = i;
      }
    }
    if (minI < 0) continue;
    if (maxI === minI) out.push(minI);
    else if (minI < maxI) {
      out.push(minI);
      out.push(maxI);
    } else {
      out.push(maxI);
      out.push(minI);
    }
  }
  out.push(n - 1);
  const uniq: number[] = [];
  let prev = -1;
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== prev) {
      uniq.push(out[i]);
      prev = out[i];
    }
  }
  return uniq;
}

/**
 * Largest-triangle-three-buckets. Keeps the first and last index.
 * Better for a smooth trend than min/max; it can drop a one-sample spike.
 * Use `decimateMinMax` when spikes must survive.
 */
export function decimateLttb(n: number, yAt: (index: number) => number, target: number): number[] {
  if (n <= 0) return [];
  const want = Math.max(2, target | 0);
  if (n <= want) {
    const all = new Array<number>(n);
    for (let i = 0; i < n; i++) all[i] = i;
    return all;
  }
  const out = new Array<number>(want);
  out[0] = 0;
  out[want - 1] = n - 1;
  const bucket = (n - 2) / (want - 2);
  let prev = 0;
  for (let i = 0; i < want - 2; i++) {
    const rangeStart = Math.floor(i * bucket) + 1;
    const rangeEnd = Math.min(n - 1, Math.floor((i + 1) * bucket) + 1);
    const nextStart = rangeEnd;
    const nextEnd = Math.min(n - 1, Math.floor((i + 2) * bucket) + 1);
    let avgX = 0;
    let avgY = 0;
    let count = 0;
    for (let j = nextStart; j < nextEnd; j++) {
      const y = yAt(j);
      if (!Number.isFinite(y)) continue;
      avgX += j;
      avgY += y;
      count++;
    }
    if (count > 0) {
      avgX /= count;
      avgY /= count;
    } else {
      avgX = nextStart;
      avgY = yAt(Math.min(nextStart, n - 1));
    }
    const ax = prev;
    const ay = yAt(prev);
    let best = rangeStart;
    let bestArea = -1;
    const end = Math.max(rangeStart + 1, rangeEnd);
    for (let j = rangeStart; j < end; j++) {
      const y = yAt(j);
      if (!Number.isFinite(y)) continue;
      const area = Math.abs((ax - avgX) * (y - ay) - (ax - j) * (avgY - ay));
      if (area > bestArea) {
        bestArea = area;
        best = j;
      }
    }
    out[i + 1] = best;
    prev = best;
  }
  const uniq: number[] = [];
  let last = -1;
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (v > last && v < n) {
      uniq.push(v);
      last = v;
    }
  }
  if (uniq[uniq.length - 1] !== n - 1) uniq.push(n - 1);
  return uniq;
}

/** Union of per-series min/max envelopes so one series' spike is not dropped. */
export function decimateUnion(
  n: number,
  seriesCount: number,
  yAt: (series: number, index: number) => number,
  target: number,
): number[] {
  if (n <= 0) return [];
  const series = seriesCount > 0 ? seriesCount : 1;
  if (series === 1) return decimateMinMax(n, (i) => yAt(0, i), target);
  const want = Math.max(2, target | 0);
  if (n <= want) {
    const all = new Array<number>(n);
    for (let i = 0; i < n; i++) all[i] = i;
    return all;
  }
  const mark = new Uint8Array(n);
  let count = 0;
  for (let s = 0; s < series; s++) {
    const idx = decimateMinMax(n, (i) => yAt(s, i), want);
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k];
      if (mark[i] === 0) {
        mark[i] = 1;
        count++;
      }
    }
  }
  const out = new Array<number>(count);
  let w = 0;
  for (let i = 0; i < n; i++) if (mark[i]) out[w++] = i;
  return out;
}

/**
 * Distance from a pointer to a monotonic polyline (indices increase, xAt increases).
 * Checks only the segments around the pointer's x, so cost is O(log m + series),
 * not O(raw points). The returned source index is a vertex of that polyline.
 */
export function nearestSeriesSegment(
  px: number,
  py: number,
  indices: ArrayLike<number>,
  xAt: (source: number) => number,
  yAt: (series: number, source: number) => number,
  seriesCount: number,
  tolerance: number,
): SeriesHit | null {
  const m = indices.length;
  if (m === 0 || !(seriesCount > 0) || !(tolerance >= 0)) return null;
  if (m === 1) {
    const src = indices[0];
    const x = xAt(src);
    let best: SeriesHit | null = null;
    for (let s = 0; s < seriesCount; s++) {
      const y = yAt(s, src);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const dist = Math.hypot(px - x, py - y);
      if (dist <= tolerance && (!best || dist < best.dist)) {
        best = { sourceIndex: src, seriesIndex: s, dist, x, y, left: src, right: src };
      }
    }
    return best;
  }
  let lo = 0;
  let hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xAt(indices[mid]) < px) lo = mid + 1;
    else hi = mid;
  }
  const start = Math.max(0, lo - 2);
  const end = Math.min(m - 2, lo + 1);
  let best: SeriesHit | null = null;
  for (let k = start; k <= end; k++) {
    const i0 = indices[k];
    const i1 = indices[k + 1];
    const ax = xAt(i0);
    const bx = xAt(i1);
    for (let s = 0; s < seriesCount; s++) {
      const ay = yAt(s, i0);
      const by = yAt(s, i1);
      if (!Number.isFinite(ax) || !Number.isFinite(bx) || !Number.isFinite(ay) || !Number.isFinite(by))
        continue;
      const hit = distToSegment(px, py, ax, ay, bx, by);
      if (hit.dist <= tolerance && (!best || hit.dist < best.dist)) {
        best = {
          sourceIndex: hit.t < 0.5 ? i0 : i1,
          seriesIndex: s,
          dist: hit.dist,
          x: hit.x,
          y: hit.y,
          left: i0,
          right: i1,
        };
      }
    }
  }
  return best;
}

function cubic(a: number, b: number, c: number, d: number, t: number): number {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

/**
 * Samples the same Catmull-Rom-style bezier used by `drawSmoothPath`
 * (control points at 1/6 of the neighbor delta). Intended for short series.
 * For long series, decimate first and call `nearestSeriesSegment`.
 */
export function nearestSmoothSeries(
  px: number,
  py: number,
  n: number,
  xAt: (index: number) => number,
  yAt: (series: number, index: number) => number,
  seriesCount: number,
  tolerance: number,
): SeriesHit | null {
  if (n <= 0 || !(seriesCount > 0)) return null;
  if (n === 1) return nearestSeriesSegment(px, py, [0], xAt, yAt, seriesCount, tolerance);
  let best: SeriesHit | null = null;
  const samples = [0, 0.25, 0.5, 0.75, 1];
  for (let s = 0; s < seriesCount; s++) {
    for (let i = 0; i < n - 1; i++) {
      const i0 = i === 0 ? 0 : i - 1;
      const i3 = i + 2 >= n ? n - 1 : i + 2;
      const x0 = xAt(i0);
      const x1 = xAt(i);
      const x2 = xAt(i + 1);
      const x3 = xAt(i3);
      const y0 = yAt(s, i0);
      const y1 = yAt(s, i);
      const y2 = yAt(s, i + 1);
      const y3 = yAt(s, i3);
      if (![x0, x1, x2, x3, y0, y1, y2, y3].every(Number.isFinite)) continue;
      const c1x = x1 + (x2 - x0) / 6;
      const c1y = y1 + (y2 - y0) / 6;
      const c2x = x2 - (x3 - x1) / 6;
      const c2y = y2 - (y3 - y1) / 6;
      for (let k = 0; k < samples.length; k++) {
        const t = samples[k];
        const x = cubic(x1, c1x, c2x, x2, t);
        const y = cubic(y1, c1y, c2y, y2, t);
        const dist = Math.hypot(px - x, py - y);
        if (dist <= tolerance && (!best || dist < best.dist)) {
          best = {
            sourceIndex: t < 0.5 ? i : i + 1,
            seriesIndex: s,
            dist,
            x,
            y,
            left: i,
            right: i + 1,
          };
        }
      }
    }
  }
  return best;
}

/**
 * Step line: horizontal at the previous value, then vertical at the next x.
 * The horizontal run reports the left index (the value actually drawn).
 */
export function nearestStepHit(
  px: number,
  py: number,
  n: number,
  xAt: (index: number) => number,
  yAt: (index: number) => number,
  tolerance: number,
): SeriesHit | null {
  if (n <= 0) return null;
  if (n === 1) return nearestSeriesSegment(px, py, [0], xAt, (_series, src) => yAt(src), 1, tolerance);
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xAt(mid) < px) lo = mid + 1;
    else hi = mid;
  }
  let best: SeriesHit | null = null;
  const consider = (hit: SegmentHit, sourceIndex: number, left: number, right: number) => {
    if (hit.dist <= tolerance && (!best || hit.dist < best.dist)) {
      best = { sourceIndex, seriesIndex: 0, dist: hit.dist, x: hit.x, y: hit.y, left, right };
    }
  };
  for (let d = -1; d <= 1; d++) {
    const i = lo - 1 + d;
    if (i < 0 || i >= n - 1) continue;
    const ax = xAt(i);
    const bx = xAt(i + 1);
    const ay = yAt(i);
    const by = yAt(i + 1);
    if (![ax, bx, ay, by].every(Number.isFinite)) continue;
    const horizontal = distToSegment(px, py, ax, ay, bx, ay);
    consider(horizontal, i, i, i + 1);
    const vertical = distToSegment(px, py, bx, ay, bx, by);
    consider(vertical, vertical.t < 0.5 ? i : i + 1, i, i + 1);
  }
  return best;
}

/**
 * Hit the filled area between a monotonic polyline and a baseline, or the
 * stroke within `strokeTolerance` when the pointer is outside the fill.
 */
export function hitAreaBand(
  px: number,
  py: number,
  indices: ArrayLike<number>,
  xAt: (source: number) => number,
  yAt: (source: number) => number,
  baselineY: number,
  strokeTolerance: number,
): SeriesHit | null {
  const m = indices.length;
  if (m === 0) return null;
  if (m === 1) {
    return nearestSeriesSegment(px, py, indices, xAt, (_series, src) => yAt(src), 1, strokeTolerance);
  }
  let lo = 0;
  let hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xAt(indices[mid]) < px) lo = mid + 1;
    else hi = mid;
  }
  const k = Math.max(0, Math.min(m - 2, lo - 1));
  const i0 = indices[k];
  const i1 = indices[k + 1];
  const ax = xAt(i0);
  const bx = xAt(i1);
  const ay = yAt(i0);
  const by = yAt(i1);
  if (![ax, bx, ay, by, baselineY].every(Number.isFinite) || bx === ax) {
    return nearestSeriesSegment(px, py, indices, xAt, (_series, src) => yAt(src), 1, strokeTolerance);
  }
  const span = bx - ax;
  let t = (px - ax) / span;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const yLine = ay + t * (by - ay);
  const top = Math.min(yLine, baselineY);
  const bot = Math.max(yLine, baselineY);
  const insideX = px >= Math.min(ax, bx) - strokeTolerance && px <= Math.max(ax, bx) + strokeTolerance;
  const insideY = py >= top - strokeTolerance && py <= bot + strokeTolerance;
  const stroke = distToSegment(px, py, ax, ay, bx, by);
  if (insideX && insideY) {
    return {
      sourceIndex: t < 0.5 ? i0 : i1,
      seriesIndex: 0,
      dist: Math.min(stroke.dist, Math.abs(py - yLine)),
      x: ax + t * span,
      y: yLine,
      left: i0,
      right: i1,
    };
  }
  if (stroke.dist <= strokeTolerance) {
    return {
      sourceIndex: stroke.t < 0.5 ? i0 : i1,
      seriesIndex: 0,
      dist: stroke.dist,
      x: stroke.x,
      y: stroke.y,
      left: i0,
      right: i1,
    };
  }
  return null;
}

export function buildScreenGrid(
  n: number,
  xAt: (index: number) => number,
  yAt: (index: number) => number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  cell = 4,
): ScreenGrid {
  const size = cell > 0 ? cell : 4;
  const cols = Math.max(1, Math.ceil(Math.max(w, 1) / size));
  const rows = Math.max(1, Math.ceil(Math.max(h, 1) / size));
  const bins = cols * rows;
  const counts = new Uint32Array(bins);
  const cellOf = new Int32Array(n);
  let placed = 0;
  const x1 = x0 + w;
  const y1 = y0 + h;
  for (let i = 0; i < n; i++) {
    const x = xAt(i);
    const y = yAt(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < x0 || y < y0 || x >= x1 || y >= y1) {
      cellOf[i] = -1;
      continue;
    }
    const c = Math.min(cols - 1, Math.floor((x - x0) / size));
    const r = Math.min(rows - 1, Math.floor((y - y0) / size));
    const id = r * cols + c;
    cellOf[i] = id;
    counts[id]++;
    placed++;
  }
  const offsets = new Uint32Array(bins + 1);
  for (let i = 0; i < bins; i++) offsets[i + 1] = offsets[i] + counts[i];
  const indices = new Uint32Array(placed);
  const cursor = offsets.slice(0, bins);
  for (let i = 0; i < n; i++) {
    const id = cellOf[i];
    if (id < 0) continue;
    indices[cursor[id]++] = i;
  }
  return { cols, rows, x0, y0, cell: size, counts, offsets, indices, placed };
}

export function nearestInGrid(
  grid: ScreenGrid,
  px: number,
  py: number,
  radius: number,
  xAt: (index: number) => number,
  yAt: (index: number) => number,
): GridHit | null {
  if (!(radius >= 0) || grid.placed === 0) return null;
  const { cols, rows, x0, y0, cell, offsets, indices, counts } = grid;
  const c0 = Math.max(0, Math.floor((px - radius - x0) / cell));
  const c1 = Math.min(cols - 1, Math.floor((px + radius - x0) / cell));
  const r0 = Math.max(0, Math.floor((py - radius - y0) / cell));
  const r1 = Math.min(rows - 1, Math.floor((py + radius - y0) / cell));
  if (c1 < c0 || r1 < r0) return null;
  const r2 = radius * radius;
  let bestI = -1;
  let bestD = Infinity;
  let bestCount = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const id = r * cols + c;
      const a = offsets[id];
      const b = offsets[id + 1];
      for (let k = a; k < b; k++) {
        const i = indices[k];
        const dx = xAt(i) - px;
        const dy = yAt(i) - py;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2 && d2 < bestD) {
          bestD = d2;
          bestI = i;
          bestCount = counts[id];
        }
      }
    }
  }
  if (bestI < 0) return null;
  return { index: bestI, dist: Math.sqrt(bestD), aggregateCount: bestCount };
}

export function bin2d(
  n: number,
  xAt: (index: number) => number,
  yAt: (index: number) => number,
  cols: number,
  rows: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): Bin2D {
  const cx = Math.max(1, cols | 0);
  const cy = Math.max(1, rows | 0);
  const counts = new Uint32Array(cx * cy);
  const first = new Int32Array(cx * cy);
  first.fill(-1);
  const xSpan = maxX - minX;
  const ySpan = maxY - minY;
  for (let i = 0; i < n; i++) {
    const x = xAt(i);
    const y = yAt(i);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (!(xSpan > 0) || !(ySpan > 0)) continue;
    const tx = (x - minX) / xSpan;
    const ty = (y - minY) / ySpan;
    if (tx < 0 || ty < 0 || tx > 1 || ty > 1) continue;
    let c = Math.floor(tx * cx);
    let r = Math.floor(ty * cy);
    if (c >= cx) c = cx - 1;
    if (r >= cy) r = cy - 1;
    const id = r * cx + c;
    if (first[id] < 0) first[id] = i;
    counts[id]++;
  }
  return { cols: cx, rows: cy, counts, first, minX, maxX, minY, maxY };
}

/**
 * Append `incoming` onto `data`, then evict the oldest rows with a single
 * splice when a finite cap is set. `append` without a cap does not trim.
 * `rolling` uses `maxPoints` when it is a finite number >= 1.
 */
export function retainRows<T>(
  data: T[],
  incoming: readonly T[],
  mode: "append" | "rolling",
  maxPoints?: number,
): number {
  for (let i = 0; i < incoming.length; i++) data.push(incoming[i]);
  const cap = mode === "rolling" || maxPoints != null ? maxPoints : undefined;
  if (cap == null || !Number.isFinite(cap) || !(cap >= 1)) return 0;
  const limit = Math.floor(cap);
  if (data.length <= limit) return 0;
  const extra = data.length - limit;
  data.splice(0, extra);
  return extra;
}

function xEven(index: number, count: number, x0: number, width: number): number {
  if (count <= 1) return x0 + width / 2;
  return x0 + (index / (count - 1)) * width;
}

function sampleIndices(count: number, yAt: (index: number) => number): number[] {
  if (count > 2000) return decimateMinMax(count, yAt, 1600);
  const idx = new Array<number>(count);
  for (let i = 0; i < count; i++) idx[i] = i;
  return idx;
}

/** Nearest vertex on an evenly spaced polyline. -1 when the pointer misses the stroke. */
export function hitEvenPolyline(
  px: number,
  py: number,
  count: number,
  x0: number,
  width: number,
  yAt: (index: number) => number,
  tolerance = 14,
): number {
  if (count < 2 || !(width > 0)) return -1;
  const hit = nearestSeriesSegment(
    px,
    py,
    sampleIndices(count, yAt),
    (i) => xEven(i, count, x0, width),
    (_series, i) => yAt(i),
    1,
    tolerance,
  );
  return hit ? hit.sourceIndex : -1;
}

/** Shared-x hit across several evenly spaced series. -1 when every stroke is missed. */
export function hitEvenSeries(
  px: number,
  py: number,
  count: number,
  x0: number,
  width: number,
  seriesCount: number,
  yAt: (series: number, index: number) => number,
  tolerance = 14,
): number {
  if (count < 2 || !(width > 0) || !(seriesCount > 0)) return -1;
  const idx = sampleIndices(count, (i) => yAt(0, i));
  const hit = nearestSeriesSegment(
    px,
    py,
    idx,
    (i) => xEven(i, count, x0, width),
    yAt,
    seriesCount,
    tolerance,
  );
  return hit ? hit.sourceIndex : -1;
}

/**
 * Hit inside an area from the curve down (or up) to `baselineY`, including a
 * small stroke tolerance. -1 above the curve and outside the x range.
 */
export function hitEvenFill(
  px: number,
  py: number,
  count: number,
  x0: number,
  width: number,
  yAt: (index: number) => number,
  baselineY: number,
  tolerance = 8,
): number {
  if (count < 2 || !(width > 0)) return -1;
  const hit = hitAreaBand(
    px,
    py,
    sampleIndices(count, yAt),
    (i) => xEven(i, count, x0, width),
    yAt,
    baselineY,
    tolerance,
  );
  return hit ? hit.sourceIndex : -1;
}

/** Hit between two evenly spaced edges (range band, stack slice). */
export function hitEvenRibbon(
  px: number,
  py: number,
  count: number,
  x0: number,
  width: number,
  y0At: (index: number) => number,
  y1At: (index: number) => number,
  tolerance = 8,
): number {
  if (count < 2 || !(width > 0)) return -1;
  const xOf = (i: number) => xEven(i, count, x0, width);
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xOf(mid) < px) lo = mid + 1;
    else hi = mid;
  }
  const i1 = lo;
  const i0 = Math.max(0, i1 - 1);
  const ax = xOf(i0);
  const bx = xOf(i1);
  if (px < ax - tolerance || px > bx + tolerance) return -1;
  const span = bx - ax;
  const t = !(span > 0) ? 0 : Math.min(1, Math.max(0, (px - ax) / span));
  const ya = y0At(i0) + (y0At(i1) - y0At(i0)) * t;
  const yb = y1At(i0) + (y1At(i1) - y1At(i0)) * t;
  if (!Number.isFinite(ya) || !Number.isFinite(yb)) return -1;
  const top = Math.min(ya, yb) - tolerance;
  const bot = Math.max(ya, yb) + tolerance;
  if (py < top || py > bot) return -1;
  return t < 0.5 ? i0 : i1;
}

/**
 * Vertical bar. Misses the gap between bars and the empty space above or
 * below the painted rectangle. `topAt` is the canvas y of the value end.
 */
export function hitColumn(
  mx: number,
  my: number,
  x0: number,
  baselineY: number,
  plotW: number,
  count: number,
  topAt: (index: number) => number,
  fill = 0.72,
  pad = 3,
): number {
  if (count <= 0 || !(plotW > 0)) return -1;
  const band = bandLayout(plotW, count, fill);
  if (!(band.slot > 0) || !(band.size > 0)) return -1;
  const i = Math.floor((mx - x0) / band.slot);
  if (i < 0 || i >= count) return -1;
  const bx = x0 + i * band.slot + (band.slot - band.size) / 2;
  if (mx < bx - pad || mx > bx + band.size + pad) return -1;
  const top = topAt(i);
  if (!Number.isFinite(top) || !Number.isFinite(baselineY)) return -1;
  const y0 = Math.min(top, baselineY) - pad;
  const y1 = Math.max(top, baselineY) + pad;
  if (my < y0 || my > y1) return -1;
  return i;
}

/** Horizontal bar. Misses the gap between rows and the unpainted tail. */
export function hitRowBar(
  mx: number,
  my: number,
  y0: number,
  originX: number,
  plotH: number,
  count: number,
  endAt: (index: number) => number,
  fill = 0.62,
  pad = 3,
): number {
  if (count <= 0 || !(plotH > 0)) return -1;
  const band = bandLayout(plotH, count, fill);
  if (!(band.slot > 0) || !(band.size > 0)) return -1;
  const i = Math.floor((my - y0) / band.slot);
  if (i < 0 || i >= count) return -1;
  const by = y0 + i * band.slot + (band.slot - band.size) / 2;
  if (my < by - pad || my > by + band.size + pad) return -1;
  const end = endAt(i);
  if (!Number.isFinite(end) || !Number.isFinite(originX)) return -1;
  const x0 = Math.min(originX, end) - pad;
  const x1 = Math.max(originX, end) + pad;
  if (mx < x0 || mx > x1) return -1;
  return i;
}

/**
 * Vertical mark whose top and bottom both move (waterfall, box, win/loss).
 * Misses the gap between columns.
 */
export function hitColumnSpan(
  mx: number,
  my: number,
  x0: number,
  plotW: number,
  count: number,
  y0At: (index: number) => number,
  y1At: (index: number) => number,
  fill = 0.72,
  pad = 3,
): number {
  if (count <= 0 || !(plotW > 0)) return -1;
  const band = bandLayout(plotW, count, fill);
  if (!(band.slot > 0) || !(band.size > 0)) return -1;
  const i = Math.floor((mx - x0) / band.slot);
  if (i < 0 || i >= count) return -1;
  const bx = x0 + i * band.slot + (band.slot - band.size) / 2;
  if (mx < bx - pad || mx > bx + band.size + pad) return -1;
  const y0 = y0At(i);
  const y1 = y1At(i);
  if (!Number.isFinite(y0) || !Number.isFinite(y1)) return -1;
  if (my < Math.min(y0, y1) - pad || my > Math.max(y0, y1) + pad) return -1;
  return i;
}

/**
 * Step area. Between two x positions the fill holds the left value, then
 * steps vertically. -1 outside that fill and outside the stroke tolerance.
 */
export function hitEvenStep(
  px: number,
  py: number,
  count: number,
  x0: number,
  width: number,
  yAt: (index: number) => number,
  baselineY: number,
  tolerance = 8,
): number {
  if (count < 2 || !(width > 0)) return -1;
  const xOf = (i: number) => xEven(i, count, x0, width);
  const lastX = xOf(count - 1);
  if (px < xOf(0) - tolerance || px > lastX + tolerance) return -1;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xOf(mid) < px) lo = mid + 1;
    else hi = mid;
  }
  const i1 = Math.max(1, lo);
  const i0 = i1 - 1;
  const y0 = yAt(i0);
  const y1 = yAt(i1);
  if (!Number.isFinite(y0) || !Number.isFinite(baselineY)) return -1;
  const bx = xOf(i1);
  const onRiser =
    Number.isFinite(y1) &&
    Math.abs(px - bx) <= tolerance &&
    py >= Math.min(y0, y1) - tolerance &&
    py <= Math.max(y0, y1) + tolerance;
  const top = Math.min(y0, baselineY) - tolerance;
  const bot = Math.max(y0, baselineY) + tolerance;
  const onRun = py >= top && py <= bot && px <= bx + tolerance;
  if (!onRun && !onRiser) return -1;
  return onRiser && Math.abs(px - bx) <= Math.abs(px - xOf(i0)) ? i1 : i0;
}
