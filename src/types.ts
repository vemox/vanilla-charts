import type { AnimationOptions } from "./motion.ts";
import type { SeriesArrays } from "./arrays.ts";
import type { SeriesInteractionOptions, SeriesSelection } from "./selection.ts";
import type { ZoomOptions, ZoomView } from "./zoom.ts";
/** A numeric canvas point in CSS pixels. */
export interface Point {
  x: number;
  y: number;
}

/** Room on each side of a plot, in CSS pixels. */
export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Open row stored by a chart. Charts keep the caller's array (they do not
 * clone it unless `setData(..., { copy: true })` is used) and read the fields
 * their geometry needs. Values are JSON-like so untrusted tooltips can be
 * rendered as text.
 */
export type ChartValue =
  number | string | boolean | null | ChartValue[] | { readonly [key: string]: ChartValue };

/** A row of data. Each chart reads the fields it needs and ignores the others. */
export interface ChartDatum {
  [key: string]: ChartValue | undefined;
}

/** One line of the tooltip, with a color dot when `color` is set. */
export interface TooltipRow {
  /** Rendered as text, never as HTML. */
  label: string | number;
  color?: string;
}

/** One entry of a legend. */
export interface LegendItem {
  label: string;
  /** CSS color. Ignored unless it passes the library color allowlist. */
  color?: string;
}

/** A built-in theme. */
export type ThemeName = "dark" | "light";

/** Colors and font of a chart. Missing values come from the theme that `name` picks. */
export interface Theme {
  name: ThemeName;
  bg: string;
  fg: string;
  muted: string;
  faint: string;
  grid: string;
  gridStrong: string;
  hairline: string;
  good: string;
  bad: string;
  accent: string;
  marker: string;
  fontFamily: string;
  fontSize: number;
  /** Optional. Canvas text uses 400 when omitted. */
  fontWeight?: number;
  /** Unfilled part of a ring, bar, or cell grid. Defaults to 8% of `fg`. */
  track?: string;
  /** Wash painted over a hovered mark or row. Defaults to 14% of `fg`. */
  highlight?: string;
  /** Three stops for multi-hue heatmaps, low to high. */
  heat?: readonly [string, string, string];
}

/** What `options.tooltip` may replace. A field left out keeps the chart's own text. */
export interface TooltipContent {
  title?: string;
  rows?: TooltipRow[];
}

/** What every chart accepts as its second argument. */
export interface ChartOptions {
  /** Rows to draw right away. The same as calling `setData` after construction. */
  data?: readonly object[];
  /**
   * Fill the chart with made-up rows, for a gallery or a demo. `Engine.streaming`
   * adds rows to such a chart. Off by default: a chart without data says so.
   */
  sample?: boolean;
  /** Names for the entries of `values`, or for the two measures of a paired chart. */
  series?: readonly string[];
  /** Order and names of the categories, axes, or periods. Others follow as they appear. */
  categories?: readonly string[];
  /** Order and names of heatmap and matrix columns. */
  columns?: readonly string[];
  /** Fixed ends of a numeric x axis. Read from the rows when omitted. */
  xDomain?: readonly [number, number];
  /** Fixed ends of the value axis. Read from the rows when omitted. */
  yDomain?: readonly [number, number];
  /** Full scale of a gauge, ring, or progress bar. Default 100. */
  max?: number;
  /** Text for values on axes, in labels, and in tooltips. */
  format?: (value: number) => string;
  /** Replace the tooltip title or rows. Gets the row as you passed it. */
  tooltip?: (row: ChartDatum, index: number) => TooltipContent;
  /** Short text inside charts that have room for one, such as a gauge. */
  caption?: string;
  /** Card heading. Defaults to the chart's built-in title. */
  title?: string;
  /** What the chart shows, in a sentence. Read by screen readers after the title. */
  description?: string;
  /** Stable type key (not a DOM id). Multiple instances may share a key. */
  key?: string;
  /** Let `Engine.streaming` add sample rows. Has no effect without `sample`. */
  streamable?: boolean;
  clearable?: boolean;
  /** Title row above the plot. Default true. The title stays the accessible name without it. */
  header?: boolean;
  /** Count, average, and maximum below the plot. Default false. */
  showStats?: boolean;
  /** Rows kept by `appendData` in rolling mode when `maxPoints` is omitted. Default 40. */
  maxPts?: number;
  mini?: boolean;
  theme?: ThemeName | Partial<Theme>;
  padding?: Partial<Padding>;
  /** Caps `devicePixelRatio` when sizing the backing store. Default 3. */
  maxDpr?: number;
  /**
   * Movement: `false` for none, or durations in milliseconds. On by default. CSS can set
   * the same with `--charts-animation` and the `--charts-*-duration` variables. The
   * system setting for reduced motion always wins.
   */
  animation?: boolean | AnimationOptions;
  /**
   * Let people zoom into the rows: drag over a part, Ctrl or ⌘ and the wheel, pinch, or the
   * keys + − 0. Works on line, area, bar, and price charts with an order along x. Off by default.
   */
  zoom?: boolean | ZoomOptions;
  /** Called with the first and last row in view when someone zooms or moves the chart. */
  onZoom?: (view: ZoomView) => void;
  /**
   * Click a legend entry to select its series: `highlight` fades the others, `isolate` hides
   * them. On by default with `highlight`, for every chart whose legend names series, rows, or
   * groups. `false` makes the legend plain text.
   */
  seriesInteraction?: boolean | SeriesInteractionOptions;
  /**
   * Called when someone selects a legend entry, and with null when they show all again or
   * the selected entry is no longer in the data.
   */
  onSelect?: (selection: SeriesSelection | null) => void;
  /** Values of a line or area chart as plain arrays, for a million rows and more. See `setArrays`. */
  arrays?: SeriesArrays;
  fontFamily?: string;
  fontSize?: number;
  /** Called instead of the engine reporter for this instance. */
  onError?: (error: unknown, phase: ChartPhase) => void;
}

