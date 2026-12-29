import { DonutChart, LineChart, StackedBarChart, type ChartOptions, type SelectMode, type SeriesSelection } from "@vemox/vanilla-charts";
import { codeBlock } from "../../docs-kit/code.js";
import { segmented, slider } from "../controls.ts";
import type { Guide } from "../../docs-kit/docs.js";
import { h } from "../../docs-kit/dom.js";
import { theme } from "../../docs-kit/theme.js";
import { chartHost } from "../items.ts";
import { article } from "../markdown.ts";
import { liveDemo } from "./live-demo.ts";

type Mode = SelectMode | "off";

const NAMES = ["Online", "Store", "Phone"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
const DEFAULT_OPACITY = 0.18;
const VISIBLE_ROWS = 40;

function reading(at: number): { label: string; values: number[] } {
  const wave = (speed: number, shift: number) => Math.sin(at / speed + shift) * 14 + Math.random() * 6;
  return { label: String(at + 1), values: [62 + wave(5, 0), 44 + wave(7, 2), 24 + wave(4, 4)].map(Math.round) };
}

function snippet(mode: Mode, dimOpacity: number): string {
  if (mode === "off") return "new LineChart(element, { data, seriesInteraction: false });";
  const opacity = mode === "highlight" && dimOpacity !== DEFAULT_OPACITY ? `, dimOpacity: ${dimOpacity}` : "";
  return `const chart = new LineChart(element, {
  data,
  series: ["Online", "Store", "Phone"],
  seriesInteraction: { mode: "${mode}"${opacity} },
  onSelect: (selection) => console.log(selection?.label ?? "all"),
});

chart.select("Store");
chart.select(null);`;
}

const demo = () =>
  liveDemo((host) => {
    let mode: Mode = "highlight";
    let dimOpacity = DEFAULT_OPACITY;
    let timer = 0;
    let next = VISIBLE_ROWS;

    const selected = h("p", { class: "demo-note", role: "status" }, "Selected: all series");
    const plates = h("div", { class: "demo-plates" });
    const code = codeBlock(snippet(mode, dimOpacity), { label: "Code for this setting" });
    const options = (chart: string): ChartOptions => ({
      theme: theme.scheme,
      header: false,
      onSelect: (selection: SeriesSelection | null) => {
        selected.textContent = selection ? `Selected: ${selection.label} in the ${chart}` : "Selected: all series";
      },
    });

    const line = new LineChart(chartHost(plates), {
      ...options("line chart"),
      series: NAMES,
      maxPts: VISIBLE_ROWS,
      data: Array.from({ length: VISIBLE_ROWS }, (_, i) => reading(i)),
    });
    const bars = new StackedBarChart(chartHost(plates), {
      ...options("bars"),
      series: NAMES,
      data: MONTHS.map((label, i) => ({ label, values: [40 + i * 4, 30 - i, 14 + i * 2] })),
    });
    const donut = new DonutChart(chartHost(plates), {
      ...options("donut"),
      data: NAMES.map((label, i) => ({ label, value: [540, 212, 168][i] })),
    });
    const charts = [line, bars, donut];

    const apply = () => {
      for (const chart of charts) chart.setSeriesInteraction(mode === "off" ? false : { mode, dimOpacity });
      if (mode === "off") selected.textContent = "Selected: all series";
      code.set(snippet(mode, dimOpacity), true);
    };

    const opacity = slider({
      label: "Opacity of the others",
      min: 0,
      max: 0.6,
      step: 0.02,
      value: dimOpacity,
      onInput(value) {
        dimOpacity = value;
        apply();
      },
    });
    const modes = segmented<Mode>({
      label: "A click on a name",
      value: mode,
      options: [
        { id: "highlight", label: "Fades the others" },
        { id: "isolate", label: "Hides them" },
        { id: "off", label: "Does nothing" },
      ],
      onChange(value) {
        mode = value;
        opacity.hidden = mode !== "highlight";
        apply();
      },
    });
    const stream = h(
      "button",
      { type: "button", class: "dk-btn", "aria-pressed": "false", onclick: toggleStream },
      "Stream into the line chart",
    );

    function toggleStream(): void {
      if (timer) {
        clearInterval(timer);
        timer = 0;
      } else {
        timer = window.setInterval(() => line.appendData(reading(next++), { mode: "rolling", maxPoints: VISIBLE_ROWS }), 120);
      }
      stream.setAttribute("aria-pressed", String(timer !== 0));
    }

    host.append(h("div", { class: "demo-controls" }, modes, opacity, stream), plates, selected, code.el);
    return () => {
      clearInterval(timer);
      for (const chart of charts) chart.destroy();
    };
  });

export const legendGuide: Guide = {
  id: "legend",
  title: "Legend selection",
  lead: "Click a name in a legend. That series stays in front until you click again.",
  sections: () => [
    { title: "Try it", body: [demo()] },
    {
      title: "What it does",
      body: article(
        "New rows, another theme and another size leave the selection alone. In 46 charts the names in the legend are buttons, and Enter and Space select them too. [Legend](#/guides/guide/legend) in the guide lists the options and the charts.",
        "What it does",
      ),
    },
  ],
};
