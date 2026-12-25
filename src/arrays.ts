/**
 * Long series as plain arrays of numbers, with an index over them. The index holds the
 * lowest, highest, and mean value of every block of rows, in coarser and coarser blocks.
 * A draw reads a few blocks for each pixel, so it takes as long for a thousand rows as
 * for a hundred million.
 */

export type NumberArray =
  | Float32Array
  | Float64Array
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | readonly number[];

/** Rows of a line or area chart without one object per row. */
export interface SeriesArrays {
  /** The values of one series, or one array for each series. NaN is a gap. */
  y: NumberArray | readonly NumberArray[];
  /** x of the first row. Default 1. */
  start?: number;
  /** Distance in x from one row to the next. Default 1. */
  step?: number;
  /** x is a time in milliseconds. The axis and the tooltip then show dates. */
  time?: boolean;
  /** What `buildIndex` returned for each series. Without it the chart builds the index itself. */
  index?: SeriesIndex | readonly SeriesIndex[];
}

/** Lowest, highest, and mean value of blocks of `size` rows. An empty block holds NaN. */
export interface IndexLevel {
  size: number;
  min: Float32Array;
  max: Float32Array;
  mean: Float32Array;
}

/** Built by `buildIndex`. A plain object, so a worker can build it and post it to the page. */
export interface SeriesIndex {
  count: number;
  levels: IndexLevel[];
}

const LEAF = 64;
const FAN = 8;

const level = (size: number, blocks: number): IndexLevel => ({
  size,
  min: new Float32Array(blocks),
  max: new Float32Array(blocks),
  mean: new Float32Array(blocks),
});

/**
 * Index the values of one series. A hundred million rows take a few hundred milliseconds,
 * so for more than about ten million, call this in a worker.
 */
export function buildIndex(values: NumberArray): SeriesIndex {
  const count = values.length;
  const levels: IndexLevel[] = [];
  if (count <= LEAF) return { count, levels };
  const leaf = level(LEAF, Math.ceil(count / LEAF));
  readLeaves(values, leaf, count);
  levels.push(leaf);
  for (let below = leaf; below.min.length > FAN;) {
    const next = level(below.size * FAN, Math.ceil(below.min.length / FAN));
    for (let i = 0; i < next.min.length; i++) join(below, i * FAN, FAN, next, i);
    levels.push(next);
    below = next;
  }
  return { count, levels };
}

/** One function per call site keeps the loop fast for every kind of array. */
function readLeaves(values: NumberArray, leaf: IndexLevel, count: number): void {
  const { min, max, mean } = leaf;
  for (let block = 0, i = 0; block < min.length; block++) {
    const end = Math.min(count, i + LEAF);
    const rows = end - i;
    let lo = Infinity;
    let hi = -Infinity;
    let sum = 0;
    let gaps = 0;
    for (; i < end; i++) {
      const v = values[i];
      // `v - v` is 0 for a number and NaN for NaN and the infinities.
      if (v - v !== 0) {
        gaps++;
        continue;
      }
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      sum += v;
    }
    const empty = gaps === rows;
    min[block] = empty ? NaN : lo;
    max[block] = empty ? NaN : hi;
    mean[block] = empty ? NaN : sum / (rows - gaps);
  }
}

/** Put `count` blocks of `from` together into block `at` of `to`. */
function join(from: IndexLevel, first: number, count: number, to: IndexLevel, at: number): void {
  const end = Math.min(from.min.length, first + count);
  let lo = Infinity;
  let hi = -Infinity;
  let sum = 0;
  let used = 0;
  for (let i = first; i < end; i++) {
    const low = from.min[i];
    if (low !== low) continue;
    if (low < lo) lo = low;
    if (from.max[i] > hi) hi = from.max[i];
    sum += from.mean[i];
    used++;
  }
  to.min[at] = used > 0 ? lo : NaN;
  to.max[at] = used > 0 ? hi : NaN;
  to.mean[at] = used > 0 ? sum / used : NaN;
}

/**
 * Rows `first * size` and on in `count` blocks of `size` rows. `size` is a power of two,
 * so blocks start at the same rows wherever the view stands and nothing shimmers while it moves.
 */
export function readBlocks(
  values: NumberArray,
  index: SeriesIndex,
  first: number,
  count: number,
  size: number,
): IndexLevel {
  const out = level(size, count);
  let source: IndexLevel | null = null;
  for (const candidate of index.levels) if (candidate.size <= size) source = candidate;
  if (source) {
    const fold = size / source.size;
    for (let i = 0; i < count; i++) join(source, (first + i) * fold, fold, out, i);
    return out;
  }
  for (let i = 0; i < count; i++) {
    const from = (first + i) * size;
    const [lo, hi, sum, used] = scan(values, from, Math.min(values.length, from + size));
    out.min[i] = used > 0 ? lo : NaN;
    out.max[i] = used > 0 ? hi : NaN;
    out.mean[i] = used > 0 ? sum / used : NaN;
  }
  return out;
}

function scan(values: NumberArray, from: number, to: number): [number, number, number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  let sum = 0;
  let used = 0;
  for (let i = from; i < to; i++) {
    const v = values[i];
    if (v - v !== 0) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    sum += v;
    used++;
  }
  return [lo, hi, sum, used];
}

/** Lowest and highest value of rows `from` up to, but not including, `to`. */
export function readRange(
  values: NumberArray,
  index: SeriesIndex,
  from: number,
  to: number,
): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  const take = (a: number, b: number) => {
    if (a < lo) lo = a;
    if (b > hi) hi = b;
  };
  let depth = index.levels.length - 1;
  while (depth >= 0 && index.levels[depth].size * 4 > to - from) depth--;
  if (depth < 0) {
    const [a, b] = scan(values, from, to);
    return [a, b];
  }
  const { size, min, max } = index.levels[depth];
  const first = Math.ceil(from / size);
  const last = Math.floor(to / size);
  for (let i = first; i < last; i++) take(min[i], max[i]);
  if (from < first * size) take(...readRange(values, index, from, first * size));
  if (last * size < to) take(...readRange(values, index, last * size, to));
  return [lo, hi];
}

/** The largest power of two that is not above `value`, at least 1. */
export function blockSize(value: number): number {
  return value < 2 ? 1 : 2 ** Math.floor(Math.log2(value));
}
