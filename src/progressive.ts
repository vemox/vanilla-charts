import type { NumberArray, RowReader, SeriesIndex } from "./arrays.ts";
import { LEAF, level, raise, readLeaves, scan } from "./levels.ts";

export type Rows = (from: number, to: number) => ReturnType<RowReader>;

export const LARGE: number = 1 << 26;

const BLOCKS = 2048;
const BLOCKS_LATER = 256;
const SAMPLE = 512;
const PARTS = 8;
const CHUNK = 1 << 18;
const SLICE = 8;
const REQUESTS = 8;

const checked = (rows: NumberArray, count: number): NumberArray => {
  if (rows.length !== count) throw new RangeError(`The reader gave ${rows.length} rows instead of ${count}`);
  return rows;
};

const pause = () =>
  new Promise<void>((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      done();
    };
    port2.postMessage(0);
  });

export function sketch(count: number, read: Rows): { index: SeriesIndex; filled: Promise<void> | null } {
  if (!(count > 0)) return { index: { count: 0, levels: [] }, filled: null };
  let size = LEAF;
  while (count / (size * 8) >= BLOCKS) size *= 8;
  const span = (block: number, part: number, parts: number) => {
    const first = block * size;
    const length = Math.min(size, count - first);
    const wanted = Math.min(length, SAMPLE / parts);
    const from = first + (parts > 1 ? Math.floor(((length - wanted) * part) / (parts - 1)) : 0);
    return [from, from + wanted] as const;
  };
  const probe = read(...span(0, 0, 1));
  const later = !!probe && "then" in probe;
  if (later) {
    probe.catch(() => {});
    while (count / size > BLOCKS_LATER) size *= 8;
  }
  const blocks = Math.ceil(count / size);
  const base = level(size, blocks);
  base.min.fill(NaN);
  base.max.fill(NaN);
  base.mean.fill(NaN);
  const taken = (rows: NumberArray | null, [from, to]: readonly [number, number]) =>
    rows ? scan(checked(rows, to - from), 0, to - from) : null;
  const put = (block: number, found: (ReturnType<typeof taken> | null)[]) => {
    let lo = Infinity;
    let hi = -Infinity;
    let sum = 0;
    let used = 0;
    for (const one of found) {
      if (!one) continue;
      if (one[0] < lo) lo = one[0];
      if (one[1] > hi) hi = one[1];
      sum += one[2];
      used += one[3];
    }
    if (used === 0) return;
    base.min[block] = lo;
    base.max[block] = hi;
    base.mean[block] = sum / used;
  };
  const index = { count, levels: raise(base) };
  let mixed = later;
  const now = (at: readonly [number, number]) => {
    const rows = read(...at);
    if (!rows || !("then" in rows)) return taken(rows, at);
    rows.catch(() => {});
    mixed = true;
    return null;
  };
  for (let block = 0; block < blocks && !mixed; block++) {
    const parts = Math.min(size, count - block * size) > SAMPLE ? PARTS : 1;
    put(
      block,
      Array.from({ length: parts }, (_, part) => now(span(block, part, parts))),
    );
  }
  if (!mixed) {
    index.levels = raise(base);
    return { index, filled: null };
  }
  let next = 0;
  const worker = async () => {
    while (next < blocks) {
      const block = next++;
      const at = span(block, 0, 1);
      put(block, [taken(await read(...at), at)]);
    }
  };
  const filled = Promise.all(Array.from({ length: Math.min(REQUESTS, blocks) }, worker)).then(() => {
    index.levels = raise(base);
  });
  return { index, filled };
}

export async function complete(count: number, read: Rows, live: () => boolean): Promise<SeriesIndex | null> {
  const leaf = level(LEAF, Math.ceil(count / LEAF));
  await pause();
  let until = performance.now() + SLICE;
  for (let from = 0; from < count; from += CHUNK) {
    if (!live()) return null;
    const to = Math.min(count, from + CHUNK);
    let rows = read(from, to);
    if (rows && "then" in rows) rows = await rows;
    if (!rows) return null;
    const first = from / LEAF;
    const last = first + Math.ceil((to - from) / LEAF);
    const part = {
      size: LEAF,
      min: leaf.min.subarray(first, last),
      max: leaf.max.subarray(first, last),
      mean: leaf.mean.subarray(first, last),
    };
    readLeaves(checked(rows, to - from), part, to - from);
    if (performance.now() < until) continue;
    await pause();
    until = performance.now() + SLICE;
  }
  return live() ? { count, levels: raise(leaf) } : null;
}
