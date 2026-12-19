/**
 * CSS custom properties that drive canvas rendering.
 * Unset variables leave the active light/dark theme in place.
 * Values are read from the chart card so a container rule inherits in,
 * and so two charts on one page can carry different overrides.
 */
import { isSafeColor, rgba } from "./math.ts";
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
}

/** Heatmap stops when neither the theme nor `--charts-heat-*` sets them. */
export const DEFAULT_HEAT: readonly [string, string, string] = ["#22548c", "#22c5b4", "#fbbf24"];

export interface ResolvedStyle {
  theme: Theme;
  series: Array<SeriesStop | undefined>;
  lineWidth: number;
  pointRadius: number;
  barRadius: number;
  gridWidth: number;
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

export const CHART_STYLE_VARS: readonly string[] = [
  ...COLOR_VARS,
  ...TEXT_VARS,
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
  const track = color("--charts-track-color");
  const highlight = color("--charts-highlight-color");
  if (track) theme.track = track;
  if (highlight) theme.highlight = highlight;
  const heat = [color("--charts-heat-low"), color("--charts-heat-mid"), color("--charts-heat-high")];
  if (heat.some(Boolean)) {
    const base = theme.heat ?? DEFAULT_HEAT;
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
    lineWidth: px(raw["--charts-line-width"] ?? "", 2, 0.5, 8),
    pointRadius: px(raw["--charts-point-radius"] ?? "", 3.5, 0, 16),
    barRadius: px(raw["--charts-bar-radius"] ?? "", 4, 0, 24),
    gridWidth: px(raw["--charts-grid-width"] ?? "", 1, 0.5, 4),
    tooltip: {
      background: color("--charts-tooltip-background") ?? "",
      color: color("--charts-tooltip-color") ?? "",
      border: color("--charts-tooltip-border-color") ?? "",
      radius: px(raw["--charts-tooltip-radius"] ?? "", 10, 0, 28) + "px",
      title: color("--charts-tooltip-title-color") ?? "",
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
    if (
      name.includes("font") ||
      name.includes("width") ||
      name.includes("radius") ||
      name.endsWith("-size") ||
      name.endsWith("-weight")
    ) {
      raw[name] = specified;
      continue;
    }
    const direct = safeColor(specified);
    const resolved = direct ?? probeColor(el, specified);
    if (resolved) raw[name] = resolved;
  }
  return raw;
}
