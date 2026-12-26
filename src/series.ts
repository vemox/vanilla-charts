/** Transforms that are the chart, not a restyle of another glyph. */

export interface Ohlc {
  o: number;
  h: number;
  l: number;
  c: number;
}

/** One brick of a Renko chart. `dir` is 1 for up and -1 for down. */
export interface RenkoBrick {
  dir: 1 | -1;
  low: number;
  high: number;
}

/** Turn price bars into Heikin-Ashi bars. Bars with a missing price are left out. */
export function heikinAshi(rows: readonly Ohlc[]): Ohlc[] {
  const out: Ohlc[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (![r.o, r.h, r.l, r.c].every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    const c = (r.o + r.h + r.l + r.c) / 4;
    const prev = out[out.length - 1];
    const o = prev ? (prev.o + prev.c) / 2 : (r.o + r.c) / 2;
    out.push({
      o,
      h: Math.max(r.h, o, c),
      l: Math.min(r.l, o, c),
      c,
    });
  }
  return out;
}

const MOST_BRICKS = 1_000_000;
const MOST_BINS = 10_000;

/** Turn prices into bricks of the height `brick`. Throws a `RangeError` when that would be over a million. */
export function renkoBricks(prices: readonly number[], brick: number): RenkoBrick[] {
  if (!(brick > 0)) return [];
  let level = NaN;
  const out: RenkoBrick[] = [];
  const at = (step: number) => +(step * brick).toPrecision(12);
  for (const price of prices) {
    if (!Number.isFinite(price)) continue;
    if (!Number.isFinite(level)) {
      level = Math.round(price / brick);
      continue;
    }
    const up = Math.floor(price / brick + 1e-9);
    const down = Math.ceil(price / brick - 1e-9);
    if (!Number.isSafeInteger(up) || out.length + Math.max(up - level, level - down) > MOST_BRICKS)
      throw new RangeError(`A brick of ${brick} is too small for these prices`);
    for (; level < up; level++) out.push({ dir: 1, low: at(level), high: at(level + 1) });
    for (; level > down; level--) out.push({ dir: -1, high: at(level), low: at(level - 1) });
  }
  return out;
}

/** Correlation of two columns, -1 to 1. NaN when it cannot be told. */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return NaN;
  let sa = 0;
  let sb = 0;
  let used = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i];
    const y = b[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    sa += x;
    sb += y;
    used++;
  }
  if (used < 2) return NaN;
  const ma = sa / used;
  const mb = sb / used;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i];
    const y = b[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const xa = x - ma;
    const xb = y - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (!(da > 0) || !(db > 0)) return NaN;
  return num / Math.sqrt(da * db);
}

/** The columns of `rows` that hold mostly numbers, at most `limit`. A missing value is NaN. */
export function numericColumns(
  rows: readonly Record<string, unknown>[],
  limit = 6,
): { keys: string[]; cols: number[][] } {
  if (rows.length === 0) return { keys: [], cols: [] };
  const keys: string[] = [];
  const names = Object.keys(rows[0]);
  const need = Math.max(2, Math.ceil(rows.length * 0.6));
  for (let k = 0; k < names.length && keys.length < limit; k++) {
    const name = names[k];
    let numeric = 0;
    for (let i = 0; i < rows.length; i++) {
      const v = rows[i][name];
      if (typeof v === "number" && Number.isFinite(v)) numeric++;
    }
    if (numeric >= need) keys.push(name);
  }
  const cols = keys.map((name) =>
    rows.map((row) => {
      const v = row[name];
      return typeof v === "number" && Number.isFinite(v) ? v : NaN;
    }),
  );
  return { keys, cols };
}

/** Rows of a chart that draws from one price per row. */
export interface PriceRow {
  price?: number;
  c?: number;
  y?: number;
  value?: number;
}

/** The price of a row: `price`, `c`, `y`, or `value`, whichever comes first. NaN without one. */
export function priceOf(row: PriceRow | null | undefined): number {
  const n = row?.price ?? row?.c ?? row?.y ?? row?.value;
  return typeof n === "number" ? n : NaN;
}

/** Round a raw step up to 1, 2, 2.5, or 5 times a power of ten. */
export function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || !(raw > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  for (const f of [1, 2, 2.5, 5]) if (n <= f + 1e-9) return f * p;
  return 10 * p;
}

