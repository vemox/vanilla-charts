/**
 * CSS custom properties that drive canvas rendering.
 * Unset variables leave the active light/dark theme in place.
 * Values are read from the chart card so a container rule inherits in,
 * and so two charts on one page can carry different overrides.
 */
import { isSafeColor, rgba } from "./math.ts";
import { DEFAULT_TIMING, type Easing, type MotionTiming, NO_MOTION } from "./motion.ts";
import { cardColor, resolveTheme } from "./theme.ts";
import type { Theme } from "./types.ts";

export interface SeriesStop {
  a: string;
  b: string;
}

export interface TooltipTokens {
  background: string;
  color: string;
  border: string;
  radius: string;
  title: string;
  /** Variables that the tooltip's own CSS reads. It is a child of `body` and does not inherit them. */
  vars: Record<string, string>;
}

/** Heatmap stops on a light card: more is darker. */
export const LIGHT_HEAT: readonly [string, string, string] = ["#dcefe9", "#2aa79b", "#0c4a5b"];

/** Heatmap stops when neither the theme nor `--charts-heat-*` sets them. */
export const DEFAULT_HEAT: readonly [string, string, string] = ["#22548c", "#22c5b4", "#fbbf24"];

/** Sizes, opacities, and dash patterns that the canvas uses. One field per variable in `NUMBERS`. */
export interface ChartMetrics {
  /** Wicks, whiskers, stems, connectors, and other lines that are not a series. */
  ruleWidth: number;
  /** Zero lines and frames. */
  axisWidth: number;
  /** Outlines of bubbles, sets, and hovered cells. */
  outlineWidth: number;
  /** Space between cells and between ring segments. Stacked segments use half of it. */
  gap: number;
  /** Rim in the card color around a dot. */
  ringWidth: number;
  cursorWidth: number;
  /** Target marks of bullet charts. */
  targetWidth: number;
  /** Dots under the pointer. */
  hoverRadius: number;
  /** Opacity of the other marks while one is hovered. */
  hoverOpacity: number;
  /** Strength of translucent fills. 1 is the design, 0 leaves only the lines. */
  fillOpacity: number;
  barMaxWidth: number;
  /** Share of its slot that a bar fills. 0 keeps the one of the chart. */
  barRatio: number;
  candleMaxWidth: number;
  /** Corners of cells and tiles. Below 0 the size decides. */
  cellRadius: number;
  /** Outline in the card color around text that stands on marks. */
  haloWidth: number;
  /** Ring width of a donut as a share of its radius. 0 keeps the one of the chart. */
  donutThickness: number;
  gridDash: number[];
  cursorDash: number[];
  /** Target, limit, and share lines. */
  referenceDash: number[];
  /** Empty: the axis color. */
  cursorColor: string;
  /** Range between the lowest and highest row of a pixel, on very long series. */
  bandOpacity: number;
  /** Empty: the series color. */
  zoomLineColor: string;
}

/** Variable, default, least, most. */
const NUMBERS = {
  ruleWidth: ["--charts-rule-width", 1, 0, 8],
  axisWidth: ["--charts-axis-width", 1, 0, 8],
  outlineWidth: ["--charts-outline-width", 1, 0, 8],
  gap: ["--charts-gap", 2, 0, 16],
  ringWidth: ["--charts-ring-width", 1.5, 0, 8],
  cursorWidth: ["--charts-cursor-width", 1, 0, 8],
  targetWidth: ["--charts-target-width", 2, 0, 12],
  hoverRadius: ["--charts-hover-radius", 4.5, 0, 24],
  hoverOpacity: ["--charts-hover-opacity", 0.4, 0, 1],
  fillOpacity: ["--charts-fill-opacity", 1, 0, 4],
  barMaxWidth: ["--charts-bar-max-width", 56, 1, 2000],
  barRatio: ["--charts-bar-ratio", 0, 0, 1],
  candleMaxWidth: ["--charts-candle-max-width", 24, 1, 400],
  cellRadius: ["--charts-cell-radius", -1, 0, 48],
  bandOpacity: ["--charts-band-opacity", 0.35, 0, 1],
  haloWidth: ["--charts-halo-width", 4, 0, 12],
  donutThickness: ["--charts-donut-thickness", 0, 0, 1],
} as const satisfies Partial<Record<keyof ChartMetrics, readonly [string, number, number, number]>>;

