import * as charts from "@vemox/vanilla-charts";
import type { ChartOptions } from "@vemox/vanilla-charts";
import type { Scheme } from "./types.ts";
import { h } from "../../docs-kit/dom.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
const series = (...lists: number[][]) => MONTHS.map((label, i) => ({ label, values: lists.map((list) => list[i]) }));
const byKey = (key: string) => charts.CHART_REGISTRY.find((entry) => entry.key === key);

type ChartClass = new (host: HTMLElement, options: ChartOptions) => unknown;

export const SCENES = [
  ["dashboard", "Dashboard"],
  ["wall", "Chart wall"],
  ["time", "Time series"],
  ["shares", "Parts of a whole"],
  ["spread", "Distribution"],
  ["report", "Report"],
].map(([id, label]) => ({ id, label }));

export function makeScene(id: string, { scheme }: { scheme(): Scheme }): HTMLElement {
  const draw = (Ctor: ChartClass, options: ChartOptions, height = "13rem") => {
    const el = h("div", { class: "sp-chart" });
    el.style.setProperty("--charts-plot-height", height);
    requestAnimationFrame(() => {
      if (el.isConnected) new Ctor(el, { theme: scheme(), ...options });
    });
    return el;
  };
  const sample = (key: string, options: ChartOptions = {}, height?: string) => {
    const entry = byKey(key);
    return entry ? draw(entry.Ctor, { sample: true, ...options }, height) : null;
  };
  const head = (title: string, lead: string) => h("header", { class: "sp-head" }, h("div", {}, h("h1", {}, title), h("p", {}, lead)));
  const wall = (title: string, lead: string, keys: string[], options: ChartOptions = {}) =>
    h(
      "div",
      { class: "sp-page" },
      head(title, lead),
      h(
        "div",
        { class: "sp-wall" },
        keys.map((key) => sample(key, options, "12rem")),
      ),
    );
  const revenue = (height?: string) =>
    draw(
      charts.StackedAreaChart,
      {
        title: "Revenue by channel",
        series: ["Shop", "Partners", "Direct"],
        data: series([42, 48, 51, 49, 58, 63, 61, 70], [18, 21, 20, 26, 28, 27, 33, 35], [9, 11, 14, 13, 12, 17, 19, 18]),
      },
      height,
    );
  if (id === "dashboard")
    return h(
      "div",
      { class: "sp-page" },
      head("Orders", "Everything sold since January."),
      h(
        "div",
        { class: "sp-two" },
        revenue(),
        draw(charts.DonutChart, {
          title: "Payment methods",
          data: [
            { label: "Card", value: 58 },
            { label: "Transfer", value: 24 },
            { label: "Wallet", value: 12 },
            { label: "Invoice", value: 6 },
          ],
        }),
        draw(charts.GroupedBarChart, {
          title: "Orders by region",
          series: ["Europe", "America"],
          data: series([31, 34, 30, 38, 41, 44, 43, 49], [22, 21, 26, 25, 31, 30, 36, 38]),
        }),
        sample("heatmap"),
      ),
      h("div", { class: "sp-wall" }, sample("gauge"), sample("bullet"), sample("sankey")),
    );
  if (id === "wall")
    return wall("Chart wall", "Twelve kinds of charts with one theme.", [
      "line",
      "grouped",
      "donut",
      "candle",
      "heatmap",
      "radar",
      "sankey",
      "treemap",
      "boxplot",
      "scatter",
      "gauge",
      "calendarheatmap",
    ]);
  if (id === "time")
    return wall(
      "Time series",
      "Lines, areas and prices, with zoom.",
      ["line", "area", "candle", "stackedarea", "streamgraph", "controlchart"],
      { zoom: true },
    );
  if (id === "shares")
    return wall("Parts of a whole", "Rings, tiles and stacks.", ["donut", "treemap", "sunburst", "waffle", "marimekko", "stacked"]);
  if (id === "spread")
    return wall("Distribution", "Boxes, densities and points.", ["boxplot", "violinplot", "histogram", "ridgeline", "scatter", "hexbin"]);
  return h(
    "div",
    { class: "sp-page sp-reading" },
    h("h1", {}, "What moved revenue this year"),
    h("p", {}, "Partners grew faster than the shop. The first chart shows the sum, the second one the months."),
    revenue("18rem"),
    h("p", {}, "Two months stand out. In April a partner joined, in August the shop had its best week."),
    draw(
      charts.LineChart,
      {
        title: "Revenue per channel",
        series: ["Shop", "Partners"],
        data: series([42, 48, 51, 49, 58, 63, 61, 70], [18, 21, 20, 26, 28, 27, 33, 35]),
      },
      "16rem",
    ),
  );
}
