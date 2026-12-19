import {
  activeSeries,
  DEFAULT_HEAT,
  overlayTheme,
  popStyleHost,
  pushStyleHost,
  readStyleMap,
  type SeriesStop,
  type TooltipTokens,
} from "./css-theme.ts";
import { clipRect, crisp, cullAxisLabels, measureText } from "./draw.ts";
import { Engine, type DeviceBox } from "./engine.ts";
import { fixedScale, niceScale, type Scale } from "./scale.ts";
import { retainRows } from "./lod.ts";
import {
  fmtNum,
  fmtStep,
  fmtValue,
  isCardToken,
  isChartDatum,
  isSafeColor,
  maxOf,
  minOf,
  parseColor,
  readableOn,
  rgba,
} from "./math.ts";
import { resolveTheme, themeFont } from "./theme.ts";
import { Tooltip } from "./tooltip.ts";
import type {
  AppendOptions,
  AppendResult,
  ChartDatum,
  ChartOptions,
  ChartPhase,
  HitResult,
  LegendItem,
  OverflowPolicy,
  Padding,
  Theme,
  TooltipRow,
} from "./types.ts";

export const PAD: Padding = { top: 28, right: 18, bottom: 36, left: 48 };

export const FONT = '11px "IBM Plex Sans", "Instrument Sans", Inter, -apple-system, sans-serif';

const PALETTE_RAW: ReadonlyArray<{ a: string; b: string }> = [
  { a: "#22d3ee", b: "#0ea5e9" },
  { a: "#c084fc", b: "#7c3aed" },
  { a: "#34d399", b: "#0d9488" },
  { a: "#fb7185", b: "#e11d48" },
  { a: "#fbbf24", b: "#f59e0b" },
  { a: "#f472b6", b: "#db2777" },
  { a: "#60a5fa", b: "#4f46e5" },
  { a: "#2dd4bf", b: "#0891b2" },
];

/**
 * Default series colors. While a chart is rendering, a `--charts-series-*`
 * override on that chart replaces the matching stop. Other charts are unchanged.
 */
export const PALETTE: ReadonlyArray<{ a: string; b: string }> = new Proxy(PALETTE_RAW, {
  get(target, prop, receiver) {
    if (typeof prop === "string" && /^(?:0|[1-9]\d*)$/.test(prop)) {
      const custom = activeSeries(Number(prop));
      if (custom) return custom;
    }
    const value = Reflect.get(target, prop, receiver);
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
  },
});

let seq = 0;

type Cleanup = () => void;

/**
 * A row as a chart draws it: the caller's fields plus a color slot (`idx`), a
 * `label`, and a `category`. Charts add fields of their own in `shape`.
 */
export type Shaped = Record<string, any>;

/** Above this many rows an in-place edit needs `bumpData()`. Below it, every draw rereads the rows. */
const REREAD = 5000;

/**
 * Lifecycle shared by every chart.
 *
 * `data` is the caller's array when set through the constructor or `setData`
 * (not copied unless `{ copy: true }` is passed). `appendData` pushes into that
 * array. Destroying the chart drops the reference.
 */
export class ChartBase<T extends object = ChartDatum> {
  title: string;
  key: string;
  readonly id: string;
  data: T[] = [];
  hoverIdx = -1;
  mx = -1;
  my = -1;
  dirty = true;
  /** True while `Engine.streaming` may add random rows. Only a `sample` chart is streamable. */
  streamable: boolean;
  clearable: boolean;
  showStats: boolean;
  maxPts: number;
  mini: boolean;
  maxDpr: number;
  pad: Padding;
  theme: Theme;
  alive = true;
  visible = true;
  simActive = false;
  /** Bumped on setData, clear, append flush, and `bumpData`. LOD caches key off this. */
  dataGen = 0;
  /** Last geometric hit. Cleared on leave, setData, and a missed hover. */
  hit: HitResult<T> | null = null;
  /** See `AppendOptions`. Default append does not cap at `maxPts`. */
  appendMode: "append" | "rolling" = "append";
  followLatest = true;
  /** Explicit retention cap. Null means "no cap" in append mode. */
  retainMax: number | null = null;
  /** When true, line and area ease the y-domain. Off unless a caller asks. */
  easeDomain = false;
  easeMs = 180;
  /** Rows rejected by the pending cap since the chart was created. */
  pendingDropped = 0;
  /** Stroke width from `--charts-line-width`. Charts that read it honor CSS. */
  lineWidth = 2;
  /** Marker radius from `--charts-point-radius`. */
  pointRadius = 3.5;
  /** Corner radius hint from `--charts-bar-radius`. */
  barRadius = 4;
  /** Grid stroke from `--charts-grid-width`. */
  gridWidth = 1;
  /** "slot" centers labels under bars; "point" pins them to line samples. */
  labelMode: "point" | "slot" = "point";
  /** Field that `xScale` reads. */
  xField = "x";
  /** Field that `yScale` reads. */
  yField = "y";
  readonly options: ChartOptions;

  card: HTMLElement = null!;
  canvas: HTMLCanvasElement = null!;
  wrap: HTMLElement = null!;
  ctx: CanvasRenderingContext2D = null!;
  legend: HTMLElement = null!;
  status: HTMLElement = null!;
  w = 1;
  h = 1;

  protected _statCount: HTMLElement | null = null;
  protected _statAvg: HTMLElement | null = null;
  protected _statMax: HTMLElement | null = null;
  protected _cleanups: Cleanup[] = [];
  protected _sizeKey = "";
  protected _onError: ChartOptions["onError"];
  private _pending: T[] = [];
  private _shaped: { gen: number; length: number; rows: Shaped[] } | null = null;
  private _derived: { from: Shaped[]; key: string; rows: Shaped[] } | null = null;
  private _axes = new Map<string, Map<string, number>>();
  private _scales = new Map<string, { gen: number; length: number; scale: Scale }>();
  private _names: readonly string[] | "values" = [];
  private _slots: readonly number[] | null = null;
  private _legendSig = "";
  private _shown: Scale | null = null;
  /** Widest value label of the current draw, and the margin to return to. Null when the caller fixed it. */
  private _axisWidth = 0;
  private _leftPad: number | null = null;
  /** Category names that belong to the example rows. */
  protected sampleNames: readonly string[] = [];
  private _maxPending = 200_000;
  private _overflow: OverflowPolicy = "queue";
  private _baseTheme: Theme = null!;
  private _styleDirty = true;
  private _styleSig = "";
  private _series: Array<SeriesStop | undefined> = [];
  /** Last pointer position in the viewport, while the pointer is on the plot. */
  private _at: { x: number; y: number } | null = null;
  /** New rows arrived under the pointer. Find the mark again before drawing. */
  private _rehover = false;
  private _tipOpen = false;
  /** Listeners that close a tooltip opened by touch. */
  private _touch: AbortController | null = null;
  private _live: HTMLElement | null = null;
  private _tooltip: TooltipTokens = { background: "", color: "", border: "", radius: "10px", title: "" };

