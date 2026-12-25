import { CHART_REGISTRY, type ChartBase } from "@vemox/vanilla-charts";
import { mountChart } from "../lib/charts.js";
import { codeBlock } from "../lib/code.js";
import { find, h } from "../lib/dom.js";
import { currentTheme } from "../lib/theme.js";
import { toCss } from "../studio/output.js";
import { PRESETS } from "../studio/presets.js";
import { encode, type Style } from "../studio/state.js";

const CHARTS = ["smooth", "grouped", "donut", "candle"];

/** A first taste of the style studio: presets on four live charts, and the CSS behind them. */
export function mountTheming(): void {
  const form = find<HTMLFormElement>("[data-theme-form]");
  const plates = find("[data-theme-plates]");
  const studio = h("a", { class: "btn", "data-variant": "solid", href: "./studio.html" }, "Open the style studio");
  const code = codeBlock("", "css", "Copy the CSS");
  find("[data-theme-code]").append(code.el);
  form.addEventListener("submit", (event) => event.preventDefault());

  const hosts = CHARTS.map(() => h("div", { class: "theming__plate plot" }));
  plates.append(...hosts);
  const charts: ChartBase[] = CHARTS.flatMap((key) => CHART_REGISTRY.find((entry) => entry.key === key) ?? []).map((entry, i) => {
    const chart = mountChart(entry, hosts[i]);
    chart.streamable = false;
    chart.card.querySelector(".cc-head")?.remove();
    return chart;
  });

  let style: Style = PRESETS[0].style;
  let set: string[] = [];
  const chips: { el: HTMLElement; style: Style; name: string }[] = [];
  function apply(): void {
    const scheme = currentTheme();
    const vars = { ...style.all, ...style[scheme] };
    for (const host of hosts) {
      for (const name of set) if (!(name in vars)) host.style.removeProperty(`--charts-${name}`);
      for (const [name, value] of Object.entries(vars)) host.style.setProperty(`--charts-${name}`, value);
    }
    set = Object.keys(vars);
    for (const chart of charts) chart.restyle();
    code.set(toCss(style, { selector: ".charts", mode: scheme, notes: true }));
    // The default preset has no colors of its own. Show the ones of the theme.
    const stock = getComputedStyle(charts[0].card);
    for (const { el, style: own, name } of chips) el.style.background = own[scheme][name] ?? (style === PRESETS[0].style ? stock.getPropertyValue(`--cc-${name}`) : el.style.background);
    // The studio opens with the preset that is on screen.
    studio.href = style === PRESETS[0].style ? "./studio.html" : `./studio.html#style=${encode(style)}`;
  }

  const presets = PRESETS.map(({ name, style: own }, index) =>
    h(
      "label",
      { class: "presets__item" },
      h("input", {
        type: "radio",
        name: "preset",
        checked: index === 0,
        onchange: () => {
          style = own;
          apply();
        },
      }),
      name,
      h(
        "span",
        { class: "presets__chips", "aria-hidden": "true" },
        ...["series-1", "series-2", "series-3", "series-4"].map((name) => {
          const el = h("span", { class: "presets__chip" });
          chips.push({ el, style: own, name });
          return el;
        }),
      ),
    ),
  );
  form.append(
    h("div", { class: "group" }, h("p", { class: "group__label", id: "preset-label" }, "Try a preset"), h("div", { class: "presets", role: "radiogroup", "aria-labelledby": "preset-label" }, ...presets)),
    h("div", { class: "group" }, h("p", { class: "group__label" }, "In the studio you can change all 130 variables, make a palette for dark and light from one color, and copy the CSS."), studio),
  );
  apply();
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
