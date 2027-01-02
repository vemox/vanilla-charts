import type { IndexLevel, NumberArray } from "./arrays.ts";
import { fastLeaves } from "./leaves.ts";

export const LEAF = 64;
const FAN = 8;

export const level = (size: number, blocks: number): IndexLevel => ({
  size,
  min: new Float32Array(blocks),
  max: new Float32Array(blocks),
  mean: new Float32Array(blocks),
});

/** The coarser levels above `leaf`. */
export function raise(leaf: IndexLevel): IndexLevel[] {
  const levels = [leaf];
  for (let below = leaf; below.min.length > FAN;) {
    const next = level(below.size * FAN, Math.ceil(below.min.length / FAN));
    for (let i = 0; i < next.min.length; i++) join(below, i * FAN, FAN, next, i);
    levels.push(next);
    below = next;
  }
  return levels;
}

/** Below this many rows, starting the fast loop costs more than it saves. */
const FAST = 50_000;

export function readLeaves(values: NumberArray, leaf: IndexLevel, count: number): void {
  const { min, max, mean } = leaf;
  const whole = Math.floor(count / LEAF);
  const done =
    values instanceof Float32Array && count >= FAST && fastLeaves(values, whole, min, max, mean) ? whole : 0;
  for (let block = done, i = done * LEAF; block < min.length; block++) {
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
export function join(from: IndexLevel, first: number, count: number, to: IndexLevel, at: number): void {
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

export function scan(values: NumberArray, from: number, to: number): [number, number, number, number] {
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
