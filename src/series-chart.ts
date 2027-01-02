import type { NumberArray, SeriesArrays, SeriesIndex } from "./arrays.ts";
import { ChartBase, type Entrance, PALETTE, type Shaped } from "./chart-base.ts";
import { clipRect } from "./draw.ts";
import {
  COLUMNS,
  middle,
  paintSeries,
  rangeOf,
  readStretch,
  type Source,
  sourceOf,
  type Stretch,
} from "./envelope.ts";
import { fmtNum, fmtValue, rgba } from "./math.ts";
import { Pages } from "./pages.ts";
import { columns, fillArea, strokeLine } from "./pixels.ts";
import { complete, LARGE, type Rows, sketch } from "./progressive.ts";
import { fixedScale, niceScale, type Scale } from "./scale.ts";
import { momentText, timeTicks } from "./time.ts";
import type { Point, TooltipRow } from "./types.ts";

type Row = Record<string, any>;

/** Above this many rows an in-place edit needs `bumpData()`. */
const REREAD = 5000;

/** Points nearer than this get no dot. */
const DOT_PITCH = 14;

const isList = (y: NonNullable<SeriesArrays["y"]>): y is readonly NumberArray[] =>
  !ArrayBuffer.isView(y) && typeof y[0] === "object";

interface Draft {
  source: Source;
  rows: Rows;
  filled: Promise<void> | null;
}

/**
 * Lines and areas over evenly spaced rows. Rows come as objects or, for long series, as
 * plain arrays. Both are read through the same index, so a draw costs a few block reads for
 * each pixel, however many rows there are.
 */
export abstract class SeriesChart extends ChartBase<Row> {
  protected override entrance: Entrance = "wipe";
  protected override zooms = "window" as const;
  protected override picks = "series" as const;
  protected override refits = true;
  /** Curves between sparse points instead of straight lines. */
  protected smooth = false;
  /** Fill down to zero. */
  protected filled = false;
  private _arrays: { list: Source[]; start: number; step: number; time: boolean } | null = null;
  private _read: { key: string; from: Row[]; list: Source[] } | null = null;
  private _parts = new Map<string, Stretch>();
  private _drawn = 0;
  /** Value axis while it slides to a new view. Null at rest. */
  private _slide: { lo: number; hi: number } | null = null;
  private _last: { lo: number; hi: number; gen: number } | null = null;
  private _clocked = 0;
  private _indexed: Promise<boolean> = Promise.resolve(true);

  /** Value of series `s` in a row. NaN for a gap. */
  protected abstract pick(row: Row | undefined, s: number): number;
  protected abstract count(): number;