/** What a chart was doing when an error came up. */
export type ChartPhase = "render" | "stream" | "tick" | "resize" | "interaction" | "frame";

export type ErrorReporter = (error: unknown, chart: unknown, phase: ChartPhase) => void;

export interface LegendSpec {
  names: readonly string[];
  colorIdx?: readonly number[];
}

/** Open, high, low, and close of one period. */
export interface OhlcBar {
  o: number;
  h: number;
  l: number;
  c: number;
}

/** Place, speed, and size of a node while a network settles. */
export interface GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  group: number;
}

/** A link between two nodes, by their positions in the list. */
export type GraphEdge = [number, number];

/** Structural handle shared by every chart instance. */
export interface ChartHandle {
  destroy(): void;
  resize(): void;
  update(): void;
  clear(): void;
  setTheme(theme: ChartOptions["theme"]): void;
  readonly alive: boolean;
  readonly key: string;
  readonly title: string;
  readonly streamable: boolean;
  readonly clearable: boolean;
}

/** Constructor signature shared by every chart class. */
export interface ChartConstructor {
  new (container: HTMLElement, options?: ChartOptions): ChartHandle;
}

/** A chart in `CHART_REGISTRY`. */
export interface RegistryEntry {
  key: string;
  title: string;
  file: string;
  className: string;
  category: string;
  Ctor: ChartConstructor;
  /** Alternate names. Included in catalogue search. */
  aliases?: readonly string[];
  /** Use-case words. Included in catalogue search. */
  tags?: readonly string[];
  /** One sentence. Included in catalogue search. */
  summary?: string;
}

/** `append` keeps all rows. `rolling` drops the oldest ones. */
export type AppendMode = "append" | "rolling";

/** What happens to new rows while more than `maxPendingPoints` wait to be drawn. */
export type OverflowPolicy = "queue" | "drop-oldest" | "reject";

/**
 * Options for `chart.appendData`. Incoming rows are queued and applied on the
 * next frame (or `flushPending`) so a burst does not render once per point.
 *
 * `mode: "append"` keeps every row unless `maxPoints` is set.
 * `mode: "rolling"` keeps at most `maxPoints` (or the chart's `maxPts` when
 * `maxPoints` is omitted) and evicts the oldest with one splice, not per point.
 * The default `maxPts` demo cap is not applied unless you opt into rolling
 * or pass `maxPoints`.
 *
 * `followLatest` keeps a zoomed chart at the newest row when it already
 * shows it. On by default.
 *
 * `transition.enabled` eases the y-domain on line and area charts within
 * `durationMs`. It does not invent samples. Reduced motion disables it.
 */
export interface AppendOptions {
  mode?: AppendMode;
  followLatest?: boolean;
  maxPoints?: number;
  transition?: {
    enabled?: boolean;
    durationMs?: number;
    easing?: "linear" | "easeOut" | "none";
  };
  maxPendingPoints?: number;
  overflowPolicy?: OverflowPolicy;
}

/** How many rows `appendData` took and how many it dropped. */
export interface AppendResult {
  accepted: number;
  dropped: number;
}

/**
 * Geometric hover result. `sourceIndex` is a raw row in `chart.data`.
 * Decimated or binned marks set `aggregated` and either `sourceRange`
 * (index bucket on a line) or `aggregateCount` (points in a screen cell).
 */
export interface HitResult<TDatum = unknown> {
  datum: TDatum;
  sourceIndex?: number;
  sourceRange?: readonly [number, number];
  seriesIndex?: number;
  markType?: string;
  distancePx: number;
  anchorX: number;
  anchorY: number;
  aggregated?: boolean;
  aggregateCount?: number;
}
