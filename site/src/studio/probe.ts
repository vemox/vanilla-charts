import { LineChart } from "@vemox/vanilla-charts";
import { h } from "../lib/dom.js";
import { hex, parse } from "./color.js";
import type { Scheme, Vars } from "./state.js";

type Read = (chart: LineChart, card: HTMLElement, tip: HTMLElement) => string;

const css = (selector: string, field: "color" | "backgroundColor" | "borderTopColor"): Read => (_chart, card) => {
  const el = selector ? card.querySelector(selector) : card;
  return el ? getComputedStyle(el)[field] : "";
};
const tip = (selector: string, field: "color" | "backgroundColor" | "borderTopColor"): Read => (_chart, _card, el) =>
  getComputedStyle(selector ? (el.querySelector(selector) ?? el) : el)[field];

/** Where the library ends up when a color is left open. Asked of a real chart, so the studio never guesses. */
const READERS: Record<string, Read> = {
  background: ({ theme }) => theme.bg,
  foreground: ({ theme }) => theme.fg,
  "text-color": ({ theme }) => theme.fg,
  "muted-color": ({ theme }) => theme.muted,
  "faint-color": ({ theme }) => theme.faint,
  primary: ({ theme }) => theme.accent,
  secondary: (chart) => chart.seriesAt(1)?.a ?? "",
  "grid-color": ({ theme }) => theme.grid,
  "grid-strong": ({ theme }) => theme.gridStrong,
  "axis-color": ({ theme }) => theme.hairline,
  "cursor-color": ({ theme }) => theme.hairline,
  good: ({ theme }) => theme.good,
  bad: ({ theme }) => theme.bad,
  marker: ({ theme }) => theme.marker,
  "track-color": (chart) => chart.track,
  "highlight-color": (chart) => chart.highlight,
  "heat-low": (chart) => chart.heatStop(0),
  "heat-mid": (chart) => chart.heatStop(0.5),
  "heat-high": (chart) => chart.heatStop(1),
  "border-color": css("", "borderTopColor"),
  "title-color": css(".cc-head h3", "color"),
  "header-background": css(".cc-head", "backgroundColor"),
  "status-color": css(".cc-status", "color"),
  "status-background": css(".cc-status", "backgroundColor"),
  "plot-background": css(".cc-plot", "backgroundColor"),
  "legend-color": css(".cc-legend-item", "color"),
  "legend-active-color": ({ theme }) => theme.fg,
  "legend-active-border": ({ theme }) => theme.hairline,
  "stats-color": css(".cc-stat-num", "color"),
  "focus-color": ({ theme }) => theme.accent,
  "tooltip-background": tip("", "backgroundColor"),
  "tooltip-color": tip("", "color"),
  "tooltip-title-color": tip(".cc-tt-title", "color"),
  "tooltip-border-color": tip("", "borderTopColor"),
  "zoom-background": css(".cc-zoom-track", "backgroundColor"),
  "zoom-line-color": (chart) => chart.seriesAt(0)?.a ?? "",
  "zoom-border-color": css(".cc-zoom-button", "borderTopColor"),
  "zoom-thumb-color": css(".cc-zoom-thumb", "borderTopColor"),
  "zoom-thumb-background": css(".cc-zoom-thumb", "backgroundColor"),
  "zoom-selection-color": css(".cc-zoom-mark", "borderLeftColor" as "borderTopColor"),
  "zoom-selection-background": css(".cc-zoom-mark", "backgroundColor"),
  "zoom-button-color": css(".cc-zoom-button:nth-child(2)", "color"),
  "zoom-button-background": css(".cc-zoom-button", "backgroundColor"),
};

/** A chart nobody sees, with the style on it. */
export class Probe {
  private host: HTMLElement;
  private chart: LineChart;
  private tip: HTMLElement;
  private set = new Set<string>();
  private kept = new Map<string, string>();

  constructor(scheme: Scheme) {
    this.host = h("div", { class: "probe", "aria-hidden": "true", inert: true });
    document.body.append(this.host);
    this.chart = new LineChart(this.host, {
      theme: scheme,
      showStats: true,
      zoom: true,
      animation: false,
      series: ["A", "B"],
      data: Array.from({ length: 20 }, (_, i) => ({ label: String(i), values: [i, i + 2] })),
    });
    this.chart.setStatus("Live");
    this.chart.zoomTo(4, 12);
    this.tip = h("div", { class: "cc-tooltip", "data-theme": scheme }, h("div", { class: "cc-tt-title" }, "A"));
    this.host.append(this.tip);
  }

  apply(vars: Vars): void {
    for (const name of this.set) if (!(name in vars)) this.host.style.removeProperty(`--charts-${name}`);
    for (const [name, value] of Object.entries(vars)) this.host.style.setProperty(`--charts-${name}`, value);
    this.set = new Set(Object.keys(vars));
    this.kept.clear();
    this.chart.restyle();
    this.chart.render();
    this.tip.style.background = vars["tooltip-background"] ?? "";
    this.tip.style.color = vars["tooltip-color"] ?? "";
    const accent = vars.primary ?? "";
    const title = vars["tooltip-title-color"] ?? (vars["tooltip-background"] ? "inherit" : accent);
    this.tip.style.borderColor = vars["tooltip-border-color"] ?? (accent && `color-mix(in srgb, ${accent} 35%, transparent)`);
    (this.tip.firstElementChild as HTMLElement).style.color = title;
  }

  /** The color in force, as `#rrggbb` or `#rrggbbaa`. */
  color(name: string): string {
    const hit = this.kept.get(name);
    if (hit !== undefined) return hit;
    const series = /^series-(\d)(-end)?$/.exec(name);
    const stop = series ? this.chart.seriesAt(Number(series[1]) - 1) : null;
    const raw = series ? ((series[2] ? stop?.b : stop?.a) ?? "") : (READERS[name]?.(this.chart, this.chart.card, this.tip) ?? "");
    const color = parse(raw);
    const text = color ? hex(color) : "";
    this.kept.set(name, text);
    return text;
  }
}
