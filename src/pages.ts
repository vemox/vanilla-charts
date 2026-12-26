import type { NumberArray, RowReader } from "./arrays.ts";

/** Rows in one request. */
const PAGE = 1 << 15;
/** Pages kept for each series: 4 million rows, 16 MB. */
const KEEP = 128;

/** The rows around the view, fetched page by page. */
export class Pages {
  readonly count: number;
  private read: (from: number, to: number) => ReturnType<RowReader>;
  private loaded: () => void;
  /** In the order of their last use. */
  private kept = new Map<number, Float32Array>();
  private waiting = new Set<number>();
  /** Pages that failed, with the time of the failure. They are asked for again later. */
  private failed = new Map<number, number>();

  constructor(count: number, read: (from: number, to: number) => ReturnType<RowReader>, loaded: () => void) {
    this.count = count;
    this.read = read;
    this.loaded = loaded;
  }

  /** Rows `from` up to `to` in one piece. Null while some of them are on their way. */
  window(from: number, to: number): Float32Array | null {
    const first = Math.floor(from / PAGE);
    const last = Math.floor((to - 1) / PAGE);
    let ready = true;
    for (let page = first; page <= last; page++) if (!this.page(page)) ready = false;
    if (!ready) return null;
    if (first === last)
      return (this.page(first) as Float32Array).subarray(from - first * PAGE, to - first * PAGE);
    const out = new Float32Array(to - from);
    for (let page = first; page <= last; page++) {
      const start = page * PAGE;
      const rows = this.page(page) as Float32Array;
      const a = Math.max(from, start);
      out.set(rows.subarray(a - start, Math.min(to, start + rows.length) - start), a - from);
    }
    return out;
  }

  /** One row, if it is here. NaN is a gap, undefined a row that is not loaded. */
  value(i: number): number | undefined {
    return this.kept.get(Math.floor(i / PAGE))?.[i % PAGE];
  }

  private page(page: number): Float32Array | null {
    const hit = this.kept.get(page);
    if (hit) {
      this.kept.delete(page);
      this.kept.set(page, hit);
      return hit;
    }
    if (this.waiting.has(page) || performance.now() - (this.failed.get(page) ?? -Infinity) < 5000)
      return null;
    const from = page * PAGE;
    const to = Math.min(this.count, from + PAGE);
    const result = this.read(from, to);
    if (!result) return null;
    if (!("then" in result)) return this.keep(page, result, to - from);
    this.waiting.add(page);
    Promise.resolve(result)
      .then((rows) => {
        if (rows) this.keep(page, rows, to - from);
        else this.failed.set(page, performance.now());
      })
      .catch((error) => {
        // The index still shows the range of these rows. A later draw asks for them again.
        this.failed.set(page, performance.now());
        console.warn("Rows could not be read", error);
      })
      .finally(() => {
        this.waiting.delete(page);
        this.loaded();
      });
    return null;
  }

  private keep(page: number, rows: NumberArray, count: number): Float32Array {
    if (rows.length !== count)
      throw new RangeError(`The reader gave ${rows.length} rows instead of ${count}`);
    const own = rows instanceof Float32Array ? rows : Float32Array.from(rows);
    this.failed.delete(page);
    this.kept.set(page, own);
    if (this.kept.size > KEEP) this.kept.delete(this.kept.keys().next().value as number);
    return own;
  }
}