  protected override start(): void {
    const { arrays } = this.options;
    if (!arrays) return super.start();
    super.start();
    try {
      this.setArrays(arrays);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /**
   * Draw long series from plain arrays: no object per row, and drawing time that does not
   * grow with the rows. The arrays are kept, not copied. After a change in place, call this again.
   */
  setArrays(arrays: SeriesArrays): void {
    this.assertAlive();
    const { index, start = 1, step = 1, time = false } = arrays ?? {};
    const ready: readonly SeriesIndex[] = Array.isArray(index) ? index : index ? [index as SeriesIndex] : [];
    const drafts: Draft[] = [];
    const list = arrays?.read
      ? this.remote(arrays.read, ready, arrays.count, drafts)
      : this.local(arrays?.y, ready, drafts);
    this._arrays = null;
    // Empties the rows and drops everything that was derived from them.
    super.setData([]);
    this._arrays = { list, start, step, time };
    this._parts.clear();
    this.rowsReplaced();
    this._indexed = this.refine(list, drafts);
  }

  /** True once every series has its exact index. False if the rows were replaced first or could not be read. */
  get indexed(): Promise<boolean> {
    return this._indexed;
  }

  private local(y: SeriesArrays["y"], ready: readonly SeriesIndex[], drafts: Draft[]): Source[] {
    if (y == null || typeof y !== "object") throw new TypeError("setArrays expects { y } or { index, read }");
    const columns: readonly NumberArray[] = isList(y) ? y : [y as NumberArray];
    if (columns.some((values) => values.length !== columns[0].length))
      throw new RangeError("Every series needs the same number of rows");
    return columns.map((values, s) => {
      if (ready[s] || values.length <= LARGE) return sourceOf(values, ready[s]);
      const rows: Rows = (from, to) =>
        ArrayBuffer.isView(values) ? values.subarray(from, to) : values.slice(from, to);
      const { index, filled } = sketch(values.length, rows);
      const source = sourceOf(values, index);
      drafts.push({ source, rows, filled });
      return source;
    });
  }

  private remote(
    read: NonNullable<SeriesArrays["read"]>,
    ready: readonly SeriesIndex[],
    count: number | undefined,
    drafts: Draft[],
  ): Source[] {
    if (ready.length === 0 && !(Number.isSafeInteger(count) && (count as number) >= 0))
      throw new TypeError("setArrays with read needs an index for each series, or count");
    if (ready.some((index) => index.count !== ready[0].count))
      throw new RangeError("Every series needs the same number of rows");
    const lanes = ready.length || this.options.series?.length || 1;
    return Array.from({ length: lanes }, (_, s) => {
      const rows: Rows = (from, to) => read(from, to, s);
      const draft = ready[s] ? null : sketch(count as number, rows);
      const index = ready[s] ?? (draft as NonNullable<typeof draft>).index;
      const loaded = () => {
        if (!this.alive || this._arrays?.list[s]?.pages !== pages) return;
        this.redrawRows();
      };
      const pages = new Pages(index.count, rows, loaded);
      const source: Source = { count: index.count, index, values: null, pages };
      if (draft) drafts.push({ source, rows, filled: draft.filled });
      return source;
    });
  }

  private async refine(list: Source[], drafts: readonly Draft[]): Promise<boolean> {
    const live = () => this.alive && this._arrays?.list === list;
    try {
      const waiting = drafts.filter(({ filled }) => filled);
      if (waiting.length > 0) {
        await Promise.all(waiting.map(({ filled }) => filled));
        if (!live()) return false;
        this.redrawRows();
      }
      for (const { source, rows } of drafts) {
        const index = await complete(source.count, rows, live);
        if (!index) return false;
        source.index = index;
        this.redrawRows();
      }
      return live();
    } catch (error) {
      console.warn("Rows could not be read", error);
      return false;
    }
  }

  private redrawRows(): void {
    this._parts.clear();
    this.redrawStrip();
    this.updateStats();
    this.update();
  }

  override setData(data: readonly Row[], opts?: { copy?: boolean }): void {
    this._arrays = null;
    super.setData(data, opts);
  }

  override sample(): void {
    this._arrays = null;
    super.sample();
  }

  override clear(): void {
    this._arrays = null;
    super.clear();
  }

  override appendData(
    ...args: Parameters<ChartBase<Row>["appendData"]>
  ): ReturnType<ChartBase<Row>["appendData"]> {
    if (this._arrays) throw new Error("appendData adds row objects. Call setArrays with the longer arrays");
    return super.appendData(...args);
  }

  override get rowCount(): number {
    return this._arrays ? this._arrays.list[0].count : this.data.length;
  }

  protected override rowAt(i: number): Row {
    if (!this._arrays) return this.data[i];
    const { list, start, step, time } = this._arrays;
    const x = start + i * step;
    const values = list.map(({ values: all, pages }) => (all ? all[i] : (pages?.value(i) ?? NaN)));
    return { x: time ? new Date(x) : x, y: values[0], values };
  }

  override get series(): string[] {
    const count = this._arrays?.list.length;
    if (count === undefined) return super.series;
    const given = this.options.series ?? [];
    return Array.from({ length: count }, (_, i) => given[i] ?? `Series ${i + 1}`);
  }

  /** Vertices of the lines in the last draw. */
  get vertexCount(): number {
    return this._drawn;
  }

  protected override reread(): void {
    super.reread();
    this._read = null;
  }

  /** The series as arrays with their index. Read from the rows once for each set of rows. */
  protected sources(): Source[] {
    if (this._arrays) return this._arrays.list;
    const rows = this.data;
    const count = this.count();
    const key = `${this.dataGen}:${rows.length}:${count}`;
    if (this._read?.key === key && this._read.from === rows) return this._read.list;
    const list = Array.from({ length: count }, (_, s) => {
      const values = new Float64Array(rows.length);
      for (let i = 0; i < rows.length; i++) values[i] = this.pick(rows[i], s);
      return sourceOf(values);
    });
    this._read = { key, from: rows, list };
    this._parts.clear();
    return list;
  }

  /** What to draw of series `s`. Kept while the view and the rows are the same. */
  private part(s: number, from: number, to: number, width: number): Stretch {
    const source = this.sources()[s];
    const key = `${s}:${from}:${to}:${width}:${this.dataGen}:${this.rowCount}`;
    let part = this.data.length > 0 && this.data.length <= REREAD ? undefined : this._parts.get(key);
    if (part) return part;
    part = readStretch(source, from, to, width, 2);
    if (this._parts.size > 32) this._parts.clear();
    this._parts.set(key, part);
    return part;
  }

  /** Rows in view, as fractions of the whole. */
  private span(at: "now" | "aim" = "now"): { from: number; to: number } {
    const last = Math.max(1, this.rowCount - 1);
    return this.zoom?.active ? this.zoom[at] : { from: 0, to: last };
  }

  private plot(): { x: number; y: number; w: number; h: number } {
    const { left, right, top, bottom } = this.pad;
    return { x: left, y: top, w: this.w - left - right, h: this.h - top - bottom };
  }

  /** Device pixels across the plot. */
  private pixels(width: number): number {
    return Math.max(1, Math.round((width * this.canvas.width) / this.w));
  }

  /** The value axis for the rows that will be in view. */
  private axis(): Scale {
    const { from, to } = this.span("aim");
    let lo = Infinity;
    let hi = -Infinity;
    for (const source of this.unhidden(this.sources())) {
      const [a, b] = rangeOf(
        source,
        Math.max(0, Math.floor(from)),
        Math.min(source.count, Math.ceil(to) + 1),
      );
      if (a < lo) lo = a;
      if (b > hi) hi = b;
    }
    if (!(hi >= lo)) lo = hi = 0;
    // Zoomed in on a price near 60,000, an axis from zero would show a flat line.
    // An area is read by its height above zero, so it keeps the zero.
    const near = lo > 0 ? hi - lo < hi * 0.5 : hi < 0 && hi - lo < -lo * 0.5;
    if (this.zoom?.active && !this.filled && near && !this.options.yDomain) return niceScale(lo, hi);
    return this.eased(this.valueScale([lo, hi]));
  }

  /** Let the value axis follow the view. */
  override animate(ts: number): boolean {
    const more = super.animate(ts);
    if (!this.zoom || this.rowCount < 2) return more;
    const dt = this._clocked > 0 ? Math.min(100, Math.max(0, ts - this._clocked)) : 16;
    const { lo, hi } = this.axis();
    const last = this._last;
    const from = this._slide ?? (last?.gen === this.dataGen ? last : null);
    this._last = { lo, hi, gen: this.dataGen };
    this._slide = null;
    this._clocked = 0;
    if (!from || !(this.timing.update > 0)) return more;
    const left = Math.exp((-dt * 6) / this.timing.update);
    const a = lo + (from.lo - lo) * left;
    const b = hi + (from.hi - hi) * left;
    if (Math.abs(a - lo) + Math.abs(b - hi) < (hi - lo) * 2e-3) return more;
    this._slide = { lo: a, hi: b };
    this._clocked = ts;
    this.dirty = true;
    return true;
  }

  override settle(): void {
    super.settle();
    this._slide = null;
    this._clocked = 0;
  }

  override updateHover(): void {
    this.hit = null;
    this.hoverIdx = -1;
    const { x, y, w, h } = this.plot();
    const n = this.rowCount;
    if (n < 2 || !(w > 0) || !(h > 0) || this.mx < x - 12 || this.mx > x + w + 12) return;
    const { from, to } = this.span();
    const sources = this.sources();
    const part = this.part(0, from, to, this.pixels(w));
    const share = Math.min(1, Math.max(0, (this.mx - x) / w));
    const row = from + share * (to - from);
    const { size } = part;
    const block = Math.floor((row + 0.5) / size);
    const at = size > 1 ? Math.min(n - 1, block * size + (size >> 1)) : Math.round(row);
    const i = Math.min(n - 1, Math.max(Math.ceil(from - 1e-6), Math.min(Math.floor(to + 1e-6), at)));
    const values = sources.map((_, s) => this.valueAt(s, i));
    if (!this.unhidden(values).some(Number.isFinite)) return;
    this.hoverIdx = i;
    const axis = this.axis();
    this.hitSeries(this.filled ? "area" : "line", x + ((i - from) / (to - from)) * w, values.length, (s) => {
      return y + h - axis.at(values[s]) * h;
    });
    const hit = this.hit as {
      sourceRange?: [number, number];
      aggregated?: boolean;
      aggregateCount?: number;
    } | null;
    if (!hit || size < 2) return;
    const first = Math.floor(i / size) * size;
    const last = Math.min(n, first + size) - 1;
    hit.sourceRange = [first, last];
    hit.aggregated = true;
    hit.aggregateCount = last - first + 1;
  }

  protected override hoverStep(): number {
    const { from, to } = this.span("aim");
    return this.part(0, from, to, this.pixels(this.plot().w)).size;
  }

  /** The value at row `i`, or the mean of the block around it. */
  private valueAt(s: number, i: number): number {
    const { from, to } = this.span();
    const { blocks, rows, first, size } = this.part(s, from, to, this.pixels(this.plot().w));
    return (blocks ? blocks.mean[Math.floor(i / size) - first] : rows?.[i - first]) ?? NaN;
  }

  /** The rows behind the hovered pixel, when there is more than one. */
  private bucket(): [number, number] | null {
    const { from, to } = this.span();
    const { size } = this.part(0, from, to, this.pixels(this.plot().w));
    if (size < 2 || this.hoverIdx < 0) return null;
    const first = Math.floor(this.hoverIdx / size) * size;
    return [first, Math.min(this.rowCount, first + size) - 1];
  }

  private xText(i: number): string {
    if (!this._arrays) return this.rowLabel(this.data[i], i);
    const { start, step, time } = this._arrays;
    const x = start + i * step;
    return time ? momentText(x, step) : fmtValue(x);
  }

  override tooltipTitle(): string {
    const range = this.bucket();
    return range ? `${this.xText(range[0])} – ${this.xText(range[1])}` : this.xText(this.hoverIdx);
  }

  override tooltipRows(): TooltipRow[] {
    const names = this.series;
    const range = this.bucket();
    const sources = this.sources();
    const color = (s: number) => PALETTE[s % PALETTE.length].a;
    const shown = this.unhidden(sources.map((_, s) => s)).slice(0, 12);
    if (!range)
      return shown.map((s) => {
        const at = this.valueAt(s, this.hoverIdx);
        const value = this.fmt(Number.isNaN(at) ? null : at);
        return { label: sources.length > 1 ? `${names[s]}: ${value}` : value, color: color(s) };
      });
    const [first, last] = range;
    const rows = shown.map((s) => {
      const [lo, hi] = rangeOf(sources[s], first, last + 1);
      const mean = +this.valueAt(s, this.hoverIdx).toPrecision(4);
      return { mean: this.fmt(mean), lo: this.fmt(round(lo)), hi: this.fmt(round(hi)), s };
    });
    if (sources.length > 1)
      return rows.map(({ mean, lo, hi, s }) => ({
        label: `${names[s]}: ${mean} (${lo} – ${hi})`,
        color: color(s),
      }));
    const { mean, lo, hi } = rows[0];
    return [
      { label: `Mean ${mean}`, color: color(0) },
      { label: `Highest ${hi}` },
      { label: `Lowest ${lo}` },
    ];
  }

  override updateStats(): void {
    super.updateStats();
    if (!this._arrays || !this._statAvg || !this._statMax) return;
    const [source] = this._arrays.list;
    const list = Array.from(source.index.levels.at(-1)?.mean ?? source.values ?? []).filter(Number.isFinite);
    this._statAvg.textContent = this.short(list.reduce((sum, v) => sum + v, 0) / list.length);
    this._statMax.textContent = this.short(rangeOf(source, 0, source.count)[1]);
  }

  protected override overview(): { source: Source; color: string }[] {
    const lines = this.sources().map((source, s) => ({
      source,
      color: this.css.zoomLineColor || PALETTE[s % PALETTE.length].a,
    }));
    return this.unhidden(lines).slice(0, 6);
  }

  override render(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    this._drawn = 0;
    const n = this.rowCount;
    if (n < 2) {
      this.drawEmpty(n === 0 ? "No data" : "Need at least two points");
      return;
    }
    const { x: left, y: top, w, h } = this.plot();
    if (!(w > 0) || !(h > 0)) return;
    const { from, to } = this.span();
    const target = this.axis();
    const slide = this._slide;
    const axis = slide ? fixedScale(slide.lo, slide.hi, target.steps) : target;
    if (slide) {
      // Grid lines stay at round values and travel with the axis.
      this.openWipe(null);
      this.drawRoundY(left, top, w, h, axis.lo, axis.hi);
      if (axis.lo <= 0 && axis.hi >= 0) {
        const zero = top + h - axis.at(0) * h;
        this.rule(left, zero, left + w, zero, this.theme.gridStrong, this.css.axisWidth);
      }
      this.openWipe({ x: left, w });
    } else this.drawYAxis(left, top, w, h, axis);

    const x = (row: number) => left + ((row - from) / (to - from)) * w;
    const y = (value: number) => top + h - axis.at(value) * h;
    const base = top + h - axis.inside(0) * h;
    const sources = this.sources();
    ctx.save();
    // The whole series fits. A part of it has neighbors on both sides that must not show.
    if (this.zoom?.active) clipRect(ctx, left, top - 1, w, h + 2);
    ctx.lineJoin = "round";
    this.inOrder(sources.length, (s) => {
      const own = PALETTE[s % PALETTE.length].a;
      const color = this.pale(own, s);
      const part = this.part(s, from, to, this.pixels(w));
      this._drawn += part.count * (part.blocks ? 2 : 1);
      const curve = this.smooth && !part.blocks && part.crowd < COLUMNS ? this.points(part, x, y) : null;
      if (this.filled)
        this.fillDown(part, curve, x, y, base, this.washDown(own, top, top + h, 0.28 * this.strength(s)));
      if (!(this.lineWidth > 0)) return;
      if (curve) for (const piece of curve) strokeLine(ctx, piece, color, this.lineWidth, "smooth");
      else
        paintSeries(ctx, part, x, y, {
          color,
          band: rgba(own, this.css.bandOpacity * this.strength(s)),
          bandOpacity: this.css.bandOpacity,
          width: this.lineWidth,
        });
      const pitch = w / (to - from);
      const share = this.filled || part.blocks ? 0 : Math.min(1, (pitch - DOT_PITCH / 2) / (DOT_PITCH / 2));
      if (this.pointRadius > 0 && (n <= 64 && !this.filled ? pitch > 5 : share > 0)) {
        const size = n <= 64 ? this.pointRadius : this.pointRadius * share;
        for (let i = 0; i < part.count; i++) {
          const v = part.rows?.[i] ?? NaN;
          if (Number.isFinite(v)) this.dot(x(part.first + i), y(v), size, color);
        }
      }
    });
    ctx.restore();
    this.drawPointer(x, y, from, to);
    this.drawXTicks(left, top + h, w, from, to, x);
  }

  /** Line of the cursor and a dot on every series. */
  private drawPointer(
    x: (row: number) => number,
    y: (value: number) => number,
    from: number,
    to: number,
  ): void {
    const cursor = this.cursor();
    if (!cursor || cursor.at < from - 1e-6 || cursor.at > to + 1e-6) return;
    const { y: top, h } = this.plot();
    const at = x(cursor.at);
    this.drawCursor(at, top, top + h, cursor.alpha);
    this.sources().forEach((_, s) => {
      const value = this.between(cursor.at, (i) => this.valueAt(s, Math.min(this.rowCount - 1, i)));
      this.drawCursorDot(at, y(value), PALETTE[s % PALETTE.length].a, cursor.alpha * this.strength(s));
    });
  }

  private points(part: Stretch, x: (row: number) => number, y: (value: number) => number): Point[][] {
    const pieces: Point[][] = [[]];
    for (let i = 0; i < part.count; i++) {
      const v = part.rows?.[i] ?? NaN;
      if (Number.isFinite(v)) pieces[pieces.length - 1].push({ x: x(part.first + i), y: y(v) });
      else if (pieces[pieces.length - 1].length > 0) pieces.push([]);
    }
    return pieces.filter((piece) => piece.length > 0);
  }

  private fillDown(
    part: Stretch,
    curve: Point[][] | null,
    x: (row: number) => number,
    y: (value: number) => number,
    base: number,
    fill: string | CanvasGradient,
  ): void {
    const { ctx } = this;
    if (curve) {
      for (const piece of curve) fillArea(ctx, piece, base, fill, "smooth");
      return;
    }
    const values = part.blocks?.mean ?? part.rows ?? [];
    const place = part.blocks ? (i: number) => x(middle(part, i)) : (i: number) => x(part.first + i);
    ctx.fillStyle = fill;
    if (part.blocks || part.crowd >= COLUMNS) {
      columns(
        ctx,
        part.count,
        place,
        (i) => y(values[i]),
        () => base,
      );
      return;
    }
    ctx.beginPath();
    for (let i = 0; i < part.count; i++) {
      if (!Number.isFinite(values[i])) continue;
      ctx.moveTo(place(i), base);
      for (; i < part.count && Number.isFinite(values[i]); i++) ctx.lineTo(place(i), y(values[i]));
      ctx.lineTo(place(i - 1), base);
      ctx.closePath();
    }
    ctx.fill();
  }

  private drawXTicks(
    left: number,
    y: number,
    w: number,
    from: number,
    to: number,
    x: (row: number) => number,
  ): void {
    const { _arrays: arrays } = this;
    if (!arrays) {
      if (!this.zoom || (!this.zoom.active && this.rowCount <= 24)) return this.drawRowLabels(left, y, w);
      const first = Math.max(0, Math.ceil(from - 1e-6));
      const last = Math.min(this.rowCount - 1, Math.floor(to + 1e-6));
      return this.drawIndexLabels(y, first, last, w / (to - from), x, (i) => this.rowLabel(this.data[i], i));
    }
    const { start, step, time } = arrays;
    const lo = start + from * step;
    const hi = start + to * step;
    const target = Math.max(2, Math.floor(w / 110));
    const ends = [Math.min(lo, hi), Math.max(lo, hi)] as const;
    const ticks = time
      ? timeTicks(...ends, target)
      : this.roundTicks(...ends, target).map(({ value: at }) => ({ at, text: fmtNum(at) }));
    // Between whole numbers there is no row. 2.5 would stand there as 3.
    if (!time && Number.isInteger(start) && Number.isInteger(step))
      ticks.splice(0, ticks.length, ...ticks.filter(({ at }) => Number.isInteger(at)));
    // 1.2M, 1.2M, 1.2M: the short form is too short for this view.
    if (!time && new Set(ticks.map(({ text }) => text)).size < ticks.length)
      for (const tick of ticks) tick.text = fmtValue(tick.at);
    this.drawTicks(
      y,
      ticks.map(({ at, text }) => ({ x: x((at - start) / step), text })),
    );
  }

  /** What `rows()` returns is not used here. The series are read through `sources`. */
  protected override rows(): Shaped[] {
    return this._arrays ? [] : super.rows();
  }
}

/** A value that came back from the index has the noise of a 32-bit number. */
function round(value: number): number {
  return +value.toPrecision(7);
}
