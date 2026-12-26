import { CHART_REGISTRY, type ChartBase, type SelectMode, type SeriesSelection } from "@vemox/vanilla-charts";
import { mountChart } from "../lib/charts.js";
import { codeBlock } from "../lib/code.js";
import { find, h, icon } from "../lib/dom.js";

type Mode = SelectMode | "off";

const MODES: ReadonlyArray<{ mode: Mode; name: string }> = [
  { mode: "highlight", name: "Fade the others" },
  { mode: "isolate", name: "Hide them" },
  { mode: "off", name: "Off" },
];

const NAMES = ["Online", "Store", "Phone"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];

function readings(from: number, count: number): { label: string; values: number[] }[] {
  return Array.from({ length: count }, (_, i) => {
    const at = from + i;
    const wave = (speed: number, shift: number) => Math.sin(at / speed + shift) * 14 + Math.random() * 6;
    return { label: `${at + 1}`, values: [62 + wave(5, 0), 44 + wave(7, 2), 24 + wave(4, 4)].map(Math.round) };
  });
}

export function mountLegend(): void {
  const form = find<HTMLFormElement>("[data-legend-form]");
  const plates = find("[data-legend-plates]");
  const code = codeBlock("", "ts");
  find("[data-legend-code]").append(code.el);
  form.addEventListener("submit", (event) => event.preventDefault());

  let mode: Mode = "highlight";
  let dimOpacity = 0.18;
  const said = h("output", { class: "legend__said" }, "All series");
  const say = (chart: string) => (selection: SeriesSelection | null) => {
    said.textContent = selection ? `${selection.label} in ${chart}` : "All series";
  };

  const sales = MONTHS.map((label, i) => ({ label, values: [40 + i * 4, 30 - i, 14 + i * 2] }));
  const plans = [
    { key: "line", name: "the line chart", options: { sample: false, series: NAMES, maxPts: 40, data: readings(0, 40) } },
    { key: "stacked", name: "the bars", options: { sample: false, series: NAMES, data: sales } },
    { key: "donut", name: "the donut", options: { sample: false, data: NAMES.map((label, i) => ({ label, value: [540, 212, 168][i] })) } },
    { key: "scatter", name: "the scatter plot", options: {} },
  ];
  const charts: ChartBase[] = plans.flatMap(({ key, name, options }) => {
    const entry = CHART_REGISTRY.find((item) => item.key === key);
    if (!entry) return [];
    const host = h("div", { class: "theming__plate plot" });
    plates.append(host);
    const chart = mountChart(entry, host, { ...options, onSelect: say(name) });
    chart.streamable = false;
    chart.card.querySelector(".cc-head")?.remove();
    return chart;
  });
  const [line] = charts;

  function apply(): void {
    for (const chart of charts) chart.setSeriesInteraction(mode === "off" ? false : { mode, dimOpacity });
    if (mode === "off") said.textContent = "All series";
    slider.disabled = mode !== "highlight";
    code.set(
      mode === "off"
        ? `new LineChart(element, { data, seriesInteraction: false });`
        : `const chart = new LineChart(element, {
  data,
  series: ["Online", "Store", "Phone"],
  seriesInteraction: { mode: "${mode}"${mode === "highlight" && dimOpacity !== 0.18 ? `, dimOpacity: ${dimOpacity}` : ""} },
  onSelect: (selection) => console.log(selection?.label ?? "all"),
});

chart.select("Store"); // the same as a click
chart.select(null); // all of them again`,
      "ts",
    );
  }

  const slider = h("input", {
    class: "legend__range",
    type: "range",
    id: "legend-dim",
    min: "0",
    max: "0.6",
    step: "0.02",
    value: String(dimOpacity),
    oninput: () => {
      dimOpacity = Number(slider.value);
      shown.textContent = slider.value;
      apply();
    },
  });
  const shown = h("output", { for: "legend-dim" }, String(dimOpacity));

  let timer = 0;
  let next = 40;
  const stream = h(
    "button",
    {
      class: "btn",
      type: "button",
      "aria-pressed": "false",
      onclick: () => {
        const on = timer === 0;
        if (on) timer = window.setInterval(() => line.appendData(readings(next++, 1), { mode: "rolling", maxPoints: 40 }), 120);
        else {
          clearInterval(timer);
          timer = 0;
        }
        stream.setAttribute("aria-pressed", String(on));
        stream.querySelector("app-icon")?.setAttribute("name", on ? "pause" : "play");
      },
    },
    icon("play"),
    "Stream into the line chart",
  );

  form.append(
    h(
      "div",
      { class: "group" },
      h("p", { class: "group__label", id: "legend-mode" }, "A click on a name"),
      h(
        "div",
        { class: "presets", role: "radiogroup", "aria-labelledby": "legend-mode" },
        ...MODES.map(({ mode: own, name }, index) =>
          h(
            "label",
            { class: "presets__item" },
            h("input", {
              type: "radio",
              name: "legend-mode",
              checked: index === 0,
              onchange: () => {
                mode = own;
                apply();
              },
            }),
            name,
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "group" },
      h("label", { class: "legend__label", for: "legend-dim" }, "Opacity of the others", shown),
      slider,
      h("p", { class: "legend__label", role: "status" }, "Selected", said),
      stream,
    ),
  );
  apply();
}