  constructor(container: HTMLElement, title?: string | ChartOptions, key?: string, opts?: ChartOptions) {
    // `nodeType` also accepts an element of another window, such as a popup or an iframe.
    if (container?.nodeType !== 1 && !(container instanceof HTMLElement)) {
      throw new TypeError("Chart container must be an HTMLElement");
    }
    const options = mergeOptions(title, key, opts);
    this.options = options;
    this.title = options.title ?? "Chart";
    this.key = options.key ?? "chart";
    this.id = `cc-${++seq}`;
    this.streamable = options.streamable !== false;
    this.clearable = options.clearable !== false;
    this.showStats = options.showStats === true;
    this.maxPts = options.maxPts && options.maxPts > 1 ? options.maxPts : 40;
    this.mini = !!options.mini;
    this.maxDpr = options.maxDpr && options.maxDpr > 0 ? options.maxDpr : Engine.maxDpr;
    this.theme = this.makeTheme(options.theme);
    this._baseTheme = this.theme;
    const basePad = this.mini ? { top: 10, right: 10, bottom: 12, left: 12 } : { ...PAD };
    this.pad = { ...basePad, ...options.padding };
    this._leftPad = options.padding?.left == null ? this.pad.left : null;
    this._onError = options.onError;
    this.buildDOM(container);
    this.resize();
    this.bindEvents();
    this.watchStyles(container);
    const draw = this.render.bind(this);
    this.render = () => {
      this.applyStyles();
      if (this.data.length <= REREAD) this.reread();
      const depth = pushStyleHost(this);
      // A frame starts from canvas defaults. Line width, dashes, and alpha used
      // to leak from the last mark of the previous frame into axis strokes.
      const ctx = this.ctx;
      ctx?.save();
      try {
        if (this._rehover) this.findAgain();
        if (this.data.length > 0) {
          this._axisWidth = 0;
          draw();
          // Long value labels get a wider margin. The second pass draws with it.
          if (ctx && this.fitAxis()) {
            ctx.restore();
            ctx.save();
            draw();
          }
        } else if (ctx) {
          ctx.clearRect(0, 0, this.w, this.h);
          this.drawEmpty();
        }
      } finally {
        ctx?.restore();
        popStyleHost(depth);
      }
    };
    Engine.register(this);
  }

  private makeTheme(input: ChartOptions["theme"]): Theme {
    const theme = resolveTheme(input);
    const { fontFamily, fontSize } = this.options;
    if (fontFamily) theme.fontFamily = fontFamily;
    if (fontSize && fontSize > 0) theme.fontSize = fontSize;
    return theme;
  }

  /** Series stop for the chart currently inside `render`, else the default palette. */
  seriesAt(index: number): SeriesStop | null {
    if (!Number.isInteger(index) || index < 0) return null;
    return this._series[index] ?? this._series[index % 8] ?? null;
  }

  get font(): string {
    return themeFont(this.theme);
  }

  /** Foreground at `alpha`. Follows `--charts-foreground`, so it is dark on a light card. */
  ink(alpha: number): string {
    return rgba(this.theme.fg, alpha);
  }

  /** Unfilled part of a ring, bar, or cell grid. `--charts-track-color`. */
  get track(): string {
    return this.theme.track ?? this.ink(0.08);
  }

  /** Wash over a hovered mark. `--charts-highlight-color`. */
  get highlight(): string {
    return this.theme.highlight ?? this.ink(0.14);
  }

  /** Heatmap stop for `t` in 0–1. `--charts-heat-low`, `-mid`, `-high`. */
  heatStop(t: number): string {
    const heat = this.theme.heat ?? DEFAULT_HEAT;
    return t < 0.33 ? heat[0] : t < 0.66 ? heat[1] : heat[2];
  }

  /** Text color that reads on `fill`, including a translucent or transparent card. */
  textOn(fill: string): string {
    const card = parseColor(this.theme.bg);
    const backdrop = card.a >= 1 ? this.theme.bg : resolveTheme(this.theme.name).bg;
    return readableOn(fill, backdrop);
  }

  /** Canvas font in the chart's family. `size` scales with `--charts-font-size`. */
  textFont(weight: number, size: number): string {
    const scaled = Math.round(size * (this.theme.fontSize / 11) * 10) / 10;
    return `${weight} ${scaled}px ${this.theme.fontFamily}`;
  }

  /**
   * Fit a round chart beside a column of labels. The preferred geometry is kept
   * when both fit. On a narrow card the circle shrinks instead of sliding under
   * its labels. `render` and `updateHover` must use the same result.
   */
  besideLabels(
    labels: readonly string[],
    font: string,
    cx: number,
    x: number,
    radius: number,
  ): { cx: number; x: number; radius: number } {
    let width = 0;
    for (const label of labels) width = Math.max(width, measureText(this.ctx, font, label));
    if (cx - radius >= 2 && cx + radius + 12 <= x && x + width <= this.w - 2) return { cx, x, radius };
    const left = Math.min(x, Math.max(0, this.w - width - 4));
    const room = Math.max(24, left - 12);
    const r = Math.min(radius, room / 2 - 2);
    return { cx: Math.min(Math.max(cx, r + 2), room - r), x: left, radius: r };
  }

  /**
   * First data for the chart: `options.data`, else sample rows when
   * `options.sample` is set, else none. Every constructor ends here.
   */
  protected start(): void {
    const { data, sample } = this.options;
    if (data) {
      this.streamable = false;
      try {
        this.setData(data as readonly T[]);
      } catch (error) {
        // The caller gets no chart to destroy, so do not leave an empty card.
        this.destroy();
        throw error;
      }
      return;
    }
    if (sample) return this.sample();
    this.streamable = false;
    this.bumpData();
    this.syncLegend();
    this.updateStats();
    this.update();
  }

  /** Replace the rows with new made-up ones. */
  sample(): void {
    this.assertAlive();
    this.data = [];
    this.sampleNames = [];
    this.initData();
    this.dropHover();
    this.bumpData();
    this.syncLegend();
    this.updateStats();
    this.update();
  }

