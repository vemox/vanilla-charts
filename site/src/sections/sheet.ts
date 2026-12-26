import { CHART_REGISTRY, type ChartBase, type RegistryEntry } from "@vemox/vanilla-charts";
import { mountChart, shuffle } from "../lib/charts.js";
import { codeBlock } from "../lib/code.js";
import { find, h, icon } from "../lib/dom.js";

const PREFIX = "#chart-";

/** First rows the chart holds, shortened. This is the input contract, read from the live chart. */
function sample(chart: ChartBase): string {
  const short = (_key: string, value: unknown) => {
    if (typeof value === "number") return +value.toFixed(2);
    if (Array.isArray(value) && value.length > 5) return value.slice(0, 5);
    return value;
  };
  const rows = chart.data.slice(0, 3).map((row) => {
    const clean = Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith("_")));
    return "  " + JSON.stringify(clean, short).replace(/":/g, '": ').replace(/,"/g, ', "');
  });
  return `[\n${rows.join(",\n")}${chart.data.length > 3 ? ",\n  // …" : ""}\n]`;
}

export function mountSheet(): (key: string) => void {
  const dialog = find<HTMLDialogElement>("[data-sheet]");
  const title = h("h2", { class: "sheet__title", id: "sheet-title" });
  const note = h("p", { class: "sheet__note" });
  const plot = h("div", { class: "sheet__plot plot" });
  const facts = h("p", { class: "sheet__facts" });
  const usage = codeBlock("", "ts");
  const shape = codeBlock("", "json", "Copy the rows");
  const alone = h(
    "button",
    {
      class: "btn",
      type: "button",
      "aria-pressed": "false",
      onclick: () => {
        const on = alone.getAttribute("aria-pressed") !== "true";
        alone.setAttribute("aria-pressed", String(on));
        chart?.setSeriesInteraction({ mode: on ? "isolate" : "highlight" });
        if (on && !chart?.selected) chart?.select(0);
      },
    },
    icon("eye"),
    "Show one alone",
  );
  let chart: ChartBase | null = null;
  let entry: RegistryEntry = CHART_REGISTRY[0];

  function show(key: string): void {
    const next = CHART_REGISTRY.find((item) => item.key === key);
    if (!next) return;
    entry = next;
    chart?.destroy();
    if (!dialog.open) dialog.showModal();
    title.textContent = entry.title;
    note.textContent = entry.summary ?? "";
    facts.textContent = `${entry.className} / ${entry.category}`;
    chart = mountChart(entry, plot, { zoom: true });
    alone.setAttribute("aria-pressed", "false");
    alone.hidden = !plot.querySelector("button.cc-legend-item, .cc-key");
    usage.set(
      `import { ${entry.className} } from "@vemox/vanilla-charts";\nimport "@vemox/vanilla-charts/style.css";\n\nconst chart = new ${entry.className}(element, { data: rows });`,
    );
    shape.set(sample(chart));
    dialog.scrollTop = 0;
    history.replaceState(null, "", PREFIX + entry.key);
  }

  function step(by: number): void {
    const index = CHART_REGISTRY.indexOf(entry);
    show(CHART_REGISTRY[(index + by + CHART_REGISTRY.length) % CHART_REGISTRY.length].key);
  }

  dialog.append(
    h(
      "div",
      { class: "sheet__head" },
      title,
      h(
        "div",
        { class: "sheet__steps" },
        h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Previous chart", onclick: () => step(-1) }, icon("left")),
        h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Next chart", onclick: () => step(1) }, icon("right")),
        h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Close", onclick: () => dialog.close() }, icon("close")),
      ),
    ),
    note,
    plot,
    h(
      "div",
      { class: "sheet__tools" },
      h(
        "button",
        {
          class: "btn",
          type: "button",
          onclick: () => {
            if (!chart) return;
            shuffle(chart);
            shape.set(sample(chart));
          },
        },
        icon("shuffle"),
        "New data",
      ),
      h("button", { class: "btn", type: "button", onclick: () => chart?.replay() }, icon("play"), "Replay"),
      alone,
      facts,
    ),
    h(
      "div",
      { class: "sheet__code" },
      h("div", { class: "sheet__half" }, h("p", { class: "sheet__label" }, "Use it"), usage.el),
      h("div", { class: "sheet__half" }, h("p", { class: "sheet__label" }, "Rows it holds right now"), shape.el),
    ),
  );
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    chart?.destroy();
    chart = null;
    if (location.hash.startsWith(PREFIX)) history.replaceState(null, "", location.pathname + location.search);
  });
  const fromHash = () => {
    if (location.hash.startsWith(PREFIX)) show(location.hash.slice(PREFIX.length));
  };
  addEventListener("hashchange", fromHash);
  fromHash();
  return show;
}