const DASHES = {
  gridDash: ["--charts-grid-dash", []],
  cursorDash: ["--charts-cursor-dash", []],
  referenceDash: ["--charts-reference-dash", [4, 3]],
} as const satisfies Partial<Record<keyof ChartMetrics, readonly [string, readonly number[]]>>;

const MOTION_VARS = [
  "--charts-animation",
  "--charts-enter-duration",
  "--charts-update-duration",
  "--charts-hover-duration",
  "--charts-easing",
] as const;

/** `4 3`, `4px 3px`, or `none`. */
function dashOf(value: string | undefined, usual: readonly number[]): number[] {
  if (!value) return [...usual];
  if (value === "none" || value === "0") return [];
  const parts = value.split(/[\s,]+/).map(Number.parseFloat);
  return parts.length > 0 && parts.length <= 8 && parts.every((v) => v >= 0) && parts.some((v) => v > 0)
    ? parts
    : [...usual];
}

export function metricsOf(raw: Record<string, string>): ChartMetrics {
  const out: Record<string, unknown> = {
    cursorColor: raw["--charts-cursor-color"] ?? "",
    zoomLineColor: raw["--charts-zoom-line-color"] ?? "",
  };
  for (const [key, [name, usual, min, max]] of Object.entries(NUMBERS))
    out[key] = px(raw[name] ?? "", usual, min, max);
  for (const [key, [name, usual]] of Object.entries(DASHES)) out[key] = dashOf(raw[name], usual);
  return out as unknown as ChartMetrics;
}

/** `600ms`, `0.6s`, or a bare number of milliseconds. */
function millis(value: string | undefined, usual: number): number {
  const parts = /^(\d*\.?\d+)(ms|s)?$/.exec(value ?? "");
  return parts ? Math.min(10_000, Number(parts[1]) * (parts[2] === "s" ? 1000 : 1)) : usual;
}

/** Timing from `--charts-animation`, `--charts-*-duration`, and `--charts-easing`. */
export function motionOf(raw: Record<string, string>): Readonly<MotionTiming> {
  if (/^(none|off|0|false)$/.test(raw["--charts-animation"] ?? "")) return NO_MOTION;
  const easing = raw["--charts-easing"] as Easing;
  return {
    enter: millis(raw["--charts-enter-duration"], DEFAULT_TIMING.enter),
    update: millis(raw["--charts-update-duration"], DEFAULT_TIMING.update),
    hover: millis(raw["--charts-hover-duration"], DEFAULT_TIMING.hover),
    easing: ["linear", "ease-out", "ease-in-out"].includes(easing) ? easing : DEFAULT_TIMING.easing,
  };
}

export interface ResolvedStyle {
  theme: Theme;
  series: Array<SeriesStop | undefined>;
  lineWidth: number;
  pointRadius: number;
  barRadius: number;
  gridWidth: number;
  metrics: ChartMetrics;
  motion: Readonly<MotionTiming>;
  tooltip: TooltipTokens;
}

const COLOR_VARS = [
  "--charts-background",
  "--charts-foreground",
  "--charts-muted-color",
  "--charts-faint-color",
  "--charts-primary",
  "--charts-secondary",
  "--charts-text-color",
  "--charts-grid-color",
  "--charts-grid-strong",
  "--charts-axis-color",
  "--charts-good",
  "--charts-bad",
  "--charts-marker",
  "--charts-track-color",
  "--charts-highlight-color",
  "--charts-heat-low",
  "--charts-heat-mid",
  "--charts-heat-high",
  "--charts-tooltip-background",
  "--charts-tooltip-title-color",
  "--charts-tooltip-color",
  "--charts-tooltip-border-color",
  "--charts-cursor-color",
  "--charts-zoom-line-color",
] as const;

