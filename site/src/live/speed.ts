import { LineChart, runDiagnostics } from "@vemox/vanilla-charts";
import { segmented } from "../controls.ts";
import type { Guide } from "../../docs-kit/docs.js";
import { h } from "../../docs-kit/dom.js";
import { theme } from "../../docs-kit/theme.js";
import reference from "../data/benchmark.json";
import { chartHost } from "../items.ts";
import { keyOf, measure, SERIES, type Timing } from "../lib/benchmark.ts";
import { RowMakers } from "../lib/rows.ts";
import { wave } from "../lib/wave.ts";
import { article } from "../markdown.ts";
import { liveDemo } from "./live-demo.ts";

const ROWS = [
  { id: "1000", label: "1k" },
  { id: "10000", label: "10k" },
  { id: "100000", label: "100k" },
  { id: "1000000", label: "1mil" },
  { id: "10000000", label: "10mil" },
  { id: "100000000", label: "100mil" },
  { id: "1000000000", label: "1billion" },
];
const START_ROWS = 1_000_000;
const FRAMES = 24;
const whole = new Intl.NumberFormat("en-US");
const milliseconds = (time: number) => `${time.toFixed(time < 10 ? 1 : 0)} ms`;

function longSeries(rows = START_ROWS) {
  return liveDemo((host) => {
    const makers = new RowMakers();
    const spent: number[] = [];
    let shown = 0;
    let closed = false;

    const readout = (label: string) => {
      const value = h("dd", {}, "–");
      return { value, row: h("div", {}, h("dt", {}, label), value) };
    };
    const time = readout("Frame");
    const view = readout("In view");
    const drawn = readout("Drawn");
    const load = readout("Load");
    const first = readout("First draw");
    const redraw = readout("Redraw");
    const hover = readout("Hover");
    const plot = h("div", { class: "demo-plot dk-specimen" });
    const status = h("p", { class: "demo-note", role: "status" }, "Working");
    let mode: "idle" | "first" | "skip" | "frame" = "idle";

    const picker = segmented({
      label: "Rows in the chart",
      value: String(rows),
      options: ROWS,
      onChange: (value) => void show(Number(value)),
    });
    picker.classList.add("speed-sizes");
    host.classList.add("speed-stage");
    host.append(
      h("div", { class: "demo-controls" }, picker),
      plot,
      h("dl", { class: "demo-readouts" }, load.row, first.row, redraw.row, hover.row, time.row, view.row, drawn.row),
      status,
    );

    const chart = new LineChart(chartHost(plot, "20rem"), {
      theme: theme.scheme,
      title: "Line chart, from one thousand rows to one billion",
      header: false,
      series: ["Value"],
      zoom: true,
    });
    const draw = chart.render.bind(chart);
    chart.render = () => {
      const start = performance.now();
      draw();
      const dt = performance.now() - start;
      if (mode === "skip") return;
      if (mode === "first") {
        first.value.textContent = milliseconds(dt);
        mode = "skip";
        const again = performance.now();
        draw();
        redraw.value.textContent = milliseconds(performance.now() - again);
        const x = Math.max(24, chart.w * 0.42);
        const y = Math.max(24, chart.h * 0.46);
        chart.mx = x;
        chart.my = y;
        const hit = performance.now();
        chart.updateHover();
        hover.value.textContent = milliseconds(performance.now() - hit);
        // The timed hover is not the reader's: leave the chart without a crosshair.
        plot.querySelector("canvas")?.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
        mode = "frame";
        spent.length = 0;
        requestAnimationFrame(() => { if (!closed) chart.render(); });
        return;
      }
      if (mode !== "frame" || chart.rowCount === 0) return;
      spent.push(dt);
      if (spent.length > FRAMES) spent.shift();
      const { from, to } = chart.view;
      drawn.value.textContent = whole.format(chart.vertexCount);
      view.value.textContent = whole.format(to - from + 1);
      time.value.textContent = milliseconds([...spent].sort((a, b) => a - b)[spent.length >> 1]);
    };

    async function show(count: number): Promise<void> {
      status.textContent = "Working";
      load.value.textContent = "Working";
      plot.setAttribute("aria-busy", "true");
      try {
        const rows = await makers.make(count);
        if (!rows || closed) return;
        spent.length = 0;
        mode = "first";
        chart.setArrays({ index: rows.index, read: (from: number, to: number) => wave(new Float32Array(to - from), from, count) });
        shown = count;
        load.value.textContent = milliseconds(rows.spent);
        status.textContent = "Ready";
      } catch {
        mode = shown ? "frame" : "idle";
        load.value.textContent = "Not enough memory";
        status.textContent = "Not enough memory";
        if (shown) picker.set(String(shown));
      }
      plot.removeAttribute("aria-busy");
    }

    void show(rows);
    return () => {
      closed = true;
      makers.stop();
      chart.destroy();
    };
  });
}

