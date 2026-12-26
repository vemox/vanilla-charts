/**
 * Level-of-detail, hit testing, and append retention.
 * Pure functions: no DOM, no chart instances. Decimated vertices are raw
 * source indices (min/max envelope), never invented samples.
 */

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

/** The nearest point to (`px`, `py`) on the line from (`ax`, `ay`) to (`bx`, `by`), and its distance. */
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

/** Sort points into square cells of the plot. Points outside of it, or without a place, are left out. */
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

/** The point nearest to (`px`, `py`) within `radius`, or null. Only the cells around it are searched. */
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

/** Count points in a grid of `cols` by `rows` cells between the given limits. */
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

/** The pointer picks the nearest dot or line within this many pixels. */
export const REACH = 24;

/**
 * Index of the slot under the pointer, for bars and columns. The gaps between bars belong
 * to a slot too, so a pointer that crosses the chart always has a bar. -1 outside.
 */
export function slotAt(pointer: number, start: number, size: number, count: number): number {
  const at = Math.floor(((pointer - start) / size) * count);
  return size > 0 && at >= 0 && at < count ? at : -1;
}

/** Index of the nearest of `count` points spread evenly from `start` to `start + size`. -1 outside. */
export function pointAt(pointer: number, start: number, size: number, count: number): number {
  if (!(size > 0) || count < 2 || pointer < start - 12 || pointer > start + size + 12) return -1;
  return Math.min(count - 1, Math.max(0, Math.round(((pointer - start) / size) * (count - 1))));
}

/** Like `pointAt`, for a value that holds until the next point. */
export function stepAt(pointer: number, start: number, size: number, count: number): number {
  if (!(size > 0) || count < 2 || pointer < start - 12 || pointer > start + size + 12) return -1;
  return Math.min(count - 1, Math.max(0, Math.floor(((pointer - start) / size) * (count - 1) + 0.02)));
}
