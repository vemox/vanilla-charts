/** Rows between two sines. The waves are smooth, so one for every 64 rows is enough. */
const STEP = 64;
/** Rows between two points of the slower noise. */
const SLOPE = 1024;

/** A number that looks random and is always the same for `n`. */
function hash(n: number): number {
  let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return h ^ (h >>> 13);
}

/**
 * Rows `from` and on of a series with `count` rows: slow waves, noise, and three one-row spikes.
 * Every row depends on its number alone. So several workers can make parts of the series, and the
 * page can make the few rows it shows again instead of keeping a hundred million of them.
 * `from` has to be a multiple of 64.
 */
export function wave(out: Float32Array, from: number, count: number): Float32Array {
  const to = from + out.length;
  for (let start = from; start < to; start += STEP) {
    const t = start / count;
    const slow = 42 + Math.sin(t * 9) * 11 + Math.sin(t * 31 + 1) * 5 + Math.sin(t * 83) * 2;
    const slope = Math.floor(start / SLOPE);
    const a = hash(slope) * 1.4e-9;
    const b = hash(slope + 1) * 1.4e-9;
    const base = slow + a + ((b - a) * (start % SLOPE)) / SLOPE;
    let seed = hash(start / STEP + 7e6);
    for (let i = start - from, end = Math.min(out.length, i + STEP); i < end; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      out[i] = base + seed * 1.63e-9;
    }
  }
  for (const at of [0.19, 0.52, 0.81]) {
    const row = Math.floor(count * at);
    if (row >= from && row < to) out[row - from] = 89;
  }
  return out;
}
