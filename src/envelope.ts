import {
  blockSize,
  buildIndex,
  type IndexLevel,
  type NumberArray,
  readBlocks,
  type SeriesIndex,
} from "./arrays.ts";

/** One series as the drawing code reads it. */
export interface Source {
  values: NumberArray;
  index: SeriesIndex;
}

export function sourceOf(values: NumberArray, index?: SeriesIndex): Source {
  if (index && index.count !== values.length)
    throw new RangeError(`The index covers ${index.count} rows, the array has ${values.length}`);
  return { values, index: index ?? buildIndex(values) };
}

/** What one draw reads of a series: rows one by one, or blocks of `size` rows. */
export interface Stretch {
  /** First row, or first block. */
  first: number;
  count: number;
  size: number;
  blocks: IndexLevel | null;
  /** Rows on one device pixel. */
  crowd: number;
}

/** Read rows `from` to `to` for `width` device pixels. `spare` rows more on each side keep a curve steady. */
export function readStretch(source: Source, from: number, to: number, width: number, spare = 1): Stretch {
  const total = source.values.length;
  const crowd = (to - from) / Math.max(1, width);
  const size = blockSize(crowd);
  const first = Math.max(0, Math.floor(from / size) - spare);
  const last = Math.min(Math.ceil(total / size) - 1, Math.ceil(to / size) + spare);
  const count = Math.max(0, last - first + 1);
  const blocks = size > 1 ? readBlocks(source.values, source.index, first, count, size) : null;
  return { first, count, size, blocks, crowd };
}

/** Place of a block's middle, in rows. */
export function middle(stretch: Stretch, i: number): number {
  return (stretch.first + i + 0.5) * stretch.size - 0.5;
}

/**
 * How far a series has turned from a line into a band: 0 up to four rows on a pixel, 1 from sixteen.
 * In between both are drawn, so zooming never flips from one picture to the other.
 */
export function bandShare(crowd: number): number {
  return Math.min(1, Math.max(0, (Math.log2(crowd) - 2) / 2));
}

type Place = (value: number) => number;

/** A line through every row, or through the lowest and highest value of every block. */
export function traceLine(
  ctx: CanvasRenderingContext2D,
  source: Source,
  part: Stretch,
  x: Place,
  y: Place,
): void {
  let open = false;
  let before = 0;
  const { values } = source;
  for (let i = 0; i < part.count; i++) {
    const at = x(part.blocks ? middle(part, i) : part.first + i);
    const a = part.blocks ? part.blocks.max[i] : values[part.first + i];
    if (a - a !== 0) {
      open = false;
      continue;
    }
    let one = y(a);
    let two = part.blocks ? y(part.blocks.min[i]) : one;
    // Go to the nearer end first. The line then has no needless strokes back and forth.
    if (open && Math.abs(two - before) < Math.abs(one - before)) [one, two] = [two, one];
    if (open) ctx.lineTo(at, one);
    else ctx.moveTo(at, one);
    if (two !== one) ctx.lineTo(at, two);
    before = two;
    open = true;
  }
}

/** The mean of every block as a line. */
export function traceMean(ctx: CanvasRenderingContext2D, part: Stretch, x: Place, y: Place): void {
  if (!part.blocks) return;
  let open = false;
  for (let i = 0; i < part.count; i++) {
    const v = part.blocks.mean[i];
    if (v !== v) {
      open = false;
      continue;
    }
    if (open) ctx.lineTo(x(middle(part, i)), y(v));
    else ctx.moveTo(x(middle(part, i)), y(v));
    open = true;
  }
}

/** One edge of the band: the lowest or the highest value of every block. */
export function traceEdge(
  ctx: CanvasRenderingContext2D,
  part: Stretch,
  edge: "min" | "max",
  x: Place,
  y: Place,
): void {
  if (!part.blocks) return;
  const values = part.blocks[edge];
  let open = false;
  for (let i = 0; i < part.count; i++) {
    const v = values[i];
    if (v !== v) {
      open = false;
      continue;
    }
    if (open) ctx.lineTo(x(middle(part, i)), y(v));
    else ctx.moveTo(x(middle(part, i)), y(v));
    open = true;
  }
}

/**
 * The area between the lowest and the highest value of every block. Each block is a column
 * of its full width, so a peak of one row is as strong at its tip as at its foot.
 */
export function traceBand(ctx: CanvasRenderingContext2D, part: Stretch, x: Place, y: Place): void {
  if (!part.blocks) return;
  const { min, max } = part.blocks;
  const left = (i: number) => x((part.first + i) * part.size - 0.5);
  for (let i = 0; i < part.count; i++) {
    if (max[i] !== max[i]) continue;
    let end = i;
    while (end + 1 < part.count && max[end + 1] === max[end + 1]) end++;
    ctx.moveTo(left(i), y(max[i]));
    for (let k = i; k <= end; k++) {
      ctx.lineTo(left(k), y(max[k]));
      ctx.lineTo(left(k + 1), y(max[k]));
    }
    for (let k = end; k >= i; k--) {
      ctx.lineTo(left(k + 1), y(min[k]));
      ctx.lineTo(left(k), y(min[k]));
    }
    ctx.closePath();
    i = end;
  }
}

/** All rows as a small line, for the overview strip below a zoomed chart. */
export function drawOverview(
  ctx: CanvasRenderingContext2D,
  sources: readonly { source: Source; color: string }[],
  w: number,
  h: number,
  ratio: number,
): void {
  ctx.clearRect(0, 0, w, h);
  let lo = Infinity;
  let hi = -Infinity;
  const parts = sources.map(({ source, color }) => {
    const part = readStretch(source, 0, source.values.length - 1, w * ratio);
    const { blocks, first, count } = part;
    for (let i = 0; i < count; i++) {
      const a = blocks ? blocks.min[i] : source.values[first + i];
      const b = blocks ? blocks.max[i] : a;
      if (a < lo) lo = a;
      if (b > hi) hi = b;
    }
    return { source, color, part };
  });
  if (!(hi >= lo)) return;
  const room = 4;
  const y = (v: number) => (hi > lo ? room + ((hi - v) / (hi - lo)) * (h - room * 2) : h / 2);
  for (const { source, color, part } of parts) {
    const x = (row: number) => (row / Math.max(1, source.values.length - 1)) * w;
    const band = bandShare(part.crowd);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 1;
    ctx.lineJoin = "round";
    if (band < 1) {
      ctx.globalAlpha = 1 - band;
      ctx.beginPath();
      traceLine(ctx, source, part, x, y);
      ctx.stroke();
    }
    if (band > 0) {
      ctx.globalAlpha = band * 0.6;
      ctx.beginPath();
      traceBand(ctx, part, x, y);
      ctx.fill();
      ctx.beginPath();
      traceEdge(ctx, part, "max", x, y);
      traceEdge(ctx, part, "min", x, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