  /** Rows as the chart draws them. Same order and length as `data`. */
  protected rows(): Shaped[] {
    const kept = this._shaped;
    if (kept && kept.gen === this.dataGen && kept.length === this.data.length) return kept.rows;
    this._axes.clear();
    const rows = this.data.map((row, i) => {
      const clean = withoutGaps(row) as Shaped;
      const shaped = this.shape(clean, i);
      if (clean !== row) shaped._raw = row;
      return shaped;
    });
    this._shaped = { gen: this.dataGen, length: this.data.length, rows };
    return rows;
  }

  /** Fill in what the caller may leave out. Override to add fields, not to drop rows. */
  protected shape(row: Shaped, index: number): Shaped {
    const name = row.label ?? row.category ?? row.name;
    const text = name == null ? this.rowLabel(row, index) : String(name);
    const one = row.y ?? row.value;
    return {
      ...row,
      idx: Number.isInteger(row.idx) ? row.idx : index,
      label: text,
      category: text,
      named: name != null || row.x != null,
      y: row.y ?? row.value,
      value: row.value ?? row.y,
      values: Array.isArray(row.values) ? row.values : one == null ? [] : [one],
      _raw: row,
    };
  }

  /** Keep the result of costly work on `rows()` until the rows change. `key` names what else it depends on. */
  protected derived(from: Shaped[], key: string, make: () => Shaped[]): Shaped[] {
    const kept = this._derived;
    if (kept?.from === from && kept.key === key) return kept.rows;
    const rows = make();
    this._derived = { from, key, rows };
    return rows;
  }

  /** Set the left margin to what the value labels need. True when it changed. */
  private fitAxis(): boolean {
    if (this._leftPad == null || this._axisWidth === 0) return false;
    const left = Math.min(Math.max(this._leftPad, Math.ceil(this._axisWidth) + 12), this.w * 0.4);
    if (Math.abs(left - this.pad.left) < 1) return false;
    this.pad.left = left;
    return true;
  }

  /** Forget prepared rows and scales, so an edit in place shows on this draw. */
  private reread(): void {
    this._shaped = null;
    this._scales.clear();
  }

  /** Color of a mark: the row's own `color`, else the series color for its slot. */
  tone(row: Shaped | null | undefined): SeriesStop {
    const own = row?.color;
    if (typeof own === "string" && isSafeColor(own)) return { a: own, b: own };
    const slot = Number(row?.idx) || 0;
    return PALETTE[((slot % PALETTE_RAW.length) + PALETTE_RAW.length) % PALETTE_RAW.length];
  }