/** Lowest and highest finite number in `values`, and how many there are. */
export function finiteRange(values: readonly number[]): { lo: number; hi: number; count: number } {
  let lo = Infinity;
  let hi = -Infinity;
  let count = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    count++;
  }
  return { lo, hi, count };
}

/** Part of a Kagi line with one thickness. Yang is thick, yin is thin. */
export interface KagiPiece {
  from: number;
  to: number;
  yang: boolean;
}

/** One vertical line of a Kagi chart, with its thick and thin parts. */
export interface KagiLine {
  dir: 1 | -1;
  from: number;
  to: number;
  /** Row indexes of the price that opened and last extended the line. */
  start: number;
  end: number;
  pieces: KagiPiece[];
}

/**
 * Kagi lines. A line keeps extending while price moves its way and turns only
 * after a full `reversal` against its extreme. It thickens (yang) where it
 * passes the previous shoulder and thins (yin) where it breaks the previous
 * waist, so one line can carry both weights.
 */
export function kagiLines(prices: readonly number[], reversal: number): KagiLine[] {
  if (!(reversal > 0)) return [];
  const out: KagiLine[] = [];
  let origin = NaN;
  let originIndex = -1;
  let line: KagiLine | null = null;
  for (let i = 0; i < prices.length; i++) {
    const price = prices[i];
    if (!Number.isFinite(price)) continue;
    if (!line) {
      if (originIndex < 0) {
        origin = price;
        originIndex = i;
      } else if (Math.abs(price - origin) >= reversal) {
        line = {
          dir: price > origin ? 1 : -1,
          from: origin,
          to: price,
          start: originIndex,
          end: i,
          pieces: [],
        };
        out.push(line);
      }
      continue;
    }
    const ahead = (price - line.to) * line.dir;
    if (ahead > 0) {
      line.to = price;
      line.end = i;
    } else if (-ahead >= reversal) {
      line = { dir: line.dir === 1 ? -1 : 1, from: line.to, to: price, start: line.end, end: i, pieces: [] };
      out.push(line);
    }
  }
  let yang = out.length > 0 && out[0].dir === 1;
  for (let i = 0; i < out.length; i++) {
    const { dir, from, to, pieces } = out[i];
    // The previous line opened at the last shoulder (if this one rises) or waist.
    const level = i > 0 ? out[i - 1].from : NaN;
    const breaks = Number.isFinite(level) && (to - level) * dir > 0;
    const next = dir === 1;
    if (breaks && yang !== next) {
      if (level !== from) pieces.push({ from, to: level, yang });
      pieces.push({ from: level, to, yang: next });
      yang = next;
    } else {
      pieces.push({ from, to, yang });
    }
  }
  return out;
}

/** One point-and-figure column. `low` and `high` are box levels: price / box. */
export interface FigureColumn {
  dir: 1 | -1;
  low: number;
  high: number;
  start: number;
  end: number;
}

/**
 * Point-and-figure columns from closing prices. A box prints only when price
 * reaches it, and a new column needs `reversal` boxes against the last one and
 * starts one box away from its extreme.
 */
export function pointAndFigure(prices: readonly number[], box: number, reversal = 3): FigureColumn[] {
  const turn = Math.floor(reversal);
  if (!(box > 0) || !(turn >= 1)) return [];
  const out: FigureColumn[] = [];
  let first = NaN;
  let col: FigureColumn | null = null;
  for (let i = 0; i < prices.length; i++) {
    const price = prices[i];
    if (!Number.isFinite(price)) continue;
    const up = Math.floor(price / box + 1e-9);
    const down = Math.ceil(price / box - 1e-9);
    if (!Number.isFinite(first)) {
      first = price;
      continue;
    }
    if (!col) {
      const floor = Math.floor(first / box + 1e-9);
      const ceil = Math.ceil(first / box - 1e-9);
      if (up > floor) col = { dir: 1, low: floor + 1, high: up, start: i, end: i };
      else if (down < ceil) col = { dir: -1, low: down, high: ceil - 1, start: i, end: i };
      if (col) out.push(col);
      continue;
    }
    if (col.dir === 1) {
      if (up > col.high) {
        col.high = up;
        col.end = i;
      } else if (down <= col.high - turn) {
        col = { dir: -1, low: down, high: col.high - 1, start: i, end: i };
        out.push(col);
      }
    } else if (down < col.low) {
      col.low = down;
      col.end = i;
    } else if (up >= col.low + turn) {
      col = { dir: 1, low: col.low + 1, high: up, start: i, end: i };
      out.push(col);
    }
  }
  return out;
}

