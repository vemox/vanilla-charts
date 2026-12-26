import { CHART_REGISTRY, searchCharts, type ChartBase, type RegistryEntry } from "@vemox/vanilla-charts";
import { mountChart } from "../lib/charts.js";
import { find, h, icon } from "../lib/dom.js";

const START = ["line", "candle", "grouped", "donut", "heatmap", "sankey", "histogram", "kpi"];

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

export function mountSearch(open: (key: string) => void): void {
  const dialog = find<HTMLDialogElement>("[data-search]");
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  if (mac) find("[data-search-key]").textContent = "⌘ K";

  const input = h("input", {
    class: "search__input",
    type: "search",
    role: "combobox",
    placeholder: "What should the chart show?",
    "aria-label": "Search charts",
    "aria-controls": "search-list",
    "aria-expanded": "true",
    "aria-autocomplete": "list",
    autocomplete: "off",
    spellcheck: "false",
  });
  const list = h("div", { class: "search__list", id: "search-list", role: "listbox", "aria-label": "Charts" });
  const plot = h("div", { class: "plot", "data-bare": true });
  const note = h("p", { class: "search__note" });
  dialog.append(
    h(
      "div",
      { class: "search__top" },
      icon("search"),
      input,
      h("button", { class: "btn", "data-shape": "icon", type: "button", "aria-label": "Close the search", onclick: () => dialog.close() }, icon("close")),
    ),
    h("div", { class: "search__body" }, list, h("div", { class: "search__preview" }, plot, note)),
  );

  let hits: RegistryEntry[] = [];
  let at = 0;
  let preview: ChartBase | null = null;
  let previewKey = "";

  function showPreview(entry: RegistryEntry | undefined): void {
    if ((entry?.key ?? "") === previewKey) return;
    previewKey = entry?.key ?? "";
    preview?.destroy();
    preview = null;
    note.textContent = entry?.summary ?? "";
    // The preview column is hidden on a phone. Do not draw for nobody.
    if (entry && plot.offsetParent) preview = mountChart(entry, plot, { seriesInteraction: false });
  }

  function select(index: number, scroll = true): void {
    at = index;
    const options = list.querySelectorAll<HTMLElement>("[role=option]");
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === at)));
    const active = options[at];
    if (active) {
      input.setAttribute("aria-activedescendant", active.id);
      if (scroll) active.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
    showPreview(hits[at]);
  }

  function pick(entry: RegistryEntry | undefined): void {
    if (!entry) return;
    dialog.close();
    open(entry.key);
  }

  function render(): void {
    const query = input.value.trim();
    hits = query
      ? searchCharts(CHART_REGISTRY, query)
      : START.flatMap((key) => CHART_REGISTRY.find((entry) => entry.key === key) ?? []);
    list.replaceChildren(
      ...hits.map((entry, index) =>
        h(
          "div",
          {
            class: "search__hit",
            role: "option",
            id: `hit-${entry.key}`,
            onpointermove: () => {
              if (at !== index) select(index, false);
            },
            onclick: () => pick(entry),
          },
          h("span", { class: "search__hit-name" }, entry.title),
          h("span", { class: "search__hit-group" }, entry.category),
        ),
      ),
    );
    if (hits.length === 0) {
      list.append(h("p", { class: "search__empty", role: "status" }, `No chart matches “${query}”. Try “flow”, “share”, or “price”.`));
    }
    list.scrollTop = 0;
    select(0);
  }

  function show(): void {
    if (dialog.open) return;
    for (const other of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) other.close();
    dialog.showModal();
    // Keep the last query but select it, so typing replaces it.
    input.focus();
    input.select();
    render();
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step && hits.length) {
      event.preventDefault();
      select((at + step + hits.length) % hits.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(hits[at]);
    } else if (event.key === "Escape") {
      // A search field would spend the first Escape on clearing itself.
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => showPreview(undefined));
  find("[data-open-search]").addEventListener("click", show);
  addEventListener("keydown", (event) => {
    const shortcut = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k";
    const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !typing(event.target);
    if (!shortcut && !slash) return;
    event.preventDefault();
    show();
  });
}