  /**
   * Index of `value` on the named axis. Strings are numbered in order of
   * appearance, after the names in `given`. An integer is already an index.
   */
  protected place(axis: string, value: unknown, given: readonly string[] = []): number {
    let names = this._axes.get(axis);
    if (!names) {
      names = new Map(given.map((name, i) => [name, i]));
      this._axes.set(axis, names);
    }
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10_000) {
      for (let i = names.size; i <= value; i++) names.set(String(i + 1), i);
      return value;
    }
    const name = String(value ?? "–");
    let at = names.get(name);
    if (at == null) names.set(name, (at = names.size));
    return at;
  }

  /** Names on an axis filled by `place`, in index order. */
  protected names(axis: string): string[] {
    this.rows();
    return [...(this._axes.get(axis)?.keys() ?? [])];
  }

  /** Names for the positions inside an array field: `options.categories`, else 1, 2, 3. */
  protected positions(field = "values"): string[] {
    const given = this.options.categories ?? this.sampleNames;
    let count = 0;
    for (const row of this.rows()) if (Array.isArray(row[field])) count = Math.max(count, row[field].length);
    return Array.from({ length: count }, (_, i) => given[i] ?? String(i + 1));
  }

  /** Room for row labels on the left: at least `least`, at most 40% of the card. */
  protected gutter(least: number, labels: readonly string[] = this.rows().map((row) => row.label)): number {
    let width = 0;
    for (const label of labels) width = Math.max(width, measureText(this.ctx, this.font, label));
    return Math.min(Math.max(least, Math.ceil(width) + 20), Math.max(least, this.w * 0.4));
  }

  /** Cut text that is wider than `width` and end it with an ellipsis. */
  protected cut(text: string, width: number, font: string = this.font): string {
    if (measureText(this.ctx, font, text) <= width) return text;
    let end = text.length;
    while (end > 1 && measureText(this.ctx, font, text.slice(0, end) + "…") > width) end--;
    return text.slice(0, end).trimEnd() + "…";
  }

  /** A price, with the decimals a small price needs: 1.0843, but 108.43. */
  price(value: number): string {
    if (this.options.format) return this.options.format(value);
    const size = Math.abs(value);
    if (!Number.isFinite(value)) return "–";
    if (size >= 1000) return fmtValue(value);
    return String(+value.toFixed(size >= 100 ? 2 : size >= 1 ? 4 : 6));
  }

  /** Move the drawn axis a third of the way to `target` while `easeDomain` is on. */
  protected eased(target: Scale): Scale {
    const shown = this._shown;
    if (!this.easeDomain || !shown) {
      this.simActive = false;
      return (this._shown = target);
    }
    const lo = shown.lo + (target.lo - shown.lo) * 0.35;
    const hi = shown.hi + (target.hi - shown.hi) * 0.35;
    const near = (target.hi - target.lo) * 0.005;
    this.simActive = Math.abs(target.lo - lo) > near || Math.abs(target.hi - hi) > near;
    return (this._shown = this.simActive ? fixedScale(lo, hi, target.steps) : target);
  }

  /** Text for a row on an axis or in a tooltip: its label, else `x`, else its position. */
  rowLabel(row: Shaped | null | undefined, index: number): string {
    const value = row?.label ?? row?.category ?? row?.x ?? index + 1;
    if (value instanceof Date) return dateLabel(value.getTime());
    return typeof value === "number" ? fmtValue(value) : String(value);
  }

  /** X labels for rows spaced evenly. A long series gets six. */
  protected drawRowLabels(x0: number, y: number, w: number, mode?: "point" | "slot"): void {
    const n = this.data.length;
    const all = n <= 60;
    const ticks = all ? n : 6;
    const labels: string[] = [];
    for (let i = 0; i < ticks; i++) {
      const at = all ? i : Math.round((i / (ticks - 1)) * (n - 1));
      labels.push(this.rowLabel(withoutGaps(this.data[at]) as Shaped, at));
    }
    this.drawXLabels(x0, y, w, labels, all ? mode : "point");
  }

  /** A value in a tooltip. `options.format` wins. */
  fmt(value: unknown): string {
    if (typeof value !== "number") return value == null ? "–" : String(value);
    return this.options.format ? this.options.format(value) : fmtValue(value);
  }

  /** A value on the canvas, where space is tight: 12400 becomes 12.4k. */
  short(value: unknown): string {
    if (typeof value !== "number") return value == null ? "–" : String(value);
    return this.options.format ? this.options.format(value) : fmtNum(value);
  }

  /** Full scale of a gauge, ring, or progress bar. */
  get full(): number {
    const max = this.options.max;
    return typeof max === "number" && max > 0 ? max : 100;
  }

  /** Share of the full scale as whole percent. */
  percent(value: number): string {
    return `${Math.round((Number(value) / this.full) * 100) || 0}%`;
  }

  xScale(): Scale {
    return this.fieldScale(this.xField, this.options.xDomain);
  }

  yScale(): Scale {
    return this.fieldScale(this.yField, this.options.yDomain);
  }

  private fieldScale(field: string, domain?: readonly [number, number]): Scale {
    const kept = this._scales.get(field);
    if (kept && kept.gen === this.dataGen && kept.length === this.data.length) return kept.scale;
    let lo = Infinity;
    let hi = -Infinity;
    for (const row of this.rows()) {
      const raw = row[field];
      const list = Array.isArray(raw) ? raw : [raw];
      for (const v of list) {
        if (typeof v !== "number" || !Number.isFinite(v)) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    const scale = domain ? fixedScale(domain[0], domain[1]) : niceScale(lo, hi);
    this._scales.set(field, { gen: this.dataGen, length: this.data.length, scale });
    return scale;
  }

  /** Axis for bars, lines, and areas: includes zero and leaves headroom. */
  valueScale(values: ArrayLike<unknown>, headroom = 1.1): Scale {
    const domain = this.options.yDomain;
    if (domain) return fixedScale(domain[0], domain[1]);
    const lo = Math.min(0, minOf(values));
    const hi = Math.max(0, maxOf(values));
    return niceScale(lo * headroom, hi * headroom);
  }

  /** Axis for prices and other values that need not include zero. */
  rangeScale(lo: number, hi: number, target = 5): Scale {
    const domain = this.options.yDomain;
    return domain ? fixedScale(domain[0], domain[1], target) : niceScale(lo, hi, target);
  }

  /** Grid lines and tick labels for a scale. */
  protected drawYAxis(x0: number, y0: number, w: number, h: number, scale: Scale, suffix = ""): void {
    this.drawGrid(x0, y0, w, h, scale.steps);
    this.drawYLabels(x0, y0, h, scale.hi, scale.steps, "", suffix, scale.lo);
  }

  /** Tick labels for a numeric x scale. */
  protected drawXAxis(x0: number, y: number, w: number, scale: Scale): void {
    const step = (scale.hi - scale.lo) / scale.steps;
    const labels = Array.from({ length: scale.steps + 1 }, (_, i) =>
      this.tickText(scale.lo + i * step, step),
    );
    this.drawXLabels(x0, y, w, labels, "point");
  }

  /** `drawXAxis`, with dates instead of numbers when the rows hold dates. */
  protected drawTimeAxis(x0: number, y: number, w: number, scale: Scale, dates: boolean): void {
    if (!dates) return this.drawXAxis(x0, y, w, scale);
    const labels = Array.from({ length: 6 }, (_, i) => dateLabel(scale.lo + (i / 5) * (scale.hi - scale.lo)));
    this.drawXLabels(x0, y, w, labels, "point");
  }

  /** Axis text with enough decimals to tell neighboring ticks apart. */
  private tickText(value: number, step: number): string {
    if (this.options.format) return this.options.format(value);
    return Math.abs(value) >= 1000 ? fmtNum(value) : String(+fmtStep(value, step / 10));
  }

  /**
   * Default series names and their color slots. `"values"` counts the entries
   * of each row's `values`. `options.series` replaces the names.
   */
  protected nameSeries(names: readonly string[] | "values", slots?: readonly number[]): void {
    this._names = names;
    this._slots = slots ?? null;
  }

  /** Series names, one per entry of `values` or per measure. */
  get series(): string[] {
    const given = this.options.series ?? [];
    const base = this._names;
    let count = given.length;
    if (base === "values") {
      const look = Math.min(this.data.length, 64);
      for (let i = 0; i < look; i++) {
        const values = (this.data[i] as Shaped).values;
        if (Array.isArray(values) && values.length > count) count = values.length;
      }
      if (count === 0 && look > 0) count = 1;
    } else count = Math.max(count, base.length);
    return Array.from(
      { length: count },
      (_, i) => given[i] ?? (base === "values" ? `Series ${i + 1}` : base[i]),
    );
  }

  /** One legend entry per row, for charts where a row is a series. */
  protected legendFromRows = false;

  /** Rebuild the legend when the names, their number, or a row color changed. */
  protected syncLegend(): void {
    const items = this.legendNames().map((label, i): LegendItem => {
      const own = this.legendFromRows ? this.rows()[i]?.color : undefined;
      const color = typeof own === "string" && isSafeColor(own) ? own : seriesToken(this._slots?.[i] ?? i);
      return { label, color };
    });
    const sig = JSON.stringify(items);
    if (sig === this._legendSig) return;
    this._legendSig = sig;
    this.setLegend(items);
  }

  /** One unnamed series needs no legend. */
  protected legendNames(): string[] {
    if (this.legendFromRows) return this.rows().map((row) => row.label);
    const names = this.series;
    return names.length < 2 && !this.options.series ? [] : names;
  }

  /**
   * How many hoverable marks the chart drew. A transform chart can draw more
   * marks than it has rows, and a hover past the last row must still count.
   */
  hoverCount(): number {
    return this.data.length;
  }

  /** Replace the dataset. Retains the array reference unless `copy` is set. */
  setData(data: readonly T[], opts?: { copy?: boolean }): void {
    this.assertAlive();
    if (!Array.isArray(data)) throw new TypeError("setData expects an array");
    for (let i = 0; i < data.length; i++) {
      if (!isChartDatum(data[i])) {
        throw new TypeError(`setData row ${i} must be an object`);
      }
    }
    // `appendData` pushes into the array, which a frozen one would refuse.
    this.data = (opts?.copy || Object.isFrozen(data) ? data.slice() : data) as T[];
    this.sampleNames = [];
    this._pending = [];
    this.dropHover();
    this.dataGen++;
    this.syncLegend();
    this.updateStats();
    this.update();
  }

  /**
   * Queue one row or a batch. Does not render per point. The shared engine
   * applies the queue once per frame via `flushPending`. Call `flushPending`
   * yourself in tests or when you need `data` to update before the next frame.
   * Mutates the current `data` array when flushed, same as `addData`.
   */
  appendData(rowOrRows: T | readonly T[], opts?: AppendOptions): AppendResult {
    this.assertAlive();
    if (opts?.mode) this.appendMode = opts.mode;
    if (opts?.followLatest != null) this.followLatest = opts.followLatest;
    if (opts && Object.prototype.hasOwnProperty.call(opts, "maxPoints")) {
      const cap = opts.maxPoints;
      this.retainMax = cap != null && Number.isFinite(cap) ? cap : null;
    }
    if (opts?.maxPendingPoints != null && opts.maxPendingPoints > 0) {
      this._maxPending = Math.floor(opts.maxPendingPoints);
    }
    if (opts?.overflowPolicy) this._overflow = opts.overflowPolicy;
    if (opts?.transition) {
      const easing = opts.transition.easing ?? "easeOut";
      this.easeDomain = !!opts.transition.enabled && easing !== "none" && !Engine.reducedMotion;
      if (opts.transition.durationMs != null && opts.transition.durationMs > 0) {
        this.easeMs = opts.transition.durationMs;
      }
    }
    const batch = (Array.isArray(rowOrRows) ? rowOrRows : [rowOrRows]) as T[];
    for (let i = 0; i < batch.length; i++) {
      if (!isChartDatum(batch[i])) throw new TypeError(`appendData row ${i} must be an object`);
    }
    const cap = this._maxPending;
    const next = this._pending.length + batch.length;
    if (batch.length > 0 && next > cap) {
      if (this._overflow === "reject") {
        throw new Error(`appendData pending cap ${cap} exceeded`);
      }
      if (this._overflow === "drop-oldest") {
        const dropped = next - cap;
        if (batch.length >= cap) {
          this._pending = batch.slice(batch.length - cap);
        } else {
          const dropPending = this._pending.length - (cap - batch.length);
          if (dropPending > 0) this._pending.splice(0, dropPending);
          for (let i = 0; i < batch.length; i++) this._pending.push(batch[i]);
        }
        this.pendingDropped += dropped;
        Engine.request();
        return { accepted: Math.min(batch.length, cap), dropped };
      }
      const room = Math.max(0, cap - this._pending.length);
      for (let i = 0; i < room; i++) this._pending.push(batch[i]);
      const dropped = batch.length - room;
      this.pendingDropped += dropped;
      if (room > 0) Engine.request();
      return { accepted: room, dropped };
    }
    for (let i = 0; i < batch.length; i++) this._pending.push(batch[i]);
    if (batch.length > 0) Engine.request();
    return { accepted: batch.length, dropped: 0 };
  }

  /**
   * Move the pending queue into `data` and trim once. Safe to call when the
   * queue is empty. Returns how many rows were applied.
   */
  flushPending(): number {
    if (!this.alive || this._pending.length === 0) return 0;
    const batch = this._pending;
    this._pending = [];
    const cap =
      this.appendMode === "rolling" ? (this.retainMax ?? this.maxPts) : (this.retainMax ?? undefined);
    retainRows(this.data, batch, this.appendMode, cap);
    this.dataGen++;
    this.dropHover();
    this.syncLegend();
    this.updateStats();
    this.update();
    return batch.length;
  }

  /** Invalidate LOD caches after an in-place edit such as `addData`. */
  bumpData(): void {
    this.dataGen++;
  }

  /** Mark the chart dirty and schedule a frame. */
  update(): void {
    if (!this.alive) return;
    this.dirty = true;
    Engine.request();
  }

  /** Match the canvas to its element. `box` is the size in device pixels, when the browser reports it. */
  resize(box?: DeviceBox): void {
    if (!this.alive || !this.wrap || !this.canvas) return;
    // Computed style ignores transforms. The rectangle of a chart inside a dialog that
    // scales in would give a size that is never corrected.
    const style = getComputedStyle(this.canvas);
    let w = Number.parseFloat(style.width);
    let h = Number.parseFloat(style.height);
    if (!(w >= 0) || !(h >= 0)) {
      const rect = this.canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
    }
    this.w = w > 0 ? w : this.w;
    this.h = h > 0 ? h : this.h;
    if (!(w >= 2) || !(h >= 2)) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const exact = box && dpr === window.devicePixelRatio ? box : null;
    const near = (size: number, css: number) => Math.abs(size - css * dpr) < 2;
    const fits = exact && near(exact.width, w) && near(exact.height, h);
    const bw = Math.max(1, Math.round(fits ? exact.width : w * dpr));
    const bh = Math.max(1, Math.round(fits ? exact.height : h * dpr));
    const key = `${bw}x${bh}@${dpr}`;
    const ctx = this.ctx ?? this.canvas.getContext("2d");
    if (!ctx) return;
    this.ctx = ctx;
    if (this.canvas.width !== bw || this.canvas.height !== bh || this._sizeKey !== key) {
      this.canvas.width = bw;
      this.canvas.height = bh;
      this._sizeKey = key;
    }
    ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    this.dirty = true;
    Engine.request();
  }

  destroy(): void {
    if (!this.alive) return;
    this.alive = false;
    this.dirty = false;
    this.simActive = false;
    this.hideTip();
    this.hoverIdx = -1;
    this.hit = null;
    this._at = null;
    this._pending = [];
    for (let i = this._cleanups.length - 1; i >= 0; i--) {
      try {
        this._cleanups[i]();
      } catch {
        /* listeners must still be dropped */
      }
    }
    this._cleanups.length = 0;
    Engine.unregister(this);
    this.card?.remove();
    this.data = [];
    this.ctx = null!;
    this.canvas = null!;
    this.wrap = null!;
    this.legend = null!;
    this.status = null!;
    this.card = null!;
    this._live = null;
    this._statCount = null;
    this._statAvg = null;
    this._statMax = null;
    if (Engine.charts.length === 0) Tooltip.destroy();
  }

  /** `x` for the next example row. */
  protected nextX(): number {
    const last = this.data[this.data.length - 1] as Shaped | undefined;
    return (Number(last?.x) || 0) + 1;
  }

  /** Fill `data` with example rows. Runs only with `sample: true`. */
  initData(): void {}
  /** Add or change example rows. Runs only on a `sample` chart while `Engine.streaming` is on. */
  addData(): void {}
  tick(_ts?: number): void {}
  render(): void {}
  updateHover(): void {}
  onLeave(): void {}

  tooltipTitle(item: T): string {
    return this.rowLabel(item as Shaped, this.hoverIdx);
  }

  tooltipRows(item: T): TooltipRow[] {
    const row = item as Shaped;
    return [{ label: this.fmt(row.value ?? row.y) }];
  }

  clear(): void {
    if (!this.alive || !this.clearable) return;
    this.data = [];
    this._pending = [];
    this.dropHover();
    this.dataGen++;
    this.updateStats();
    this.update();
  }

  setTheme(theme: ChartOptions["theme"]): void {
    if (!this.alive) return;
    const next = this.makeTheme(theme ?? this.theme.name);
    this._baseTheme = next;
    this.theme = next;
    this._styleDirty = true;
    this._styleSig = "";
    this.applyThemeAttrs();
    this.update();
  }

  /** Read the CSS variables again on the next draw. Needed after a change the chart cannot see. */
  restyle(): void {
    if (!this.alive) return;
    this._styleDirty = true;
    this.update();
  }

  setStatus(text: string, live?: boolean): void {
    if (!this.status) return;
    this.status.textContent = text;
    this.status.classList.toggle("cc-live", !!live);
  }

  setLegend(items: readonly LegendItem[]): void {
    if (!this.legend) return;
    this.legend.replaceChildren();
    for (let i = 0; i < items.length; i++) {
      this.legend.appendChild(this.legendNode(items[i].label, items[i].color));
    }
  }

  clearLegend(): void {
    this.legend?.replaceChildren();
  }

  drawGrid(x0: number, y0: number, w: number, h: number, rows = 5): void {
    const ctx = this.ctx;
    if (!ctx || !(w > 0) || !(h > 0) || rows <= 0) return;
    ctx.save();
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = this.gridWidth;
    ctx.beginPath();
    for (let i = 0; i <= rows; i++) {
      const y = crisp(y0 + (i / rows) * h);
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + w, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawYLabels(
    x0: number,
    y0: number,
    h: number,
    maxVal: number,
    rows = 5,
    prefix = "",
    suffix = "",
    minVal = 0,
  ): void {
    const ctx = this.ctx;
    if (!ctx || rows <= 0) return;
    const top = Number.isFinite(maxVal) ? maxVal : 0;
    const base = Number.isFinite(minVal) ? minVal : 0;
    const span = top - base;
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= rows; i++) {
      const v = top - (span / rows) * i;
      const y = y0 + (i / rows) * h;
      const text = this.options.format && !suffix ? this.options.format(v) : this.tickText(v, span / rows);
      const full = prefix + text + suffix;
      this._axisWidth = Math.max(this._axisWidth, measureText(ctx, this.font, full));
      ctx.fillText(full, x0 - 8, y);
    }
    ctx.restore();
  }

  /**
   * Place category or point labels along the x axis.
   * `mode: "point"` matches line charts (first/last sit on the ends).
   * `mode: "slot"` centers each label in a bar slot.
   * Labels that would collide are skipped, but the first and last are kept.
   */
  drawXLabels(x0: number, y: number, w: number, labels: readonly string[], mode?: "point" | "slot"): void {
    const ctx = this.ctx;
    if (!ctx || labels.length === 0 || !(w > 0)) return;
    const n = labels.length;
    const resolved = mode ?? this.labelMode;
    const font = this.font;
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = font;
    ctx.textBaseline = "top";
    const gap = 8;
    const xs = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      xs[i] = resolved === "slot" || n === 1 ? x0 + ((i + 0.5) / n) * w : x0 + (i / Math.max(1, n - 1)) * w;
    }
    // Centered under its tick, unless the first or last label would leave the card.
    const alignFor = (i: number): CanvasTextAlign => {
      const half = measureText(ctx, font, labels[i] ?? "") / 2;
      return xs[i] - half < 2 ? "left" : xs[i] + half > this.w - 2 ? "right" : "center";
    };
    const widths: number[] = [];
    const aligns: CanvasTextAlign[] = [];
    for (let i = 0; i < n; i++) {
      widths.push(measureText(ctx, font, labels[i] ?? ""));
      aligns.push(alignFor(i));
    }
    const keep = cullAxisLabels(widths, xs, aligns, gap);
    for (let i = 0; i < n; i++) {
      if (!keep[i]) continue;
      ctx.textAlign = alignFor(i);
      ctx.fillText(labels[i] ?? "", xs[i], y + 8);
    }
    ctx.restore();
  }

  drawEmpty(message = "No data"): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = this.theme.faint;
    ctx.font = this.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(message, this.w / 2, this.h / 2);
    ctx.restore();
  }

  drawError(): void {
    this.drawEmpty("Couldn't draw this chart");
    this.setStatus("Error", false);
  }

  clipPlot(x: number, y: number, w: number, h: number): void {
    if (!this.ctx) return;
    clipRect(this.ctx, x, y, w, h);
  }

  updateStats(): void {
    if (!this.showStats || !this._statCount) return;
    const vals = this.statValues();
    this._statCount.textContent = String(this.data.length);
    if (!vals || vals.length === 0) {
      if (this._statAvg) this._statAvg.textContent = "–";
      if (this._statMax) this._statMax.textContent = "–";
      return;
    }
    let sum = 0;
    for (let i = 0; i < vals.length; i++) sum += vals[i];
    if (this._statAvg) this._statAvg.textContent = this.short(sum / vals.length);
    if (this._statMax) this._statMax.textContent = this.short(maxOf(vals));
  }

  statValues(): number[] {
    const vals: number[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i] as ChartDatum | undefined;
      if (!d) continue;
      const values = d.values;
      if (Array.isArray(values)) {
        for (let j = 0; j < values.length; j++) {
          if (typeof values[j] === "number" && Number.isFinite(values[j])) vals.push(values[j] as number);
        }
      } else if (typeof d.value === "number") vals.push(d.value);
      else if (typeof d.y === "number") vals.push(d.y);
      else if (typeof d.c === "number") vals.push(d.c);
    }
    return vals;
  }

  reportError(error: unknown, phase: ChartPhase): void {
    if (this._onError) this._onError(error, phase);
  }

  protected listen(
    target: EventTarget,
    type: string,
    handler: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    target.addEventListener(type, handler, options);
    this._cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  protected assertAlive(): void {
    if (!this.alive) throw new Error("Chart has been destroyed");
  }

  private buildDOM(container: HTMLElement): void {
    const card = document.createElement("section");
    card.className = "cc-chart" + (this.mini ? " cc-mini" : "");
    card.dataset.chart = this.key;
    card.dataset.theme = this.theme.name;

    const head = document.createElement("div");
    head.className = "cc-head";
    const heading = document.createElement("h3");
    heading.textContent = this.title;
    const status = document.createElement("span");
    status.className = "cc-status";
    head.append(heading, status);

    const wrap = document.createElement("div");
    wrap.className = "cc-plot" + (this.mini ? " cc-plot-mini" : "");
    const canvas = document.createElement("canvas");
    canvas.className = "cc-canvas";
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    const { description } = this.options;
    canvas.setAttribute("aria-label", description ? `${this.title}. ${description}` : this.title);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is not available");
    const live = document.createElement("div");
    live.className = "cc-sr";
    live.setAttribute("aria-live", "polite");
    wrap.append(canvas, live);

    const legend = document.createElement("div");
    legend.className = "cc-legend";

    if (this.options.header !== false) card.append(head);
    card.append(wrap, legend);

    if (this.showStats) {
      const stats = document.createElement("div");
      stats.className = "cc-stats";
      const count = statCell("0", "Points");
      const avg = statCell("–", "Avg");
      const max = statCell("–", "Max");
      stats.append(count.cell, avg.cell, max.cell);
      card.appendChild(stats);
      this._statCount = count.num;
      this._statAvg = avg.num;
      this._statMax = max.num;
    }

    container.appendChild(card);
    this.card = card;
    this.canvas = canvas;
    this.wrap = wrap;
    this.legend = legend;
    this.status = status;
    this._live = live;
    this.ctx = context;
    this.applyThemeAttrs();
  }

  private applyStyles(): void {
    if (!this._styleDirty || !this.card) return;
    const raw = readStyleMap(this.card);
    const sig = `${this.theme.name}\n${Object.keys(raw)
      .sort()
      .map((key) => `${key}=${raw[key]}`)
      .join("\n")}`;
    this._styleDirty = false;
    if (sig === this._styleSig) return;
    this._styleSig = sig;
    const resolved = overlayTheme(this._baseTheme, raw);
    this.theme = resolved.theme;
    this.lineWidth = resolved.lineWidth;
    this.pointRadius = resolved.pointRadius;
    this.barRadius = resolved.barRadius;
    this.gridWidth = resolved.gridWidth;
    this._series = resolved.series;
    this._tooltip = resolved.tooltip;
    this.applyThemeAttrs();
  }

  private watchStyles(container: HTMLElement): void {
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => this.restyle());
    // Inline styles of an outer wrapper change during drags and animations, so only
    // the container, the card, and the root are watched for those.
    const near = { attributes: true, attributeFilter: ["style", "class", "data-theme"] };
    const outer = { attributes: true, attributeFilter: ["class", "data-theme"] };
    const root = document.documentElement;
    observer.observe(this.card, near);
    observer.observe(container, near);
    for (let el = container.parentElement; el && el !== root; el = el.parentElement)
      observer.observe(el, outer);
    observer.observe(root, near);
    this._cleanups.push(() => observer.disconnect());
  }

  private applyThemeAttrs(): void {
    if (!this.card) return;
    this.card.dataset.theme = this.theme.name;
    this.card.style.setProperty("--cc-fg", this.theme.fg);
    this.card.style.setProperty("--cc-muted", this.theme.muted);
    this.card.style.setProperty("--cc-faint", this.theme.faint);
    this.card.style.setProperty("--cc-accent", this.theme.accent);
    this.card.style.setProperty("--cc-bg", this.theme.bg);
    this.card.style.setProperty("--cc-good", this.theme.good);
    this.card.style.setProperty("--cc-bad", this.theme.bad);
    this.card.style.setProperty("--cc-hairline", this.theme.hairline);
    for (let i = 0; i < PALETTE_RAW.length; i++) {
      this.card.style.setProperty(`--cc-series-${i + 1}`, this._series[i]?.a ?? PALETTE_RAW[i].a);
    }
  }

  private bindEvents(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const point = (ev: Event) => {
      if (!this.alive) return;
      const e = ev as PointerEvent;
      this._at = { x: e.clientX, y: e.clientY };
      this.readPointer(e.clientX, e.clientY);
      this.emitHover(e.clientX, e.clientY);
      if (e.pointerType === "touch") this.holdTouch();
    };
    this.listen(canvas, "pointermove", point);
    this.listen(canvas, "pointerdown", point);
    this.listen(canvas, "pointerleave", (ev) => {
      // Lifting a finger also "leaves". The tooltip stays until the next touch or scroll.
      if ((ev as PointerEvent).pointerType !== "touch") this.leave();
    });
    this.listen(canvas, "blur", () => {
      if (!this._at) this.leave();
    });
    // The browser may drop canvas memory, for example after a GPU reset.
    this.listen(canvas, "contextrestored", () => {
      this._sizeKey = "";
      this.resize();
    });
    this.listen(canvas, "keydown", (ev) => this.onKey(ev as KeyboardEvent));
  }

  private onKey(e: KeyboardEvent): void {
    // Alt+Left is the browser's Back, and Ctrl and Meta have shortcuts of their own.
    if (!this.alive || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape") {
      // Without an open tooltip, Escape belongs to the page, such as a dialog around the chart.
      if (this.hoverIdx < 0) return;
      e.preventDefault();
      this.leave();
      return;
    }
    const last = (this.data.length === 0 ? 0 : this.hoverCount()) - 1;
    const now = this.hoverIdx;
    let next: number;
    if (e.key === "ArrowRight") next = now + 1;
    else if (e.key === "ArrowLeft") next = now < 0 ? last : now - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    if (last < 0) return;
    this._at = null;
    this.hit = null;
    this.hoverIdx = Math.max(0, Math.min(last, next));
    this.update();
    const rect = this.canvas.getBoundingClientRect();
    try {
      const text = this.showHoverTooltip(rect.left + rect.width / 2, rect.top + 12);
      if (this._live) this._live.textContent = text;
    } catch (error) {
      this.hideTip();
      Engine.report(error, this, "interaction");
    }
  }

  /** Forget the hovered mark and close its tooltip. */
  private leave(): void {
    if (!this.alive) return;
    this.hoverIdx = -1;
    this.hit = null;
    this.mx = -1;
    this.my = -1;
    this._at = null;
    this._rehover = false;
    this.hideTip();
    try {
      this.onLeave();
    } catch (error) {
      Engine.report(error, this, "interaction");
    }
    this.update();
  }

  /** Close the shared tooltip, but only when this chart opened it. */
  private hideTip(): void {
    this._touch?.abort();
    this._touch = null;
    if (this._tipOpen) Tooltip.hide();
    this._tipOpen = false;
  }

  /** The rows changed, so a hovered index means nothing. */
  private dropHover(): void {
    this.hoverIdx = -1;
    this.hit = null;
    if (this._at) this._rehover = true;
    else if (this._tipOpen) this.hideTip();
  }

  /** Hover the mark that is under the resting pointer now. */
  private findAgain(): void {
    this._rehover = false;
    if (this._at) this.emitHover(this._at.x, this._at.y);
  }

  private holdTouch(): void {
    if (this._touch || !this._tipOpen) return;
    this._touch = new AbortController();
    const { signal } = this._touch;
    const close = (ev: Event) => {
      if (ev.target !== this.canvas) this.leave();
    };
    document.addEventListener("pointerdown", close, { signal, capture: true });
    document.addEventListener("scroll", close, { signal, capture: true, passive: true });
  }

  private readPointer(x: number, y: number): void {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect) return;
    // The rectangle is larger or smaller than the plot under a CSS scale.
    this.mx = (x - rect.left) * (rect.width > 0 ? this.w / rect.width : 1);
    this.my = (y - rect.top) * (rect.height > 0 ? this.h / rect.height : 1);
  }

  private emitHover(cx: number, cy: number): void {
    try {
      if (this.data.length === 0 || !(this.w >= 2) || !(this.h >= 2)) {
        this.hoverIdx = -1;
        this.hit = null;
      } else {
        this.updateHover();
        if (!Number.isFinite(this.hoverIdx) || this.hoverIdx < 0 || this.hoverIdx >= this.hoverCount()) {
          this.hoverIdx = -1;
          this.hit = null;
        }
      }
      this.update();
      this.showHoverTooltip(cx, cy);
    } catch (error) {
      this.hideTip();
      Engine.report(error, this, "interaction");
    }
  }

  /** Returns the text it shows, or an empty string. */
  private showHoverTooltip(cx: number, cy: number): string {
    if (this.hoverIdx < 0 || this.hoverIdx >= this.hoverCount()) {
      this.hideTip();
      return "";
    }
    const raw = this.data[Math.min(this.hoverIdx, this.data.length - 1)];
    const shaped =
      this.data.length <= REREAD ? this.rows()[Math.min(this.hoverIdx, this.data.length - 1)] : null;
    const item = (shaped ?? raw) as T;
    if (!raw) {
      this.hideTip();
      return "";
    }
    // Tooltip colors resolve against this chart's variables, like `render`.
    const depth = pushStyleHost(this);
    let title: string;
    let rows: TooltipRow[];
    try {
      const own = this.options.tooltip?.((shaped?._raw ?? raw) as ChartDatum, this.hoverIdx);
      title = own?.title ?? this.tooltipTitle(item);
      rows = (own?.rows ?? this.tooltipRows(item)).map((row) => ({
        label: String(row.label ?? ""),
        color: row.color,
      }));
    } finally {
      popStyleHost(depth);
    }
    const hit = this.hit;
    if (hit?.aggregated && (hit.aggregateCount ?? 0) > 1) {
      rows.push({
        label: hit.sourceRange
          ? `raw point in bucket ${hit.sourceRange[0]}–${hit.sourceRange[1]}`
          : `${hit.aggregateCount} points share this cell`,
        color: undefined,
      });
    }
    if (!title && rows.length === 0) {
      this.hideTip();
      return "";
    }
    Tooltip.show(cx, cy, title, rows, this.theme.name, this._tooltip);
    this._tipOpen = true;
    return [title, ...rows.map((row) => row.label)].filter(Boolean).join(", ");
  }

  private legendNode(label: string, color?: string): HTMLElement {
    const row = document.createElement("div");
    row.className = "cc-legend-item";
    const dot = document.createElement("span");
    dot.className = "cc-legend-dot";
    if (color && (isSafeColor(color) || isCardToken(color))) dot.style.background = color;
    const text = document.createElement("span");
    text.textContent = label.trim();
    row.append(dot, text);
    return row;
  }
}

