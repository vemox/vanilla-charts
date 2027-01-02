import {
  activeSeries,
  DEFAULT_HEAT,
  LIGHT_HEAT,
  type ChartMetrics,
  metricsOf,
  overlayTheme,
  popStyleHost,
  pushStyleHost,
  readStyleMap,
  type SeriesStop,
  type TooltipTokens,
} from "./css-theme.ts";
import { colorOf } from "./color.ts";
import {
  candleBox,
  clipRect,
  crisp,
  cullAxisLabels,
  fillBox,
  fitRadius,
  hair,
  NONE,
  measureText,
  popAt,
  roundRect,
  setDrawSizes,
  setPixelRatio,
  setPop,
  snap,
} from "./draw.ts";
import { Engine, type DeviceBox } from "./engine.ts";
import { fixedScale, niceScale, type Scale, setScaleFrame } from "./scale.ts";
import {
  DEFAULT_TIMING,
  ease,
  HOLD,
  HoverFade,
  LINGER,
  mixRows,
  type MotionTiming,
  NO_MOTION,
  timingOf,
} from "./motion.ts";
import { drawOverview, type Source, sourceOf } from "./envelope.ts";
import { retainRows } from "./lod.ts";
import { Zoom, type ZoomHost, type ZoomView } from "./zoom.ts";
import { Selection, type SeriesSelection } from "./selection.ts";
import { niceStep } from "./series.ts";
import {
  fmtNum,
  fmtStep,
  fmtValue,
  isCardToken,
  isChartDatum,
  luminance,
  maxOf,
  minOf,
  mixColor,
  parseColor,
  readableOn,
  rgba,
} from "./math.ts";
import { PALETTE_LIGHT, PALETTE_RAW, resolveTheme, themeFont } from "./theme.ts";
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

/** Row height of the list beside a round chart. */
const LIST_LINE = 22;
const LIST_LEAST = 15;
const MORE_LINE = 18;
/** Default room around the plot, in CSS pixels. Labels of the axes go there. */
export const PAD: Padding = { top: 16, right: 16, bottom: 30, left: 44 };

/** Default font of the text on a canvas. */
export const FONT = '11px "IBM Plex Sans", "Instrument Sans", Inter, -apple-system, sans-serif';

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
/** The same for the numbers in lists of values that rows hold. */
const REREAD_VALUES = 20_000;

/** Longest dataset that moves row by row to the next one. */
const MORPH = 2000;

/**
 * How a chart enters.
 * `grow`: values rise from the zero line.
 * `sweep`: arcs unfold around the circle.
 * `pop`: dots and cells open one after the other.
 * `wipe`: marks appear from left to right, the axes stand from the start.
 * `reveal`: the whole drawing appears from left to right.
 * `fade`: the drawing fades in.
 */
export type Entrance = "grow" | "sweep" | "pop" | "wipe" | "reveal" | "fade";

/** Rows that stand in for `data` during a draw, with everything derived from them. */
interface Frame<T> {
  data: T[];
  gen: number;
  /** Place of the first row in the real data. */
  offset: number;
  shaped: { gen: number; length: number; rows: Shaped[] } | null;
  scales: Map<string, { gen: number; length: number; scale: Scale }>;
  axes: Map<string, Map<string, number>>;
}