/** The same seven-size line chart, for the landing page. Starts at a thousand rows so the page can draw at once. */
export function speedBench() {
  const demo = longSeries(1_000);
  return {
    node: h(
      "div",
      { class: "dk-bench" },
      demo,
      h("p", { class: "dk-bench__caption" }, "The numbers under the chart are measured in this browser."),
    ),
    destroy() {
      demo.remove();
    },
  };
}

const FIELDS = [
  ["first", "First draw"],
  ["redraw", "Redraw"],
  ["hover", "Hover"],
] as const;

function cell(value: number | undefined): string {
  if (value === undefined) return "–";
  return value < 0.1 ? "< 0.1" : value.toFixed(value < 10 ? 1 : 0);
}

function timingTable(title: string, timings: Record<string, Timing>): HTMLElement {
  return h(
    "div",
    { class: "dk-scroll", tabindex: "0", role: "region", "aria-label": title },
    h(
      "table",
      { class: "demo-times" },
      h("caption", {}, title),
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          ["Chart", "Rows", ...FIELDS.map(([, label]) => label)].map((label) => h("th", { scope: "col" }, label)),
        ),
      ),
      h(
        "tbody",
        {},
        SERIES.flatMap(({ name, sizes }) =>
          sizes.map((size) =>
            h(
              "tr",
              {},
              h("th", { scope: "row" }, name),
              h("td", {}, whole.format(size)),
              FIELDS.map(([field]) => h("td", {}, cell(timings[keyOf(name, size)]?.[field]))),
            ),
          ),
        ),
      ),
    ),
  );
}

const benchmark = () =>
  liveDemo((host) => {
    let closed = false;
    const status = h("p", { class: "demo-note", role: "status" });
    const results = h("div");
    const button = h(
      "button",
      { type: "button", class: "dk-btn", "data-primary": true, onclick: run },
      "Run the benchmark",
    ) as HTMLButtonElement;

    async function run(): Promise<void> {
      button.disabled = true;
      try {
        const timings = await measure(
          (step) => {
            status.textContent = `Timing ${step}`;
          },
          () => closed,
        );
        if (!timings) return;
        results.replaceChildren(timingTable("Milliseconds in your browser", timings));
        status.textContent = "Checking every chart type";
        const check = await runDiagnostics();
        status.textContent = check.ok
          ? `Done. All ${check.count} chart types also drew, resized and cleaned up here.`
          : `Done. ${check.failed.length} chart checks failed here: ${check.failed[0]}`;
      } catch (error) {
        status.textContent = `The run stopped: ${error instanceof Error ? error.message : String(error)}`;
      } finally {
        button.disabled = false;
      }
    }

    host.append(
      button,
      status,
      results,
      timingTable(`Milliseconds on the reference machine: ${reference.machine}, ${reference.date}`, reference.results),
    );
    return () => {
      closed = true;
    };
  });

export const speedGuide: Guide = {
  id: "speed",
  title: "Speed",
  lead: "Measured times for line, area and scatter charts. Run the same test in this browser.",
  sections: () => [
    {
      title: "Measured",
      body: [
        ...article(
          "Times are script time for one chart, not frame rates. First draw is the middle of three paints. Redraw is the average of ten paints. Hover is the average of one hundred hit-tests. The table below was measured once, on the reference machine. Run the benchmark to time this browser the same way.",
          "Measured",
        ),
        benchmark(),
      ],
    },
  ],
};
