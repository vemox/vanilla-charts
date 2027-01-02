import {
  blockSize,
  buildIndex,
  type IndexLevel,
  type NumberArray,
  readBlocks,
  readRange,
  type SeriesIndex,
} from "./arrays.ts";
import { hair, NONE, pixelRatio } from "./draw.ts";
import { LEAF } from "./levels.ts";
import type { Pages } from "./pages.ts";
import { ColumnPen, strokePlaces } from "./pixels.ts";

type Ctx = CanvasRenderingContext2D;

/** One series as the drawing code reads it: all rows, or an index with pages of rows. */
export interface Source {
  count: number;
  index: SeriesIndex;
  values: NumberArray | null;
  pages: Pages | null;
}

export function sourceOf(values: NumberArray, index?: SeriesIndex): Source {
  if (index && index.count !== values.length)
    throw new RangeError(`The index covers ${index.count} rows, the array has ${values.length}`);
  return { count: values.length, values, index: index ?? buildIndex(values), pages: null };
}

/** What one draw reads of a series: rows one by one, or blocks of `size` rows. */
export interface Stretch {
  /** First row, or first block. */
  first: number;
  count: number;
  size: number;
  blocks: IndexLevel | null;
  /** The rows from `first` on, when there are no blocks. */
  rows: NumberArray | null;
  /** Rows on one device pixel. */
  crowd: number;
  /** Coarser than it should be, because rows are still on their way. */
  coarse: boolean;
}

const WHOLE = 1 << 20;

/** Read rows `from` to `to` for `width` device pixels. `spare` rows more on each side keep a curve steady. */
export function readStretch(source: Source, from: number, to: number, width: number, spare = 1): Stretch {
  const total = source.count;
  const crowd = (to - from) / Math.max(1, width);
  const leaf = source.index.levels[0]?.size ?? Infinity;
  let size = blockSize(crowd);
  const reach = () => {
    const first = Math.max(0, Math.floor(from / size) - spare);
    const last = Math.min(Math.ceil(total / size) - 1, Math.ceil(to / size) + spare);
    return { first, count: Math.max(0, last - first + 1) };
  };
  let { first, count } = reach();
  let { values } = source;
  /** Row that `values[0]` stands for. */
  let zero = 0;
  let coarse = false;
  if (size < leaf && leaf > LEAF && count * size > WHOLE) {
    values = null;
    coarse = true;
    size = leaf;
    ({ first, count } = reach());
  } else if (!values && size < leaf) {
    zero = first * size;
    values = source.pages?.window(zero, Math.min(total, (first + count) * size)) ?? null;
    if (!values && leaf < Infinity) {
      coarse = true;
      size = leaf;
      ({ first, count } = reach());
    }
  }
  const part = { count, size, crowd, coarse };
  if (size > 1 || !values) {
    const blocks = readBlocks(values ?? [], source.index, first, count, size, zero);
    return { ...part, first, blocks, rows: null };
  }
  const rows =
    zero === first && !Array.isArray(values) ? values : values.slice(first - zero, first - zero + count);
  return { ...part, first, blocks: null, rows };
}

/** Lowest and highest value of rows `from` up to `to`. Exact to the block where rows are not loaded. */
export function rangeOf(source: Source, from: number, to: number): [number, number] {
  if (source.values) return readRange(source.values, source.index, from, to);
  const leaf = source.index.levels[0]?.size ?? 1;
  if (to - from < Math.min(leaf * 8, WHOLE)) {
    const rows = source.pages?.window(from, to);
    if (rows) return readRange(rows, { count: rows.length, levels: [] }, 0, rows.length);
  }
  const first = Math.floor(from / leaf) * leaf;
  const last = Math.min(Math.ceil(source.count / leaf), Math.ceil(to / leaf)) * leaf;
  return readRange([], source.index, first, last);
}

/** Place of a block's middle, in rows. */
export function middle(stretch: Stretch, i: number): number {
  return (stretch.first + i + 0.5) * stretch.size - 0.5;
}

/**
 * How far a series has turned from a line into a band: 0 up to four rows on a pixel, 1 from sixteen.
 * In between both are drawn, so zooming never flips from one picture to the other.
 */
export function bandShare({ crowd, coarse }: Pick<Stretch, "crowd" | "coarse">): number {
  return coarse ? 1 : Math.min(1, Math.max(0, (Math.log2(crowd) - 2) / 2));
}

export type Place = (value: number) => number;

/** Rows on a device pixel from which a line is drawn column by column. */
export const COLUMNS = 1;