/**
 * The row itself when every number in it is finite. Otherwise a copy with `null`
 * for NaN and the infinities, which every chart skips as a missing value.
 */
function withoutGaps(value: unknown, depth = 0): unknown {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "object" || value === null || value instanceof Date || depth > 8) return value;
  let copy: any = null;
  for (const key of Object.keys(value)) {
    const item = (value as any)[key];
    const clean = withoutGaps(item, depth + 1);
    if (clean === item) continue;
    copy ??= Array.isArray(value) ? value.slice() : { ...value };
    copy[key] = clean;
  }
  return copy ?? value;
}

function statCell(value: string, label: string): { cell: HTMLElement; num: HTMLElement } {
  const cell = document.createElement("div");
  cell.className = "cc-stat";
  const num = document.createElement("div");
  num.className = "cc-stat-num";
  num.textContent = value;
  const cap = document.createElement("div");
  cap.className = "cc-stat-label";
  cap.textContent = label;
  cell.append(num, cap);
  return { cell, num };
}

function mergeOptions(title?: string | ChartOptions, key?: string, opts?: ChartOptions): ChartOptions {
  if (typeof title === "object" && title !== null) return { ...title };
  return {
    ...(title ? { title } : {}),
    ...(key ? { key } : {}),
    ...(opts ?? {}),
  };
}

const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Short date in UTC, so a server and a browser print the same day. */
export function dateLabel(time: number): string {
  return Number.isFinite(time) ? SHORT_DATE.format(time) : "–";
}

/** A number as is, a `Date` or an ISO date string as milliseconds, anything else as NaN. */
export function timeOf(value: unknown): number {
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  return typeof value === "string" && /^\d{4}-\d{2}/.test(value) ? Date.parse(value) : NaN;
}

/** Legend dots point at the card's resolved series color, so a CSS change recolors them too. */
function seriesToken(index: number): string {
  return `var(--cc-series-${(index % PALETTE_RAW.length) + 1})`;
}