/** A row for `volumeProfile`: a price bar or a single price, and its volume. */
export interface VolumeRow extends PriceRow {
  o?: number;
  h?: number;
  l?: number;
  vol?: number;
  v?: number;
  volume?: number;
}

/** One price level of a volume profile, with the volume of rising and falling rows. */
export interface VolumeBin {
  low: number;
  high: number;
  up: number;
  down: number;
  total: number;
}

/** Traded volume per price level. The result of `volumeProfile`. */
export interface VolumeProfile {
  bins: VolumeBin[];
  total: number;
  /** Bin with the most volume. */
  poc: number;
  /** First and last bin of the value area. */
  valueLow: number;
  valueHigh: number;
}

/**
 * Traded volume per price level. A bar's volume is spread evenly over its
 * low–high range, because the bar does not say where inside it traded. A row
 * with one price lands in one bin. The value area grows from the point of
 * control toward the heavier neighbor until it holds `share` of the volume.
 */
export function volumeProfile(rows: readonly VolumeRow[], count = 24, share = 0.7): VolumeProfile | null {
  const n = Math.min(MOST_BINS, Math.floor(count));
  if (!(n >= 1)) return null;
  const marks: { low: number; high: number; vol: number; up: boolean }[] = [];
  let lo = Infinity;
  let hi = -Infinity;
  let previous = NaN;
  for (const row of rows) {
    const close = priceOf(row);
    const vol = row?.volume ?? row?.vol ?? row?.v;
    if (!Number.isFinite(close) || typeof vol !== "number" || !Number.isFinite(vol) || !(vol > 0)) continue;
    const given = (v: number | null | undefined, other: number) =>
      typeof v === "number" && Number.isFinite(v) ? v : other;
    const open = given(row.o, Number.isFinite(previous) ? previous : close);
    const low = Math.min(close, given(row.l, close), given(row.h, close));
    const high = Math.max(close, given(row.l, close), given(row.h, close));
    previous = close;
    if (!Number.isFinite(low) || !Number.isFinite(high)) continue;
    marks.push({ low, high, vol, up: close >= open });
    lo = Math.min(lo, low);
    hi = Math.max(hi, high);
  }
  if (marks.length === 0) return null;
  if (!(hi > lo)) {
    lo -= 0.5;
    hi += 0.5;
  }
  const size = (hi - lo) / n;
  const bins: VolumeBin[] = [];
  for (let i = 0; i < n; i++)
    bins.push({ low: lo + i * size, high: lo + (i + 1) * size, up: 0, down: 0, total: 0 });
  const at = (price: number) => Math.min(n - 1, Math.max(0, Math.floor((price - lo) / size)));
  let total = 0;
  for (const mark of marks) {
    const a = at(mark.low);
    const b = at(mark.high);
    const span = mark.high - mark.low;
    for (let i = a; i <= b; i++) {
      const overlap =
        a === b ? 1 : (Math.min(mark.high, bins[i].high) - Math.max(mark.low, bins[i].low)) / span;
      const part = mark.vol * Math.max(0, overlap);
      if (mark.up) bins[i].up += part;
      else bins[i].down += part;
      bins[i].total += part;
    }
    total += mark.vol;
  }
  let poc = 0;
  for (let i = 1; i < n; i++) if (bins[i].total > bins[poc].total) poc = i;
  let valueLow = poc;
  let valueHigh = poc;
  let held = bins[poc].total;
  const target = total * Math.min(1, Math.max(0, share)) - total * 1e-9;
  while (held < target && (valueLow > 0 || valueHigh < n - 1)) {
    const below = valueLow > 0 ? bins[valueLow - 1].total : -1;
    const above = valueHigh < n - 1 ? bins[valueHigh + 1].total : -1;
    if (above >= below) held += bins[++valueHigh].total;
    else held += bins[--valueLow].total;
  }
  return { bins, total, poc, valueLow, valueHigh };
}