/** A line through every row, or through the lowest and highest value of every block. */
export function paintLine(
  ctx: Ctx,
  part: Stretch,
  x: Place,
  y: Place,
  color: string,
  width: number,
  alpha = 1,
): void {
  if (!(width > NONE) || !(alpha > 0)) return;
  const { blocks, rows, first, count } = part;
  ctx.globalAlpha = alpha;
  if (blocks || part.crowd >= COLUMNS) {
    const pen = new ColumnPen(ctx, color, width);
    if (blocks)
      for (let i = 0; i < count; i++) pen.span(x(middle(part, i)), y(blocks.max[i]), y(blocks.min[i]));
    else if (rows) for (let i = 0; i < count; i++) pen.to(x(first + i), y(rows[i]));
    pen.end();
  } else if (rows)
    strokePlaces(
      ctx,
      count,
      (i) => x(first + i),
      (i) => y(rows[i]),
      color,
      width,
    );
  ctx.globalAlpha = 1;
}

/** The mean of every block, or one edge of the band. */
export function paintLevel(
  ctx: Ctx,
  part: Stretch,
  level: "mean" | "min" | "max",
  x: Place,
  y: Place,
  color: string,
  width: number,
  alpha = 1,
): void {
  if (!part.blocks || !(width > NONE) || !(alpha > 0)) return;
  const values = part.blocks[level];
  ctx.globalAlpha = alpha;
  if (part.coarse && part.crowd < part.size)
    strokePlaces(
      ctx,
      part.count,
      (i) => x(middle(part, i)),
      (i) => y(values[i]),
      color,
      width,
    );
  else {
    const pen = new ColumnPen(ctx, color, width);
    for (let i = 0; i < part.count; i++) pen.to(x(middle(part, i)), y(values[i]));
    pen.end();
  }
  ctx.globalAlpha = 1;
}

/**
 * The area between the lowest and the highest value, one upright bar for each device column.
 * A peak of one row is as strong at its tip as at its foot.
 */
export function paintBand(ctx: Ctx, part: Stretch, x: Place, y: Place, color: string, alpha: number): void {
  if (!part.blocks || !(alpha > 0)) return;
  const { min, max } = part.blocks;
  const ratio = pixelRatio();
  const line = hair();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  const left = (i: number) => Math.floor(x((part.first + i) * part.size - 0.5) * ratio);
  let from = left(0);
  let lo = NaN;
  let hi = NaN;
  for (let i = 0; i < part.count; i++) {
    if (max[i] === max[i]) {
      if (!(lo <= min[i])) lo = min[i];
      if (!(hi >= max[i])) hi = max[i];
    }
    const next = left(i + 1);
    if (next === from) continue;
    if (hi === hi) {
      const top = y(hi);
      ctx.fillRect(from / ratio, top, (next - from) / ratio, Math.max(line, y(lo) - top));
    }
    from = next;
    lo = hi = NaN;
  }
  ctx.globalAlpha = 1;
}

/** All of a crowded series: line, band, its edges, and the mean, each as strong as the crowd asks for. */
export function paintSeries(
  ctx: Ctx,
  part: Stretch,
  x: Place,
  y: Place,
  look: { color: string; band: string; bandOpacity: number; width: number },
): void {
  const share = bandShare(part);
  paintLine(ctx, part, x, y, look.color, look.width, 1 - share);
  if (share === 0) return;
  paintBand(ctx, part, x, y, look.band, share);
  // The edges keep a peak of a single row visible among millions.
  const edge = share * Math.min(1, look.bandOpacity * 1.6);
  paintLevel(ctx, part, "max", x, y, look.color, look.width, edge);
  paintLevel(ctx, part, "min", x, y, look.color, look.width, edge);
  paintLevel(ctx, part, "mean", x, y, look.color, look.width, share);
}

/** All rows as a small line, for the overview strip below a zoomed chart. */
export function drawOverview(
  ctx: Ctx,
  sources: readonly { source: Source; color: string }[],
  w: number,
  h: number,
  ratio: number,
): void {
  ctx.clearRect(0, 0, w, h);
  let lo = Infinity;
  let hi = -Infinity;
  const parts = sources.map(({ source, color }) => {
    const part = readStretch(source, 0, source.count - 1, w * ratio);
    const { blocks, rows, count } = part;
    for (let i = 0; i < count; i++) {
      const a = blocks ? blocks.min[i] : (rows?.[i] ?? NaN);
      const b = blocks ? blocks.max[i] : a;
      if (a < lo) lo = a;
      if (b > hi) hi = b;
    }
    return { source, color, part };
  });
  if (!(hi >= lo)) return;
  const room = 4;
  const y = (v: number) => (hi > lo ? room + ((hi - v) / (hi - lo)) * (h - room * 2) : h / 2);
  ctx.lineJoin = "round";
  for (const { source, color, part } of parts) {
    const x = (row: number) => (row / Math.max(1, source.count - 1)) * w;
    const share = bandShare(part);
    paintLine(ctx, part, x, y, color, 1, 1 - share);
    paintBand(ctx, part, x, y, color, share);
  }
}