interface Change<T> {
  rows: readonly T[];
  from: readonly Scale[];
  to: readonly Scale[] | null;
  /** Rows of the last step, where the next change would start. */
  now: T[] | null;
  start: number;
  t: number;
}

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
  /** Width of a series line, from `--charts-line-width`. */
  lineWidth = 1;
  /** Marker radius from `--charts-point-radius`. */
  pointRadius = 3;
  /** Corner radius hint from `--charts-bar-radius`. */
  barRadius = 4;
  /** Grid stroke from `--charts-grid-width`. */
  gridWidth = 1;
  /** Every other size, opacity, and dash pattern from CSS. */
  css: ChartMetrics = metricsOf({});
  /** The chart is on screen for certain. It enters then, not while it is still below the fold. */
  seen = false;
  /** How the chart enters. See `Entrance`. */
  protected entrance: Entrance = "fade";
  /**
   * What `options.zoom` does. `rows` draws only the rows in view, as if there were no others.
   * `window` leaves the view to the chart itself. `none` for charts without an order along x.
   */
  protected zooms: "none" | "rows" | "window" = "none";
  /** The view, while `options.zoom` is on. */
  protected zoom: Zoom | null = null;
  /** False for layouts that can flip between two sets of rows, such as a treemap. */
  protected morphs = true;
  /**
   * What a legend entry stands for. `rows`: a row of data, which `focus` then fades by itself.
   * `series`: everything else, drawn with `pale` or `strength`. `none`: the legend only names colors.
   */
  protected picks: "none" | "series" | "rows" = "none";
  protected refits = false;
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
  private _derived: { from: readonly Shaped[]; key: string; rows: readonly object[] } | null = null;
  private _axes = new Map<string, Map<string, number>>();
  private _scales = new Map<string, { gen: number; length: number; scale: Scale }>();
  private _fade = new HoverFade();
  /** Time of the last movement step. 0 while the chart rests. */
  private _clock = 0;
  /** The next draw belongs to a movement. Without this, `render` draws the finished state. */
  private _stepped = false;
  /** Start of the entrance: null before, NaN when it is over. */
  private _entered: number | null = null;
  /** 0–1, how much of the entrance is done. */
  private _enter = 1;
  private _change: Change<T> | null = null;
  /** Scales of the last draw, for the next change of rows. */
  private _tape: Scale[] = [];
  private _cssMotion: Readonly<MotionTiming> = DEFAULT_TIMING;
  private _motion: ChartOptions["animation"];
  /** The marks are clipped to the part that has entered. */
  private _wipe: { x: number; w: number } | null = null;
  /** Rows before the first one in `data` during a zoomed draw. */
  protected _offset = 0;
  /** The rows in view, kept while the view stands still. */
  private _view: { key: string; from: T[]; frame: Frame<T> } | null = null;
  /** `extent()` when the view was last fitted. */
  private _extent = 0;
  private _stripKey = "";
  /** A drag or a pinch is going on. */
  private _gesture = false;
  private _views = 0;
  private _drawing = false;
  private _names: readonly string[] | "values" = [];
  private _slots: readonly number[] | null = null;
  private _legendSig = "";
  private _fixedLegend: readonly LegendItem[] | null = null;
  private _selection = new Selection();
  private _entries: HTMLElement[] = [];
  private _origin = { x: 0, y: 0 };
  private _keys: { box: HTMLElement; list: HTMLElement[]; sig: string; used: boolean } | null = null;
  private _shown: Scale | null = null;
  private _easedAt = 0;
  /** Widest value label of the current draw, and the margin to return to. Null when the caller fixed it. */
  private _axisWidth = 0;
  /** Top of the list below a round chart. Null when the list stands beside it. */
  private _listTop: number | null = null;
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
  private _tooltip: TooltipTokens = {
    background: "",
    color: "",
    border: "",
    radius: "10px",
    title: "",
    vars: {},
  };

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
    this._motion = options.animation;
    this._selection.configure(options.seriesInteraction);
    this.buildDOM(container);
    this.resize();
    this.bindEvents();
    this.watchStyles(container);
    const draw = this.render.bind(this);
    this.render = () => {
      this.applyStyles();
      if (this.small()) this.reread();
      const depth = pushStyleHost(this);
      this.useSizes();
      if (!this._stepped) this.settle();
      this._stepped = false;
      try {
        if (this._rehover) this.findAgain();
        this.compose(draw);
      } finally {
        setScaleFrame(1);
        setPop();
        popStyleHost(depth);
      }
    };
    Engine.register(this);
  }

  /** The drawing functions work in the pixels and sizes of the chart in use. */
  private useSizes(): void {
    setPixelRatio(this.canvas.width / this.w);
    setDrawSizes(this.css);
  }

  /** Draw the rows, or a step on the way to them. */
  private compose(draw: () => void): void {
    if (this.rowCount === 0) {
      this.ctx?.clearRect(0, 0, this.w, this.h);
      this.dropKeys();
      this.drawEmpty();
      return;
    }
    this.paintStrip();
    const change = this._change;
    if (!change || this.zoom?.active) {
      this.inView(() => this.pass(draw, null));
      return;
    }
    if (!change.to) {
      // One draw of the final state collects its scales. The step below paints over it.
      this.pass(draw, null);
      change.to = this._tape;
    }
    const rows = mixRows(change.rows, this.data, change.t);
    this.withRows(this.frame(rows, 0), () => this.pass(draw, change));
    change.now = rows;
  }

  private pass(draw: () => void, change: Change<T> | null): void {
    const ctx = this.ctx;
    const share = this._enter;
    const kind = this.entrance;
    const once = () => {
      const tape: Scale[] = [];
      setScaleFrame(
        kind === "grow" ? share : 1,
        this.data.length <= MORPH ? tape : null,
        change && { from: change.from, to: change.to ?? [], t: change.t },
      );
      setPop(kind === "sweep" || kind === "pop" ? share : 1, this.w);
      // A frame starts from canvas defaults. Line width, dashes, and alpha used
      // to leak from the last mark of the previous frame into axis strokes.
      ctx?.save();
      if (ctx) ctx.lineJoin = "round";
      if (ctx && kind === "reveal" && share < 1) {
        ctx.clearRect(0, 0, this.w, this.h);
        clipRect(ctx, 0, 0, this.w * share, this.h);
      }
      this._drawing = true;
      try {
        draw();
        this._tape = tape;
      } finally {
        this._drawing = false;
        this._wipe = null;
        // The clip of a wipe is one more level. A restore too many does nothing.
        ctx?.restore();
        ctx?.restore();
      }
    };
    this._axisWidth = 0;
    if (this._keys) this._keys.used = false;
    if (this.canvas) this.canvas.style.opacity = kind === "fade" && share < 1 ? String(share) : "";
    once();
    // Long value labels get a wider margin. The second pass draws with it.
    if (ctx && this.fitAxis()) once();
    if (this._keys && !this._keys.used) this.dropKeys();
  }

  private frame(data: T[], offset: number): Frame<T> {
    return { data, offset, gen: -++this._views, shaped: null, scales: new Map(), axes: new Map() };
  }

  /** Run `work` as if the rows of `frame` were the data. */
  private withRows<R>(frame: Frame<T>, work: () => R): R {
    const { data, dataGen, hoverIdx, _offset, _shaped, _scales, _axes } = this;
    this.data = frame.data;
    this.dataGen = frame.gen;
    this._offset = frame.offset;
    this._shaped = frame.shaped;
    this._scales = frame.scales;
    this._axes = frame.axes;
    const inside = hoverIdx - frame.offset;
    this.hoverIdx = inside >= 0 && inside < frame.data.length ? inside : -1;
    try {
      return work();
    } finally {
      frame.shaped = this._shaped;
      this.data = data;
      this.dataGen = dataGen;
      this.hoverIdx = hoverIdx;
      this._offset = _offset;
      this._shaped = _shaped;
      this._scales = _scales;
      this._axes = _axes;
    }
  }

  /** The rows in view of a chart that zooms by rows. Null when all of them are. */
  private viewFrame(): Frame<T> | null {
    const { zoom } = this;
    if (this.zooms !== "rows" || !zoom?.active) return null;
    const count = this.data.length;
    const from = Math.max(0, Math.min(count - 1, Math.floor(zoom.now.from + 1e-6)));
    const to = Math.max(from + 1, Math.min(count, Math.ceil(zoom.now.to - 1e-6)));
    const key = `${this.dataGen}:${from}:${to}`;
    if (this._view?.key !== key || this._view.from !== this.data)
      this._view = { key, from: this.data, frame: this.frame(this.data.slice(from, to), from) };
    return this._view.frame;
  }

  /** Run `work` on the rows in view. */
  private inView<R>(work: () => R): R {
    const frame = this.viewFrame();
    return frame ? this.withRows(frame, work) : work();
  }

  /** Rows of the chart, in view or not. */
  get rowCount(): number {
    return this.data.length;
  }

  /** One row as the tooltip and `hit` see it. */
  protected rowAt(index: number): T {
    return this.data[index];
  }

  /** First and last row in view. */
  get view(): ZoomView {
    const last = this.rowCount - 1;
    if (!this.zoom?.active) return { from: 0, to: last };
    const { from, to } = this.zoom.aim;
    return this.zooms === "window"
      ? { from: Math.max(0, Math.ceil(from - 1e-6)), to: Math.floor(to + 1e-6) }
      : { from: Math.max(0, Math.round(from)), to: Math.max(Math.round(from), Math.round(to) - 1) };
  }

  /** Show rows `from` to `to`, by index. Needs `options.zoom`. */
  zoomTo(from: number, to: number): void {
    const [a, b] = from <= to ? [from, to] : [to, from];
    if (Number.isFinite(a + b)) this.zoom?.go(a, this.zooms === "window" ? b : b + 1);
  }

  /** Show all rows. */
  resetZoom(): void {
    this.zoom?.all();
  }

  private extent(): number {
    return Math.max(0, this.zooms === "window" ? this.rowCount - 1 : this.rowCount);
  }

  private openZoom(): void {
    const { zoom } = this.options;
    if (!zoom || this.zooms === "none" || this.zoom || !this.alive) return;
    const host: ZoomHost = {
      card: this.card,
      wrap: this.wrap,
      canvas: this.canvas,
      extent: () => this.extent(),
      area: () => ({
        x: this.pad.left,
        y: this.pad.top,
        w: Math.max(1, this.w - this.pad.left - this.pad.right),
        h: Math.max(1, this.h - this.pad.top - this.pad.bottom),
      }),
      toX: (clientX) => {
        const rect = this.canvas.getBoundingClientRect();
        return (clientX - rect.left) * (rect.width > 0 ? this.w / rect.width : 1);
      },
      moved: (byHand) => {
        this.update();
        if (byHand) this.options.onZoom?.(this.view);
      },
      busy: (on) => {
        this._gesture = on;
        if (on) this.leave();
      },
    };
    this.zoom = new Zoom(host, zoom === true ? {} : zoom);
    this._extent = this.extent();
    this._cleanups.push(() => this.zoom?.destroy());
    this.resizeStrip();
  }

  /** The rows changed. A view that showed everything still does. */
  private refitZoom(keep: boolean, dropped = 0): void {
    this._stripKey = "";
    this.zoom?.refit(this._extent, keep, this.followLatest, dropped);
    this._extent = this.extent();
  }

  private resizeStrip(): void {
    const strip = this.zoom?.strip;
    if (!strip) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const width = Math.max(1, Math.round((strip.clientWidth || this.w) * dpr));
    const height = Math.max(1, Math.round((strip.clientHeight || 28) * dpr));
    this._stripKey = "";
    if (strip.width === width && strip.height === height) return;
    strip.width = width;
    strip.height = height;
  }

  /** Paint the overview strip again with the next frame. */
  protected redrawStrip(): void {
    this._stripKey = "";
  }

  private paintStrip(): void {
    const strip = this.zoom?.strip;
    const key = `${this.dataGen}:${this.rowCount}`;
    if (!strip || key === this._stripKey) return;
    this._stripKey = key;
    const ctx = strip.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOverview(ctx, this.overview(), strip.width / dpr, strip.height / dpr, dpr);
  }

  /** The lines of the overview strip. One value for each row, unless a chart has more to show. */
  protected overview(): { source: Source; color: string }[] {
    const values = new Float64Array(this.data.length);
    this.data.forEach((row, i) => {
      const { y, value, c, values: list } = row as Shaped;
      const sum = Array.isArray(list) ? list.reduce((all: number, v) => all + (Number(v) || 0), 0) : NaN;
      const one = y ?? value ?? c ?? sum;
      values[i] = typeof one === "number" ? one : NaN;
    });
    return [{ source: sourceOf(values), color: PALETTE[this._slots?.[0] ?? 0].a }];
  }

  /** Durations in force: system setting, then `Engine.animation`, then the chart, then CSS. */
  get timing(): Readonly<MotionTiming> {
    if (Engine.reducedMotion || !Engine.animation) return NO_MOTION;
    if (this._cssMotion === NO_MOTION && this._motion !== true) return NO_MOTION;
    return timingOf(this._motion, this._cssMotion === NO_MOTION ? DEFAULT_TIMING : this._cssMotion);
  }

  /** Turn movement on or off, or change its durations. The same values as `options.animation`. */
  setAnimation(animation: ChartOptions["animation"]): void {
    this._motion = animation;
    this.card.toggleAttribute("data-still", this.timing === NO_MOTION);
    this.settle();
    this.update();
  }

  /** Let the chart enter once more. */
  replay(): void {
    if (!this.alive) return;
    this._entered = null;
    this.update();
  }

  /** Jump to the end of every movement. */
  settle(): void {
    this._fade.settle(this.hoverIdx);
    this._selection.settle();
    this._entered = NaN;
    this._enter = 1;
    this._change = null;
    this._clock = 0;
    this.zoom?.step(0, 0);
  }

  /** One step of every movement. The engine calls it before each draw. True while there is more to come. */
  animate(ts: number): boolean {
    if (!this.alive) return false;
    // After a rest the clock starts again, or the first step would be the whole way.
    const dt = this._clock > 0 ? Math.min(100, Math.max(0, ts - this._clock)) : 16;
    const was = this._clock > 0;
    const timing = this.timing;
    let busy = this._fade.step(this.hoverIdx, ts, dt, timing.hover, this._at ? LINGER : HOLD);
    if (this._tipOpen && this.hoverIdx < 0 && this._fade.aim < 0) this.hideTip();
    if (this.zoom?.step(dt, timing.update)) {
      busy = true;
      // Another mark is under the resting pointer now.
      if (this._at) this._rehover = true;
    }
    if (this._selection.step(dt, this._selection.mode === "isolate" ? timing.update : timing.hover))
      busy = true;
    let moved = busy;
    if (!Number.isNaN(this._entered ?? 0) && this.rowCount > 0) {
      moved = true;
      if (!(timing.enter > 0)) this._entered = NaN;
      else if (this._entered === null && this.seen) this._entered = ts;
      const done = this._entered === null ? 0 : (ts - this._entered) / timing.enter;
      this._enter = Number.isNaN(done) ? 1 : ease(done, timing.easing);
      if (done >= 1) this._entered = NaN;
      if (this._entered !== null && !Number.isNaN(this._entered)) busy = true;
      // Waiting to be seen. The observer will ask for the next frame.
      if (this._entered === null && !this.dirty) moved = false;
    }
    const change = this._change;
    if (change) {
      moved = true;
      if (change.start === 0) change.start = ts;
      const done = timing.update > 0 ? (ts - change.start) / timing.update : 1;
      change.t = ease(done, timing.easing);
      if (done >= 1) this._change = null;
      else busy = true;
    }
    this._clock = busy ? ts : 0;
    if (moved || was) this.dirty = true;
    this._stepped = true;
    return busy;
  }

  /** Share of its full length that a bar has while the chart grows. For lengths that do not come from a `Scale`. */
  protected get growth(): number {
    return this.entrance === "grow" && this._drawing ? this._enter : 1;
  }

  /** The rows that are on the canvas now, if the next ones can start from there. */
  private beginChange(): { rows: readonly T[]; from: Scale[] } | null {
    if (!this.morphs || !this.seen || !(this.timing.update > 0)) return null;
    if (!Number.isNaN(this._entered) || this.data.length === 0 || this.data.length > MORPH) return null;
    if (this.zoom?.active) return null;
    return { rows: this._change?.now ?? this.data.slice(), from: this._tape };
  }

  private startChange(before: { rows: readonly T[]; from: Scale[] } | null): void {
    this._change = null;
    if (!before || this.data.length === 0 || this.data.length > MORPH) return;
    this._change = { ...before, to: null, now: null, start: 0, t: 0 };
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
    const own = this._series[index] ?? this._series[index % 8];
    return own ?? this.palette[index % 8];
  }

  /** Default colors for the card behind the chart, judged by how light it is. */
  private get palette(): ReadonlyArray<SeriesStop> {
    const card = parseColor(this.theme.bg);
    const light = card.a > 0.5 ? luminance(card) > 0.35 : this.theme.name === "light";
    return light ? PALETTE_LIGHT : PALETTE_RAW;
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

  /** Heatmap color for `t` in 0–1, blended between `--charts-heat-low`, `-mid`, and `-high`. */
  heatStop(t: number): string {
    const heat = this.theme.heat ?? (this.theme.name === "light" ? LIGHT_HEAT : DEFAULT_HEAT);
    const at = Math.min(1, Math.max(0, t || 0)) * 2;
    return at < 1 ? mixColor(heat[0], heat[1], at) : mixColor(heat[1], heat[2], at - 1);
  }

  /** Opacity of mark `index`: the others step back while one is hovered. */
  protected focus(index: number, rest = 0.4): number {
    if (this.picks === "rows" && this._selection.index >= 0) return this.strength(this.seriesOf(index));
    const { dim } = this._fade;
    if (dim === 0) return this.picks === "rows" ? this.strength(this.seriesOf(index)) : 1;
    const low = 1 - (1 - rest) * ((1 - this.css.hoverOpacity) / 0.6);
    return 1 - (1 - Math.max(0, low)) * dim * (1 - this.lit(index));
  }

  protected seriesOf(index: number): number {
    return this.picks === "rows" ? index + this._offset : -1;
  }

  /** How strongly series `s` is drawn: 1 normally, less while another one is selected, 0 when it is hidden. */
  protected strength(s: number): number {
    return this._selection.of(s);
  }

  protected presence(s: number): number {
    return this._selection.mode === "isolate" ? this._selection.of(s) : 1;
  }

  protected hides(s: number): boolean {
    return this._selection.hides(s);
  }

  /** `color` as strong as series `s` is now. On an opaque card it stays opaque, so nothing shines through. */
  protected pale(color: string, s: number, share: number = this.strength(s)): string {
    if (share >= 1) return color;
    if (parseColor(this.theme.bg).a < 1) return rgba(color, share);
    return mixColor(this.theme.marker, color, share);
  }

  protected paleText(color: string, s: number): string {
    return this.pale(color, s, Math.sqrt(this.strength(s)));
  }

  /** Draw marks 0 to `count`: hidden ones not at all, those of the selected series last, on top of the others. */
  protected inOrder(
    count: number,
    draw: (index: number) => void,
    seriesOf: (index: number) => number = (index) => index,
  ): void {
    const { index: top } = this._selection;
    for (let i = 0; i < count; i++) {
      const s = seriesOf(i);
      if ((top < 0 || s !== top) && this.strength(s) > 0) draw(i);
    }
    if (top >= 0) for (let i = 0; i < count; i++) if (seriesOf(i) === top) draw(i);
  }

  protected groupedBar(
    s: number,
    count: number,
    group: { slot: number; bar: number; innerGap: number; pad: number },
    alone: { bar: number; pad: number },
  ): { x: number; w: number } {
    const x = group.pad + s * (group.bar + group.innerGap);
    const { mode, last } = this._selection;
    if (mode !== "isolate" || s !== last || count < 2) return { x, w: group.bar };
    const gone = 1 - this.strength(s === 0 ? 1 : 0);
    return { x: x + (alone.pad - x) * gone, w: group.bar + (alone.bar - group.bar) * gone };
  }

  /** How far mark `index` is lit by the pointer, 0–1. */
  protected lit(index: number): number {
    return this._fade.of(index + this._offset);
  }

  /** A value for mark `index`: `rest` normally, `on` when it is hovered, `off` when another one is. */
  protected tint(index: number, rest: number, on: number, off: number): number {
    const { dim } = this._fade;
    if (dim === 0) return rest;
    const lit = this.lit(index);
    const back = rest + (off - rest) * ((1 - this.css.hoverOpacity) / 0.6);
    return Math.max(0, lit * on + (1 - lit) * (rest + (back - rest) * dim));
  }

  /** Where the pointer stands among the rows. Slides from row to row and fades in and out. */
  protected cursor(): { at: number; alpha: number } | null {
    const { dim, at } = this._fade;
    const place = at - this._offset;
    if (dim === 0 || !(place >= 0) || place > this.rowCount - 1) return null;
    return { at: place, alpha: dim };
  }

  /** `valueAt` between two rows, for marks that follow a sliding cursor. */
  protected between(at: number, valueAt: (index: number) => number): number {
    const low = Math.floor(at);
    const a = valueAt(low);
    if (at === low) return a;
    const b = valueAt(low + 1);
    return Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * (at - low) : at - low < 0.5 ? a : b;
  }

  /** Vertical line of the cursor. */
  protected drawCursor(x: number, y0: number, y1: number, alpha: number): void {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    const { cursorColor, cursorWidth, cursorDash } = this.css;
    this.rule(x, y0, x, y1, cursorColor || this.theme.hairline, cursorWidth, cursorDash);
    this.ctx.restore();
  }

  /** Dot of the cursor on a series. */
  protected drawCursorDot(x: number, y: number, color: string, alpha: number): void {
    if (!Number.isFinite(x + y)) return;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.dot(x, y, this.css.hoverRadius, color);
    this.ctx.restore();
  }

  /** A dashed line for a target, a limit, or a share. */
  protected reference(x0: number, y0: number, x1: number, y1: number, color: string): void {
    this.rule(x0, y0, x1, y1, color, this.css.ruleWidth, this.css.referenceDash);
  }

  /** `color` for a translucent fill. `--charts-fill-opacity` scales it. */
  protected wash(color: string, alpha: number): string {
    return rgba(color, Math.min(1, alpha * this.css.fillOpacity));
  }

  /** Fill from the line of a series down to nothing. */
  protected washDown(color: string, top: number, bottom: number, alpha = 0.28): CanvasGradient {
    const fill = this.ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, this.wash(color, alpha));
    fill.addColorStop(1, rgba(color, 0));
    return fill;
  }

  /** Radius of dot `index`: grows a little under the pointer. */
  protected swell(index: number, rest: number = this.pointRadius): number {
    return rest > 0 || this.lit(index) > 0 ? rest + (this.css.hoverRadius - rest) * this.lit(index) : 0;
  }

  /** Set `hit` for the hovered row: the series that is nearest to the pointer. */
  protected hitSeries(markType: string, x: number, count: number, yAt: (series: number) => number): void {
    this.hit = null;
    if (this.hoverIdx < 0) return;
    let near = Infinity;
    for (let s = 0; s < count; s++) {
      if (count > 1 && this.hides(s)) continue;
      const y = yAt(s);
      const gap = Math.abs(this.my - y);
      if (!(gap < near)) continue;
      near = gap;
      this.hit = {
        datum: this.rowAt(this.hoverIdx),
        sourceIndex: this.hoverIdx,
        seriesIndex: s,
        markType,
        distancePx: Math.hypot(this.mx - x, gap),
        anchorX: x,
        anchorY: y,
      };
    }
  }

  /** Outline around a hovered cell. The path must be the current one. */
  protected outline(index: number): void {
    const alpha = this.lit(index);
    if (alpha === 0 || !(this.css.outlineWidth > 0)) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = hair(this.css.outlineWidth);
    ctx.strokeStyle = this.theme.fg;
    ctx.stroke();
    ctx.restore();
  }

  /** Box and whiskers on whole pixels. The median is a gap in the card color. Arguments run from top to bottom. */
  protected whiskers(
    cx: number,
    width: number,
    max: number,
    q3: number,
    median: number,
    q1: number,
    min: number,
    color: string,
  ): void {
    const ctx = this.ctx;
    const x0 = snap(cx - width / 2);
    const x1 = snap(cx + width / 2);
    const mid = (x0 + x1) / 2;
    const cap = Math.round(width / 4);
    this.rule(mid, max, mid, min, color);
    this.rule(mid - cap, max, mid + cap, max, color);
    this.rule(mid - cap, min, mid + cap, min, color);
    const height = Math.max(1, q1 - q3);
    roundRect(ctx, x0, q3, x1 - x0, height, fitRadius(x1 - x0, height, 3));
    ctx.fillStyle = color;
    ctx.fill();
    this.rule(x0, median, x1, median, this.theme.marker, this.css.targetWidth);
  }

  /** Candle on whole pixels: a hairline wick, centered on the body. Prices come as y coordinates. */
  protected candle(
    x: number,
    width: number,
    high: number,
    low: number,
    open: number,
    close: number,
    color: string,
  ): void {
    const body = candleBox(x, Math.min(width, this.css.candleMaxWidth), this.css.ruleWidth);
    this.rule(body.mid, high, body.mid, low, color);
    this.ctx.fillStyle = color;
    fillBox(this.ctx, body.x, Math.min(open, close), body.w, Math.max(1, Math.abs(close - open)));
  }

  /** A data point: a dot with a ring in the card color, so it reads on top of lines and other dots. */
  protected dot(x: number, y: number, size: number, color: string, ring: number = this.css.ringWidth): void {
    const ctx = this.ctx;
    const radius = this.entrance === "pop" ? size * popAt(x) : size;
    if (!(radius > 0)) return;
    ctx.beginPath();
    ctx.arc(x, y, radius + ring, 0, Math.PI * 2);
    ctx.fillStyle = this.theme.marker;
    if (ring > 0) ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  /** Text inside a cell at `x`. It appears when the cell has opened far enough to hold it. */
  protected cellText(x: number, draw: () => void): void {
    const share = popAt(x);
    if (share === 1) return draw();
    this.ctx.save();
    this.ctx.globalAlpha = share ** 5;
    draw();
    this.ctx.restore();
  }

  /** A straight horizontal or vertical line on whole device pixels. */
  protected rule(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    width: number = this.css.ruleWidth,
    dash?: number[],
  ): void {
    if (!(width > 0)) return;
    const ctx = this.ctx;
    const flat = y0 === y1;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = hair(width);
    ctx.lineCap = "butt";
    if (dash?.length) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(flat ? snap(x0) : crisp(x0, width), flat ? crisp(y0, width) : snap(y0));
    ctx.lineTo(flat ? snap(x1) : crisp(x1, width), flat ? crisp(y1, width) : snap(y1));
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Legend column beside a round chart: swatch, name, and value in text colors.
   * Returns the left edge and the row height for hit tests.
   */
  protected sideList(
    x: number,
    cy: number,
    all: readonly { name: string; value: string; color: string }[],
    litOf: (index: number) => number = (index) => this.lit(index),
  ): void {
    const ctx = this.ctx;
    const font = this.textFont(400, 11.5);
    const strong = this.textFont(600, 11.5);
    const hidden = all.length - this.listed(all.length);
    const rows = hidden > 0 ? all.slice(0, all.length - hidden) : all;
    const lines = rows.length + (hidden > 0 ? 1 : 0);
    const line = Math.min(LIST_LINE, (this.h - 8) / Math.max(1, lines));
    const width = maxOf(rows.map((row) => measureText(ctx, strong, row.value)));
    const right = Math.min(this.w - 4, x + this.listWidth(rows, this._listTop === null ? undefined : 1));
    const middle = this._listTop === null ? cy : this._listTop + (lines * line) / 2;
    const yOf = (i: number) => middle + (i - (lines - 1) / 2) * line;
    const top = this._selection.index;
    ctx.save();
    ctx.textBaseline = "middle";
    rows.forEach((row, i) => {
      const y = yOf(i);
      const other = top >= 0 && i !== top;
      ctx.globalAlpha =
        top >= 0 ? 1 : 1 - (1 - this.css.hoverOpacity) * this._fade.dim * (1 - Math.min(1, litOf(i)));
      const inset = this.hides(i) ? hair() / 2 : 0;
      roundRect(ctx, x + inset, y - 4 + inset, 8 - inset * 2, 8 - inset * 2, 2);
      if (inset > 0) {
        ctx.lineWidth = hair();
        ctx.strokeStyle = row.color;
        ctx.stroke();
      } else {
        ctx.fillStyle = this.pale(row.color, i);
        ctx.fill();
      }
      ctx.font = font;
      ctx.textAlign = "left";
      ctx.fillStyle = i === top ? this.theme.fg : this.theme.muted;
      ctx.fillText(this.cut(row.name, right - width - 14 - x - 16, font), x + 16, y + 0.5);
      ctx.font = strong;
      ctx.textAlign = "right";
      ctx.fillStyle = other ? this.theme.muted : this.theme.fg;
      ctx.fillText(row.value, right, y + 0.5);
    });
    ctx.restore();
    this.placeKeys(rows, all.length, x, right, line, yOf(0));
    if (hidden > 0) this.drawMore(hidden, x + 16, yOf(rows.length) + 0.5);
  }

  private listed(count: number): number {
    const room = this.h - 8;
    if (count * LIST_LEAST <= room) return count;
    return Math.max(1, Math.floor(room / (LIST_LEAST + 1)) - 1);
  }

  protected fitRows(
    least: number,
    count: number = this.data.length,
    room: number = this.h,
  ): { shown: number; size: number } {
    if (count * least <= room) return { shown: count, size: room / Math.max(1, count) };
    const shown = Math.max(1, Math.min(count, Math.floor((room - MORE_LINE) / least)));
    return { shown, size: Math.max(1, room - MORE_LINE) / shown };
  }

  protected drawMore(hidden: number, x: number, y: number = this.h - MORE_LINE / 2): void {
    if (!(hidden > 0)) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${hidden} more`, x, y);
    ctx.restore();
  }

  protected labelStep(pitch: number): number {
    return Math.max(1, Math.ceil((this.theme.fontSize + 2) / Math.max(pitch, 0.01)));
  }

  /** Width that `sideList` needs, at most 45% of the card. */
  protected listWidth(all: readonly { name: string; value: string }[], share = 0.45): number {
    const rows = all.slice(0, this.listed(all.length));
    const name = maxOf(rows.map((row) => measureText(this.ctx, this.textFont(400, 11.5), row.name)));
    const value = maxOf(rows.map((row) => measureText(this.ctx, this.textFont(600, 11.5), row.value)));
    return Math.min(Math.ceil(name + value) + 16 + 20, this.w * share);
  }

  /** Largest radius of a round chart with `names` around it. Names left and right take from the width. */
  protected ringRadius(names: readonly string[], pad: number): number {
    const widest = maxOf(names.map((name) => measureText(this.ctx, this.font, name)));
    const side = Math.min(widest, this.w * 0.24) + 10;
    return Math.max(12, Math.min(this.h / 2 - pad, this.w / 2 - side));
  }

  /** Center and radius of a round chart with a `sideList` beside or below it, centered as a pair. */
  protected roundWithList(
    rows: readonly { name: string; value: string }[],
    pad = 6,
  ): { cx: number; cy: number; radius: number; x: number } {
    const gap = 28;
    const wide = this.listWidth(rows);
    const beside = Math.min(this.h / 2 - pad, (this.w - wide - gap - 16) / 2);
    // On a narrow card the list goes below, when that leaves the chart more room.
    const below = Math.min(this.w / 2 - pad, (this.h - rows.length * LIST_LINE - 14 - pad) / 2);
    this._listTop = null;
    if (below > beside * 1.15) {
      const radius = Math.max(8, below);
      const total = radius * 2 + 14 + rows.length * LIST_LINE;
      const width = Math.min(this.listWidth(rows, 1), this.w - 16);
      const cy = snap(Math.max(pad, (this.h - total) / 2) + radius);
      this._listTop = cy + radius + 14;
      return {
        cx: snap(this.w / 2),
        cy,
        radius,
        x: Math.round((this.w - width) / 2),
      };
    }
    const radius = Math.max(8, beside);
    const left = Math.max(4, (this.w - radius * 2 - gap - wide) / 2);
    return { cx: snap(left + radius), cy: snap(this.h / 2), radius, x: Math.round(left + radius * 2 + gap) };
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
    this.openZoom();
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
    const before = this.beginChange();
    this.streamable = this.options.streamable !== false;
    this.data = [];
    this.sampleNames = [];
    this.initData();
    this.dropHover();
    this.bumpData();
    this.refitZoom(false);
    this.startChange(before);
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
    const text = name == null ? this.rowLabel(row, index + this._offset) : String(name);
    const one = row.y ?? row.value;
    return {
      ...row,
      idx: Number.isInteger(row.idx) ? row.idx : index + this._offset,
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
  protected derived<T extends object>(from: readonly Shaped[], key: string, make: () => T[]): T[] {
    const kept = this._derived;
    if (kept?.from === from && kept.key === key) return kept.rows as T[];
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

  /** Few enough values to read all of them again for every draw. */
  private small(): boolean {
    if (this.data.length > REREAD) return false;
    let values = 0;
    for (const row of this.data as Shaped[]) values += Array.isArray(row?.values) ? row.values.length : 1;
    return values <= REREAD_VALUES;
  }

  /** Forget prepared rows and scales, so an edit in place shows on this draw. */
  protected reread(): void {
    this._shaped = null;
    this._view = null;
    this._scales.clear();
  }

  /** Color of a mark: the row's own `color`, else the series color for its slot. */
  tone(row: Shaped | null | undefined): SeriesStop {
    const own = colorOf(row?.color);
    if (own) return { a: own, b: own };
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
    let end = 1;
    // The longest beginning that fits.
    for (let over = text.length; over - end > 1;) {
      const half = (end + over) >> 1;
      if (measureText(this.ctx, font, text.slice(0, half) + "…") > width) over = half;
      else end = half;
    }
    return text.slice(0, end).trimEnd() + "…";
  }

  /** Break text into at most two lines of `width`. The second is cut when it is still too long. */
  private wrapText(text: string, width: number): [string, string?] {
    if (measureText(this.ctx, this.font, text) <= width) return [text];
    const words = String(text).split(/\s+/);
    let first = "";
    while (words.length > 1 && measureText(this.ctx, this.font, `${first} ${words[0]}`.trim()) <= width) {
      first = `${first} ${words.shift()}`.trim();
    }
    return first ? [first, this.cut(words.join(" "), width)] : [this.cut(text, width)];
  }

  /** A price, with the decimals a small price needs: 1.0843, but 108.43. */
  price(value: number): string {
    if (this.options.format) return this.options.format(value);
    const size = Math.abs(value);
    if (!Number.isFinite(value)) return "–";
    if (size >= 1000) return fmtValue(value);
    return String(+value.toFixed(size >= 100 ? 2 : size >= 1 ? 4 : 6));
  }

  /** Move the drawn axis toward `target` within `easeMs` while `easeDomain` is on. */
  protected eased(target: Scale): Scale {
    const shown = this._shown;
    if (!this.easeDomain || !shown) {
      this.simActive = false;
      return (this._shown = target);
    }
    const now = performance.now();
    const passed = this.simActive ? Math.min(100, now - this._easedAt) : 16;
    this._easedAt = now;
    const pull = 1 - Math.exp((-passed * 6) / this.easeMs);
    const lo = shown.lo + (target.lo - shown.lo) * pull;
    const hi = shown.hi + (target.hi - shown.hi) * pull;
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
    if (this.zoom && this.rowCount > 0 && (n > 24 || this._offset > 0)) {
      const slot = (mode ?? this.labelMode) === "slot";
      const place = slot
        ? (i: number) => x0 + ((i + 0.5) / n) * w
        : (i: number) => x0 + (i / Math.max(1, n - 1)) * w;
      const label = (i: number) => this.rowLabel(withoutGaps(this.data[i]) as Shaped, i + this._offset);
      return this.drawIndexLabels(y, 0, n - 1, w / Math.max(1, n - 1), place, label);
    }
    const all = n <= 60;
    const ticks = all ? n : 6;
    const labels: string[] = [];
    for (let i = 0; i < ticks; i++) {
      const at = all ? i : Math.round((i / (ticks - 1)) * (n - 1));
      labels.push(this.rowLabel(withoutGaps(this.data[at]) as Shaped, at + this._offset));
    }
    this.drawXLabels(x0, y, w, labels, all ? mode : "point");
  }

  /**
   * Labels at every 1st, 10th, or 2000th row, counted from the first row of all. They move
   * with the rows while the view moves.
   */
  protected drawIndexLabels(
    y: number,
    from: number,
    to: number,
    pitch: number,
    place: (index: number) => number,
    label: (index: number) => string,
  ): void {
    const middle = label(Math.round((from + to) / 2));
    const room =
      Math.max(measureText(this.ctx, this.font, label(to)), measureText(this.ctx, this.font, middle)) + 24;
    const step = roundUp(room / Math.max(pitch, 1e-12));
    const ticks: { x: number; text: string }[] = [];
    for (let k = Math.ceil((from + this._offset) / step); k * step - this._offset <= to; k++) {
      const i = Math.round(k * step - this._offset);
      ticks.push({ x: place(i), text: label(i) });
    }
    this.drawTicks(y, ticks);
  }

  /** Text below the plot, centered at `x`. What does not fit is left out. */
  protected drawTicks(y: number, ticks: readonly { x: number; text: string }[]): void {
    this.whole(() => {
      const { ctx } = this;
      ctx.save();
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.font;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      let free = 2;
      for (const { x, text } of ticks) {
        const half = measureText(ctx, this.font, text) / 2;
        const at = Math.min(Math.max(x, half + 2), this.w - half - 2);
        // A label may shift a little at the edge of the card, but not to another tick.
        if (Math.abs(at - x) > half || at - half < free) continue;
        ctx.fillText(text, at, y + 8);
        free = at + half + 10;
      }
      ctx.restore();
    });
  }

  /** A value in a tooltip. `options.format` wins. */
  fmt(value: unknown): string {
    if (typeof value !== "number") return value == null ? "–" : String(value);
    return this.options.format ? this.options.format(value) : fmtValue(value);
  }

  /** A value on the canvas, where space is tight: 12400 becomes 12.4k. */
  short(value: unknown): string {
    if (typeof value !== "number") return value == null ? "–" : String(value);
    // A number that counts from one value to the next would flicker with all its decimals.
    const calm = this._change ? +value.toFixed(Math.abs(value) >= 10 ? 0 : 1) : value;
    return this.options.format ? this.options.format(calm) : fmtNum(calm);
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
  valueScale(values: ArrayLike<unknown>, headroom = 1.03): Scale {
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
    this.openWipe(null);
    this.drawGrid(x0, y0, w, h, scale.steps);
    // Bars and areas stand on this line, so it is a step stronger than the grid.
    if (scale.lo <= 0 && scale.hi >= 0) {
      const y = y0 + h - scale.at(0) * h;
      this.rule(x0, y, x0 + w, y, this.theme.gridStrong, this.css.axisWidth);
    }
    this.drawYLabels(x0, y0, h, scale.hi, scale.steps, "", suffix, scale.lo);
    this.openWipe({ x: x0, w });
  }

  /** Clip what follows to the part of the plot that has entered. `null` ends it. Axes stay whole. */
  protected openWipe(area: { x: number; w: number } | null): void {
    const { ctx } = this;
    if (this._wipe) ctx.restore();
    this._wipe = null;
    if (!area || !ctx || this.entrance !== "wipe" || this._enter === 1) return;
    this._wipe = area;
    ctx.save();
    clipRect(ctx, 0, 0, area.x + (area.w + 8) * this._enter, this.h);
  }

  /** Draw axis text outside the clip of a wipe. */
  private whole(work: () => void): void {
    const area = this._wipe;
    this.openWipe(null);
    work();
    this.openWipe(area);
  }

  /** Vertical grid lines for a numeric x scale. The one at zero is stronger. */
  protected drawXGrid(x0: number, y0: number, w: number, h: number, scale: Scale): void {
    for (let i = 0; i <= scale.steps; i++) {
      const x = x0 + (i / scale.steps) * w;
      this.rule(x, y0, x, y0 + h, this.theme.grid, this.gridWidth, this.css.gridDash);
    }
    if (scale.lo > 0 || scale.hi < 0) return;
    const zero = x0 + scale.at(0) * w;
    this.rule(zero, y0, zero, y0 + h, this.theme.gridStrong, this.css.axisWidth);
  }

  /** Row names, right-aligned beside a horizontal chart. */
  protected drawRowNames(x: number, y0: number, h: number, labels: readonly string[]): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const step = this.labelStep(h / Math.max(1, labels.length));
    labels.forEach((text, i) => {
      if (i % step !== 0) return;
      ctx.fillText(this.cut(text, x - 14), x - 10, y0 + ((i + 0.5) / labels.length) * h + 0.5);
    });
    ctx.restore();
  }

  /** Tick labels for a numeric x scale. */
  protected drawXAxis(x0: number, y: number, w: number, scale: Scale): void {
    const step = (scale.hi - scale.lo) / scale.steps;
    const labels = Array.from({ length: scale.steps + 1 }, (_, i) =>
      this.tickText(scale.lo + i * step, step),
    );
    this.drawXLabels(x0, y, w, labels, "point");
  }

  /** Round numbers between `lo` and `hi`, for an axis whose ends are not round themselves. */
  protected roundTicks(lo: number, hi: number, target: number): { value: number; step: number }[] {
    const step = niceStep((hi - lo) / target);
    const out: { value: number; step: number }[] = [];
    if (!(hi > lo)) return out;
    for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9; i++)
      out.push({ value: i * step, step });
    return out;
  }

  /** Tick labels at round numbers along x, each at its true place. */
  protected drawRoundX(x0: number, y: number, w: number, lo: number, hi: number, target = 6): void {
    this.whole(() => this.drawRoundXNow(x0, y, w, lo, hi, target));
  }

  private drawRoundXNow(x0: number, y: number, w: number, lo: number, hi: number, target = 6): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    let free = -Infinity;
    for (const { value, step } of this.roundTicks(lo, hi, target)) {
      const x = x0 + ((value - lo) / (hi - lo)) * w;
      const text = this.tickText(value, step);
      const half = measureText(ctx, this.font, text) / 2;
      if (x - half < free || x + half > this.w) continue;
      ctx.fillText(text, x, y + 8);
      free = x + half + 8;
    }
    ctx.restore();
  }

  /** Grid lines and labels at round numbers along y, each at its true place. */
  protected drawRoundY(
    x0: number,
    y0: number,
    w: number,
    h: number,
    lo: number,
    hi: number,
    grid = true,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.font;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const { value, step } of this.roundTicks(lo, hi, 5)) {
      const y = y0 + ((hi - value) / (hi - lo)) * h;
      if (grid) this.rule(x0, y, x0 + w, y, this.theme.grid, this.gridWidth, this.css.gridDash);
      const text = this.tickText(value, step);
      this._axisWidth = Math.max(this._axisWidth, measureText(ctx, this.font, text));
      ctx.fillText(text, x0 - 8, y);
    }
    ctx.restore();
  }

  /** `drawXAxis`, with dates instead of numbers when the rows hold dates. */
  protected drawTimeAxis(x0: number, y: number, w: number, scale: Scale, dates: boolean): void {
    if (!dates) return this.drawXAxis(x0, y, w, scale);
    const labels = Array.from({ length: 6 }, (_, i) => dateLabel(scale.lo + (i / 5) * (scale.hi - scale.lo)));
    this.drawXLabels(x0, y, w, labels, "point");
  }

  /** Axis text with enough decimals to tell neighboring ticks apart. */
  protected tickText(value: number, step: number): string {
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

  /** Legend entries that do not depend on the data, such as up and down. */
  protected fixLegend(items: readonly LegendItem[]): void {
    this._fixedLegend = items;
  }

  protected pickNames(): string[] {
    if (this.picks === "none") return [];
    if (this.picks === "rows") return this.rows().map((row) => String(row.label));
    return this._fixedLegend?.map((item) => item.label) ?? this.legendNames();
  }

  protected syncLegend(): void {
    const lost = this.picks !== "none" && this._selection.follow(this.pickNames());
    const items =
      this._fixedLegend ??
      this.legendNames().map((label, i): LegendItem => {
        const own = this.legendFromRows ? colorOf(this.rows()[i]?.color) : null;
        const color = own ?? seriesToken(this._slots?.[i] ?? i);
        return { label, color };
      });
    const live = this.picks !== "none" && this._selection.enabled && items.length > 1;
    const sig = `${live}${JSON.stringify(items)}`;
    if (sig !== this._legendSig) {
      this._legendSig = sig;
      if (live) this.fillLegend(items);
      else this.setLegend(items);
    }
    this.markEntries();
    if (lost) this.options.onSelect?.(null);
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
    return this.rowCount;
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
    this.streamable = false;
    const before = data === this.data ? null : this.beginChange();
    // `appendData` pushes into the array, which a frozen one would refuse.
    this.data = (opts?.copy || Object.isFrozen(data) ? data.slice() : data) as T[];
    this.sampleNames = [];
    this._pending = [];
    this.dropHover();
    this.dataGen++;
    this.refitZoom(this.extent() === this._extent);
    this.startChange(before);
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
    this._change = null;
    const before = this.data.length;
    retainRows(this.data, batch, this.appendMode, cap);
    this.dataGen++;
    this.refitZoom(true, before + batch.length - this.data.length);
    this.dropHover();
    this.syncLegend();
    this.updateStats();
    this.update();
    return batch.length;
  }

  /** Take over rows that did not come through `data`. */
  protected rowsReplaced(): void {
    this.dropHover();
    this.dataGen++;
    this.refitZoom(false);
    this.syncLegend();
    this.updateStats();
    this.update();
  }

  /** Invalidate LOD caches after an in-place edit such as `addData`. */
  bumpData(): void {
    this.dataGen++;
    if (this._extent !== this.extent()) this.refitZoom(true);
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
    this._origin = { x: this.canvas.offsetLeft, y: this.canvas.offsetTop };
    const ctx = this.ctx ?? this.canvas.getContext("2d");
    if (!ctx) return;
    this.ctx = ctx;
    if (this.canvas.width !== bw || this.canvas.height !== bh || this._sizeKey !== key) {
      this.canvas.width = bw;
      this.canvas.height = bh;
      this._sizeKey = key;
    }
    // One scale for both axes. The canvas is a whole number of device pixels, so its size in
    // CSS pixels can differ from the element by a fraction. Scaling each axis to fit would
    // pull lines off the pixel grid.
    this.w = bw / dpr;
    this.h = bh / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.resizeStrip();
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
    return this.rowLabel(item as Shaped, this.hoverIdx + this._offset);
  }

  tooltipRows(item: T): TooltipRow[] {
    const row = item as Shaped;
    return [{ label: this.fmt(row.value ?? row.y) }];
  }

  protected valueRows(
    values: readonly unknown[] | undefined,
    text: (value: any, s: number) => string = (value) => this.fmt(value),
  ): TooltipRow[] {
    return this.unhidden(
      this.series.map((name, s) => ({
        label: `${name}: ${text(values?.[s], s)}`,
        color: PALETTE[s % PALETTE.length].a,
      })),
    );
  }

  protected unhidden<I>(items: readonly I[]): I[] {
    return items.filter((_, s) => !this.hides(s));
  }

  clear(): void {
    if (!this.alive) return;
    this.data = [];
    this._pending = [];
    this.dropHover();
    this.dataGen++;
    this.refitZoom(false);
    this.syncLegend();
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

  /** The selected legend entry, or null while all series are shown. */
  get selected(): SeriesSelection | null {
    return this._selection.current;
  }

  /**
   * Select a series, a row, or a group by the name or the place of its legend entry. `null`
   * shows all of them again. The selection stays through new data, themes, and sizes until it
   * is changed or its entry is gone.
   */
  select(entry: string | number | null): void {
    if (!this.alive || this.picks === "none") return;
    const names = this.pickNames();
    this._selection.follow(names);
    this.choose(typeof entry === "string" ? names.indexOf(entry) : (entry ?? -1));
  }

  /** Change how the legend reacts. The same values as `options.seriesInteraction`. */
  setSeriesInteraction(options: ChartOptions["seriesInteraction"]): void {
    if (!this.alive) return;
    this.options.seriesInteraction = options;
    const { mode } = this._selection;
    const before = this.refits && this._selection.index >= 0 ? this.beginChange() : null;
    this._selection.change(() => {
      this._selection.configure(options);
      this.setDim();
    });
    if (before && this._selection.mode !== mode) this.startChange(before);
    if (!this._selection.enabled) {
      this.choose(-1);
      this.dropKeys();
    }
    this.syncLegend();
    this.redrawStrip();
    this.update();
  }

  private setDim(): void {
    const { seriesInteraction: given } = this.options;
    const own = typeof given === "object" ? given.dimOpacity : undefined;
    this._selection.dim = typeof own === "number" && own >= 0 ? Math.min(1, own) : this.css.dimOpacity;
  }

  private choose(index: number): void {
    if (index === this._selection.index) return;
    const before = this.refits && this._selection.mode === "isolate" ? this.beginChange() : null;
    this._selection.choose(index);
    if (before) this.startChange(before);
    if (this.hoverIdx >= 0) this.leave();
    this.markEntries();
    this.redrawStrip();
    this.update();
  }

  private press(index: number): void {
    const { index: now, toggleOff, mode } = this._selection;
    if (index < 0 || (index === now && !toggleOff)) return;
    this.choose(index === now ? -1 : index);
    const { current } = this._selection;
    if (this._live) {
      this._live.textContent = current
        ? `${current.label} selected, others ${mode === "isolate" ? "hidden" : "faded"}`
        : "All shown";
    }
    this.options.onSelect?.(current);
  }

  private markEntries(): void {
    const { index, mode } = this._selection;
    const mark = (entry: HTMLElement, i: number) => {
      const other = mode === "isolate" ? "hidden" : "faded";
      const state = index < 0 ? "" : i === index ? "selected" : other;
      if (entry.dataset.state === state) return;
      entry.dataset.state = state;
      entry.setAttribute("aria-pressed", String(state === "selected"));
      const note = entry.children[entry.children.length - 1];
      note.textContent = state === other ? `, ${other}` : "";
    };
    this._entries.forEach(mark);
    this._keys?.list.forEach(mark);
  }

  private fillLegend(items: readonly LegendItem[]): void {
    const { legend } = this;
    if (!legend) return;
    if (this._entries.length === 0) legend.replaceChildren();
    legend.setAttribute("role", "group");
    legend.setAttribute("aria-label", `Legend of ${this.title}`);
    while (this._entries.length > items.length) this._entries.pop()?.remove();
    items.forEach(({ label, color }, i) => {
      let entry = this._entries[i];
      if (!entry) {
        entry = this.entryNode("cc-legend-item");
        this._entries.push(entry);
        legend.appendChild(entry);
      }
      paintEntry(entry, label, color);
    });
  }

  private entryNode(name: string): HTMLElement {
    const entry = document.createElement("button");
    entry.className = name;
    entry.setAttribute("type", "button");
    const dot = document.createElement("span");
    dot.className = "cc-legend-dot";
    const note = document.createElement("span");
    note.className = "cc-sr";
    entry.append(dot, document.createElement("span"), note);
    return entry;
  }

  private placeKeys(
    rows: readonly { name: string; value: string }[],
    count: number,
    x: number,
    right: number,
    line: number,
    first: number,
  ): void {
    if (this.picks === "none" || !this._selection.enabled || count < 2) return;
    if (!this._keys) {
      const box = document.createElement("div");
      box.className = "cc-keys";
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", `Legend of ${this.title}`);
      this.wrap.appendChild(box);
      this._keys = { box, list: [], sig: "", used: true };
    }
    const keys = this._keys;
    keys.used = true;
    const { x: left, y: top } = this._origin;
    const sig = `${left}:${top}:${x}:${right}:${line}:${first}:${rows.map((row) => `${row.name}\t${row.value}`).join("\n")}`;
    if (sig === keys.sig) return;
    keys.sig = sig;
    while (keys.list.length > rows.length) keys.list.pop()?.remove();
    rows.forEach(({ name, value }, i) => {
      let entry = keys.list[i];
      if (!entry) {
        entry = this.entryNode("cc-key");
        keys.list.push(entry);
        keys.box.appendChild(entry);
      }
      entry.children[1].textContent = `${name} ${value}`;
      entry.style.left = `${left + x - 7}px`;
      entry.style.top = `${top + first + (i - 0.5) * line}px`;
      entry.style.width = `${right - x + 14}px`;
      entry.style.height = `${line}px`;
    });
    this.markEntries();
  }

  private dropKeys(): void {
    this._keys?.box.remove();
    this._keys = null;
  }

  setLegend(items: readonly LegendItem[]): void {
    if (!this.legend) return;
    this._entries = [];
    this.legend.replaceChildren();
    for (let i = 0; i < items.length; i++) {
      this.legend.appendChild(this.legendNode(items[i].label, items[i].color));
    }
  }

  clearLegend(): void {
    this._entries = [];
    this.legend?.replaceChildren();
  }

  drawGrid(x0: number, y0: number, w: number, h: number, rows = 5): void {
    const ctx = this.ctx;
    if (!ctx || !(w > 0) || !(h > 0) || rows <= 0 || !(this.gridWidth > 0)) return;
    ctx.save();
    if (this.css.gridDash.length > 0) ctx.setLineDash(this.css.gridDash);
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = hair(this.gridWidth);
    ctx.beginPath();
    for (let i = 0; i <= rows; i++) {
      const y = crisp(y0 + (i / rows) * h, this.gridWidth);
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
    // On a short card every second label stays, counted from the bottom.
    const every = Math.max(1, Math.ceil((this.theme.fontSize + 4) / (h / rows)));
    for (let i = 0; i <= rows; i++) {
      if ((rows - i) % every !== 0) continue;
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
    this.whole(() => this.drawXLabelsNow(x0, y, w, labels, mode));
  }

  private drawXLabelsNow(
    x0: number,
    y: number,
    w: number,
    labels: readonly string[],
    mode?: "point" | "slot",
  ): void {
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
    // Categories must not go missing. Names that are too long for their slot wrap or are cut.
    const slot = w / n - 6;
    if (resolved === "slot" && slot >= 34 && labels.some((text) => measureText(ctx, font, text) > slot)) {
      const roomy = this.h - y >= 30;
      ctx.textAlign = "center";
      labels.forEach((text, i) => {
        const [first, second] = roomy ? this.wrapText(text, slot) : [this.cut(text, slot)];
        ctx.fillText(first, xs[i], y + 8);
        if (second) ctx.fillText(second, xs[i], y + 19.5);
      });
      ctx.restore();
      return;
    }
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
    this._statCount.textContent = String(this.rowCount);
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
    this.lineWidth = resolved.lineWidth || NONE;
    this.pointRadius = resolved.pointRadius;
    this.barRadius = resolved.barRadius;
    this.gridWidth = resolved.gridWidth;
    this.css = resolved.metrics;
    this._cssMotion = resolved.motion;
    this.setDim();
    this.card.toggleAttribute("data-still", this.timing === NO_MOTION);
    this._stripKey = "";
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
      this.card.style.setProperty(`--cc-series-${i + 1}`, this.seriesAt(i)?.a ?? PALETTE_RAW[i].a);
    }
  }

  private bindEvents(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const point = (ev: Event) => {
      if (!this.alive || this._gesture) return;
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
    this.listen(this.card, "click", (ev) => {
      const target = ev.target as Node;
      const own = (entry: HTMLElement) => entry.contains(target);
      const at = this._entries.findIndex(own);
      this.press(at >= 0 ? at : (this._keys?.list.findIndex(own) ?? -1));
    });
  }

  private onKey(e: KeyboardEvent): void {
    if (this.alive && this.zoom?.key(e)) return;
    // Alt+Left is the browser's Back, and Ctrl and Meta have shortcuts of their own.
    if (!this.alive || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape") {
      // Without an open tooltip, Escape belongs to the page, such as a dialog around the chart.
      if (this.hoverIdx < 0) return;
      e.preventDefault();
      this.leave();
      return;
    }
    const [first, last] = this.hoverRange();
    const now = this.hoverIdx < first || this.hoverIdx > last ? -1 : this.hoverIdx;
    const step = this.hoverStep();
    let next: number;
    if (e.key === "ArrowRight") next = now < 0 ? first : now + step;
    else if (e.key === "ArrowLeft") next = now < 0 ? last : now - step;
    else if (e.key === "Home") next = first;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    if (last < first) return;
    // At the edge of the view the next row comes in.
    if (next > last && last < this.rowCount - 1) this.zoom?.pan(Math.max(step / (last - first + 1), 0.1));
    if (next < first && first > 0) this.zoom?.pan(-Math.max(step / (last - first + 1), 0.1));
    this._at = null;
    this.hit = null;
    const [low, high] = this.hoverRange();
    this.hoverIdx = this.nextShown(Math.max(low, Math.min(high, next)), next < now ? -step : step, low, high);
    if (this.hoverIdx < 0) return this.leave();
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

  /** First and last mark that the arrow keys reach. */
  private hoverRange(): [number, number] {
    if (this.rowCount === 0) return [0, -1];
    if (!this.zoom?.active) return [0, this.hoverCount() - 1];
    const { from, to } = this.view;
    return [from, to];
  }

  private nextShown(at: number, step: number, low: number, high: number): number {
    if (this._selection.solo < 0) return at;
    return this.inView(() => {
      for (const way of [step, -step])
        for (let i = at; i >= low && i <= high; i += way)
          if (!this.hides(this.seriesOf(i - this._offset))) return i;
      return -1;
    });
  }

  /** Rows from one hoverable mark to the next. */
  protected hoverStep(): number {
    return 1;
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

  /** Remove the hover mark and its tooltip, as when the pointer leaves the chart. */
  clearHover(): void {
    this.leave();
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
    if (this._at && this.rowCount > 0) this._rehover = true;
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
    this.useSizes();
    try {
      let found = -1;
      if (this.rowCount > 0 && this.w >= 2 && this.h >= 2) {
        found = this.inView(() => {
          this.updateHover();
          const at = this.hoverIdx;
          const hit = this.hit as HitResult<T> | null;
          if (hit) hit.sourceIndex = (hit.sourceIndex ?? at) + this._offset;
          if (!(at >= 0 && at < this.hoverCount()) || this.hides(this.seriesOf(at))) return -1;
          return at + this._offset;
        });
      }
      this.hoverIdx = found;
      if (found < 0) this.hit = null;
      this.update();
      this.showHoverTooltip(cx, cy);
    } catch (error) {
      this.hideTip();
      Engine.report(error, this, "interaction");
    }
  }

  /** Returns the text it shows, or an empty string. */
  private showHoverTooltip(cx: number, cy: number): string {
    return this.inView(() => this.showTip(cx, cy));
  }

  private showTip(cx: number, cy: number): string {
    // The pointer can be faster than the first draw after a change of style.
    this.applyStyles();
    // The tooltip stays for the moment the mark stays lit. `animate` closes it.
    if (this.hoverIdx < 0 || this.hoverIdx >= this.hoverCount()) return "";
    const at = Math.min(this.hoverIdx, this.rowCount - 1);
    const raw = this.rowAt(at);
    const shaped = this.data.length > 0 && this.data.length <= REREAD ? this.rows()[at] : null;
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
      const own = this.options.tooltip?.((shaped?._raw ?? raw) as ChartDatum, this.hoverIdx + this._offset);
      title = own?.title ?? this.tooltipTitle(item);
      rows = (own?.rows ?? this.tooltipRows(item)).map((row) => ({
        label: String(row.label ?? ""),
        color: row.color,
      }));
    } finally {
      popStyleHost(depth);
    }
    const hit = this.hit;
    if (hit?.aggregated && !hit.sourceRange && (hit.aggregateCount ?? 0) > 1)
      rows.push({ label: `${hit.aggregateCount} points share this cell`, color: undefined });
    if (!title && rows.length === 0) {
      this.hideTip();
      return "";
    }
    Tooltip.show(cx, cy, title, rows, this.theme.name, { ...this._tooltip, still: !(this.timing.hover > 0) });
    this._tipOpen = true;
    return [title, ...rows.map((row) => row.label)].filter(Boolean).join(", ");
  }

  private legendNode(label: string, color?: string): HTMLElement {
    const row = document.createElement("div");
    row.className = "cc-legend-item";
    const dot = document.createElement("span");
    dot.className = "cc-legend-dot";
    row.append(dot, document.createElement("span"));
    paintEntry(row, label, color);
    return row;
  }
}

function paintEntry(entry: HTMLElement, label: string, color?: string): void {
  const [dot, text] = entry.children as unknown as HTMLElement[];
  const fill = color && (isCardToken(color) ? color : colorOf(color));
  if (fill) dot.style.setProperty("--cc-dot", fill);
  else dot.style.removeProperty("--cc-dot");
  text.textContent = label.trim();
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

/** The next of 1, 2, 5, 10, 20, 50 and so on that is not below `value`. */
function roundUp(value: number): number {
  if (!(value > 1)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return power * ([1, 2, 5].find((n) => n * power >= value) ?? 10);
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
  // A negative slot is a neutral gray, for a middle answer.
  return index < 0 ? "var(--cc-faint)" : `var(--cc-series-${(index % PALETTE_RAW.length) + 1})`;
}