const TEXT_VARS = [
  "--charts-font-family",
  "--charts-font-size",
  "--charts-font-weight",
  "--charts-line-width",
  "--charts-point-radius",
  "--charts-bar-radius",
  "--charts-grid-width",
  "--charts-tooltip-radius",
] as const;

/** Used by the stylesheet, not by the canvas. The rest of those need no copy. */
const TOOLTIP_VARS = [
  "--charts-tooltip-layer",
  "--charts-tooltip-min-width",
  "--charts-tooltip-max-width",
  "--charts-tooltip-padding",
  "--charts-tooltip-border-width",
  "--charts-tooltip-shadow",
  "--charts-tooltip-font-family",
  "--charts-tooltip-size",
  "--charts-tooltip-title-weight",
  "--charts-tooltip-dot-size",
  "--charts-tooltip-dot-radius",
  "--charts-hover-duration",
] as const;

const PLAIN_VARS: readonly string[] = [
  ...TEXT_VARS,
  ...TOOLTIP_VARS.filter((name) => name !== "--charts-hover-duration"),
  ...Object.values(NUMBERS).map(([name]) => name),
  ...Object.values(DASHES).map(([name]) => name),
  ...MOTION_VARS,
];

export const CHART_STYLE_VARS: readonly string[] = [
  ...COLOR_VARS,
  ...PLAIN_VARS,
  ...Array.from({ length: 8 }, (_, i) => [`--charts-series-${i + 1}`, `--charts-series-${i + 1}-end`]).flat(),
];

export interface StyleHost {
  seriesAt(index: number): SeriesStop | null;
}

const hosts: StyleHost[] = [];

export function pushStyleHost(host: StyleHost): number {
  hosts.push(host);
  return hosts.length;
}

export function popStyleHost(depth: number): void {
  hosts.length = Math.max(0, depth - 1);
}

export function activeSeries(index: number): SeriesStop | null {
  const host = hosts[hosts.length - 1];
  return host ? host.seriesAt(index) : null;
}

function safeColor(value: string): string | null {
  const v = value.trim();
  if (!v || v.length > 80) return null;
  if (isSafeColor(v)) return v;
  return null;
}

function safeFamily(value: string): string | null {
  const v = value.trim();
  if (!v || v.length > 160) return null;
  if (/[;{}<>]/.test(v)) return null;
  return v;
}

