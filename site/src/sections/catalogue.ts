import { CHART_CATEGORIES, CHART_REGISTRY, Engine, searchCharts, type ChartBase, type RegistryEntry } from "@vemox/vanilla-charts";
import { mountChart, shuffle } from "../lib/charts.js";
import { find, h, icon, reducedMotion } from "../lib/dom.js";

type Order = "group" | "name";

/** Live previews exist only near the viewport. 128 canvases at once would be waste. */
export function mountCatalogue(open: (key: string) => void): void {
  const grid = find("[data-grid]");
  const families = find("[data-families]");
  const filter = find<HTMLInputElement>("[data-filter]");
  const order = find<HTMLSelectElement>("[data-order]");
  const status = find("[data-catalogue-status]");
  const live = find<HTMLButtonElement>("[data-live]");
  const charts = new Map<Element, ChartBase>();
  const entries = new WeakMap<Element, RegistryEntry>();
  let family = "All";

  const near = new IntersectionObserver(
    (changes) => {
      for (const { target, isIntersecting } of changes) {
        const entry = entries.get(target);
        const chart = charts.get(target);
        if (isIntersecting && !chart && entry) {
          charts.set(target, mountChart(entry, target as HTMLElement, { seriesInteraction: false }));
        } else if (!isIntersecting && chart) {
          chart.destroy();
          charts.delete(target);
        }
      }
    },
    { rootMargin: "320px 0px" },
  );

  function cell(entry: RegistryEntry): HTMLElement {
    const plot = h("div", { class: "cell__plot plot", "data-bare": true, onclick: () => open(entry.key) });
    entries.set(plot, entry);
    near.observe(plot);
    return h(
      "article",
      { class: "cell" },
      h("button", { class: "cell__open", type: "button", onclick: () => open(entry.key) }, entry.title, icon("open")),
      plot,
      h("p", { class: "cell__note" }, entry.summary),
    );
  }

  function clear(): void {
    near.disconnect();
    for (const chart of charts.values()) chart.destroy();
    charts.clear();
    grid.replaceChildren();
  }

  function render(): void {
    clear();
    const query = filter.value.trim();
    let found = query ? searchCharts(CHART_REGISTRY, query) : [...CHART_REGISTRY];
    if (family !== "All") found = found.filter((entry) => entry.category === family);
    const byName = order.value === ("name" satisfies Order);
    if (byName) found.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
    status.textContent = `${found.length} ${found.length === 1 ? "chart" : "charts"}`;
    if (found.length === 0) {
      grid.append(
        h(
          "div",
          { class: "empty" },
          h("p", {}, `Nothing matches “${query}”${family === "All" ? "" : ` in ${family}`}. Try what the chart should show, such as “share” or “trend”.`),
          h("button", { class: "btn", type: "button", onclick: reset }, "Show all charts"),
        ),
      );
      return;
    }
    // A search is already ranked. Family headings would break that order.
    if (query || byName || family !== "All") {
      grid.append(h("div", { class: "cells" }, ...found.map(cell)));
      return;
    }
    for (const name of CHART_CATEGORIES) {
      const members = found.filter((entry) => entry.category === name);
      if (members.length === 0) continue;
      grid.append(h("h3", { class: "cells__name" }, name), h("div", { class: "cells" }, ...members.map(cell)));
    }
  }

  function reset(): void {
    filter.value = "";
    choose("All");
    filter.focus();
  }

  function choose(name: string): void {
    family = name;
    for (const button of families.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.family === name));
    }
    render();
  }

  /** After a filter change the result starts at the top of the grid, not in the middle. */
  function toStart(): void {
    const top = grid.getBoundingClientRect().top;
    const bar = find(".catalogue__tools").getBoundingClientRect().bottom;
    if (top < bar) scrollBy({ top: top - bar, behavior: "instant" });
  }

  for (const name of ["All", ...CHART_CATEGORIES]) {
    const count = name === "All" ? CHART_REGISTRY.length : CHART_REGISTRY.filter((entry) => entry.category === name).length;
    families.append(
      h(
        "button",
        {
          class: "families__item",
          type: "button",
          "data-family": name,
          "aria-pressed": String(name === family),
          onclick: () => {
            choose(name);
            toStart();
          },
        },
        name,
        h("span", { class: "families__count" }, String(count)),
      ),
    );
  }
  let wait = 0;
  filter.addEventListener("input", () => {
    clearTimeout(wait);
    wait = window.setTimeout(() => {
      render();
      toStart();
    }, 90);
  });
  order.addEventListener("change", render);

  live.disabled = reducedMotion();
  if (live.disabled) live.title = "Off because your system asks for reduced motion";
  live.addEventListener("click", () => {
    Engine.streaming = !Engine.streaming;
    live.setAttribute("aria-pressed", String(Engine.streaming));
    live.querySelector("app-icon")?.setAttribute("name", Engine.streaming ? "pause" : "play");
    find("span", live).textContent = Engine.streaming ? "Pause data" : "Stream data";
    Engine.request();
  });
  find("[data-shuffle]").addEventListener("click", () => {
    for (const chart of charts.values()) shuffle(chart);
  });
  render();
}