function px(value: string, fallback: number, min: number, max: number): number {
  if (!value) return fallback;
  const n = Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Apply a map of custom properties onto a theme.
 * Empty or rejected values do not override the theme.
 */
export function overlayTheme(base: Theme, raw: Record<string, string>): ResolvedStyle {
  const theme: Theme = { ...base };
  const color = (key: string) => safeColor(raw[key] ?? "");
  const bg = color("--charts-background");
  const fg = color("--charts-foreground");
  const muted = color("--charts-muted-color");
  const faint = color("--charts-faint-color");
  const primary = color("--charts-primary");
  const grid = color("--charts-grid-color");
  const gridStrong = color("--charts-grid-strong");
  const axis = color("--charts-axis-color");
  const good = color("--charts-good");
  const bad = color("--charts-bad");
  const marker = color("--charts-marker");
  const text = color("--charts-text-color");
  const secondary = color("--charts-secondary");
  if (bg) theme.bg = bg;
  if (fg) theme.fg = fg;
  else if (text) theme.fg = text;
  if (muted) theme.muted = muted;
  if (faint) theme.faint = faint;
  if (primary) theme.accent = primary;
  // Lines follow a custom foreground. The stock ones are white or near-black and
  // would vanish on a light plate inside a dark page.
  if (fg || text) {
    theme.grid = rgba(theme.fg, 0.09);
    theme.gridStrong = rgba(theme.fg, 0.16);
    theme.hairline = rgba(theme.fg, 0.26);
  }
  if (grid) theme.grid = grid;
  if (gridStrong) theme.gridStrong = gridStrong;
  if (axis) theme.hairline = axis;
  if (good) theme.good = good;
  if (bad) theme.bad = bad;
  if (marker) theme.marker = marker;
  else if (bg) theme.marker = cardColor(bg, resolveTheme(theme.name).marker);
  const track = color("--charts-track-color");
  const highlight = color("--charts-highlight-color");
  if (track) theme.track = track;
  if (highlight) theme.highlight = highlight;
  const heat = [color("--charts-heat-low"), color("--charts-heat-mid"), color("--charts-heat-high")];
  if (heat.some(Boolean)) {
    const base = theme.heat ?? (theme.name === "light" ? LIGHT_HEAT : DEFAULT_HEAT);
    theme.heat = [heat[0] ?? base[0], heat[1] ?? base[1], heat[2] ?? base[2]];
  }
  const family = safeFamily(raw["--charts-font-family"] ?? "");
  if (family) theme.fontFamily = family;
  theme.fontSize = px(raw["--charts-font-size"] ?? "", theme.fontSize, 8, 28);
  theme.fontWeight = px(raw["--charts-font-weight"] ?? "", theme.fontWeight ?? 400, 100, 900);
  const series: Array<SeriesStop | undefined> = [];
  for (let i = 1; i <= 8; i++) {
    const a = color(`--charts-series-${i}`);
    const b = color(`--charts-series-${i}-end`);
    if (a) series[i - 1] = { a, b: b || a };
  }
  if (secondary && !series[1]) series[1] = { a: secondary, b: secondary };
  return {
    theme,
    series,
    lineWidth: px(raw["--charts-line-width"] ?? "", 1, 0, 16),
    pointRadius: px(raw["--charts-point-radius"] ?? "", 3, 0, 24),
    barRadius: px(raw["--charts-bar-radius"] ?? "", 4, 0, 24),
    gridWidth: px(raw["--charts-grid-width"] ?? "", 1, 0, 8),
    metrics: metricsOf(raw),
    motion: motionOf(raw),
    tooltip: {
      background: color("--charts-tooltip-background") ?? "",
      color: color("--charts-tooltip-color") ?? "",
      border: color("--charts-tooltip-border-color") ?? (primary ? rgba(primary, 0.35) : ""),
      radius: px(raw["--charts-tooltip-radius"] ?? "", 10, 0, 28) + "px",
      // On a custom surface the title follows the text there, see `Tooltip.show`.
      title: color("--charts-tooltip-title-color") ?? (color("--charts-tooltip-background") ? "" : (primary ?? "")),
      vars: Object.fromEntries(
        TOOLTIP_VARS.map((name) => [
          name,
          raw[name] ?? (name === "--charts-tooltip-font-family" ? (raw["--charts-font-family"] ?? "") : ""),
        ]),
      ),
    },
  };
}

function probeColor(el: HTMLElement, specified: string): string | null {
  if (typeof document === "undefined") return null;
  // An invalid value would leave the inherited color in place and read as valid.
  if (typeof CSS !== "undefined" && !CSS.supports("color", specified)) return null;
  const probe = document.createElement("span");
  probe.style.color = specified;
  probe.style.position = "absolute";
  probe.style.pointerEvents = "none";
  el.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  return safeColor(computed) ?? rasterColor(computed);
}

let raster: CanvasRenderingContext2D | null = null;

/** `oklch()`, `lab()`, and `color()` have no legacy form. Paint one pixel and read it. */
function rasterColor(computed: string): string | null {
  if (typeof CSS === "undefined" || !CSS.supports("color", computed)) return null;
  if (!raster) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    raster = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!raster) return null;
  raster.clearRect(0, 0, 1, 1);
  raster.fillStyle = computed;
  raster.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = raster.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
}

/** Read `--charts-*` from an element. Inherited values are visible here. */
export function readStyleMap(el: HTMLElement): Record<string, string> {
  const cs = getComputedStyle(el);
  const raw: Record<string, string> = {};
  for (const name of CHART_STYLE_VARS) {
    const specified = cs.getPropertyValue(name).trim();
    if (!specified) continue;
    if (PLAIN_VARS.includes(name)) {
      raw[name] = specified;
      continue;
    }
    const direct = safeColor(specified);
    const resolved = direct ?? probeColor(el, specified);
    if (resolved) raw[name] = resolved;
  }
  return raw;
}
