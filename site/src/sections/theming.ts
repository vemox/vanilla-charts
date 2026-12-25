import { CHART_REGISTRY, type ChartBase } from "@vemox/vanilla-charts";
import { mountChart } from "../lib/charts.js";
import { codeBlock } from "../lib/code.js";
import { find, h } from "../lib/dom.js";

type Vars = Record<string, string>;

const CHARTS = ["smooth", "grouped", "donut", "candle"];

function series(...colors: string[]): Vars {
  return Object.fromEntries(colors.map((color, i) => [`--charts-series-${i + 1}`, color]));
}

const PRESETS: Record<string, Vars> = {
  "Library default": {},
  Harbor: {
    "--charts-background": "#0c2530",
    "--charts-foreground": "#e9f2f2",
    "--charts-muted-color": "#93b4bd",
    "--charts-good": "#8fd694",
    "--charts-bad": "#f2785c",
    ...series("#f6b352", "#5cc8d7", "#f2785c", "#8fd694", "#f7dc8b", "#b4a5e8", "#3f9fb5", "#d9e6e4"),
  },
  Newsprint: {
    "--charts-background": "#f3f1ec",
    "--charts-foreground": "#191919",
    "--charts-muted-color": "#5d5a54",
    "--charts-grid-color": "#d8d4ca",
    "--charts-good": "#191919",
    "--charts-bad": "#c0182b",
    "--charts-font-family": "Georgia, serif",
    "--charts-line-width": "1.5px",
    "--charts-bar-radius": "0px",
    ...series("#191919", "#c0182b", "#7d7a72", "#b99a5b", "#3f5a70", "#a8a49a", "#d0605e", "#4c4a45"),
  },
  Orchard: {
    "--charts-background": "#17231a",
    "--charts-foreground": "#f0efdd",
    "--charts-muted-color": "#a7b59c",
    "--charts-good": "#b9d66b",
    "--charts-bad": "#e07856",
    "--charts-line-width": "2px",
    "--charts-bar-radius": "8px",
    ...series("#e07856", "#b9d66b", "#f2cf63", "#6fae8d", "#d8a7b1", "#8fa3d1", "#c98d4a", "#e8e3c4"),
  },
  Signal: {
    "--charts-background": "#ffffff",
    "--charts-foreground": "#101828",
    "--charts-muted-color": "#556070",
    "--charts-grid-color": "#e3e7ed",
    "--charts-good": "#0a7d4b",
    "--charts-bad": "#d4351c",
    "--charts-font-family": '"IBM Plex Mono", monospace',
    "--charts-line-width": "1.5px",
    "--charts-bar-radius": "2px",
    ...series("#1554d1", "#d4351c", "#0a7d4b", "#e09600", "#6b4fc4", "#0f8fa8", "#8a94a3", "#b3186d"),
  },
};

const FONTS: Record<string, string> = {
  "Page font": "",
  Serif: "Georgia, serif",
  Mono: '"IBM Plex Mono", monospace',
};

const SWATCHES: ReadonlyArray<[name: string, label: string]> = [
  ["--charts-background", "Background"],
  ["--charts-foreground", "Text"],
  ["--charts-series-1", "Series 1"],
  ["--charts-series-2", "Series 2"],
  ["--charts-series-3", "Series 3"],
  ["--charts-series-4", "Series 4"],
];

/** `<input type="color">` takes only `#rrggbb`. One pixel turns any CSS color into that. */
function hex(color: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "#000000";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function css(vars: Vars): string {
  const names = Object.keys(vars);
  if (names.length === 0) return "/* Nothing set. The charts use the light or dark theme. */\n.my-charts {\n}";
  return `.my-charts {\n${names.map((name) => `  ${name}: ${vars[name]};`).join("\n")}\n}`;
}

export function mountTheming(): void {
  const form = find<HTMLFormElement>("[data-theme-form]");
  const plates = find("[data-theme-plates]");
  const code = codeBlock("", "css", "Copy the CSS");
  find("[data-theme-code]").append(code.el);
  form.addEventListener("submit", (event) => event.preventDefault());

  const hosts = CHARTS.map(() => h("div", { class: "theming__plate plot" }));
  plates.append(...hosts);
  const charts: ChartBase[] = [];
  const entries = CHARTS.flatMap((key) => CHART_REGISTRY.find((entry) => entry.key === key) ?? []);
  entries.forEach((entry, i) => {
    const chart = mountChart(entry, hosts[i]);
    chart.streamable = false;
    chart.card.querySelector(".cc-head")?.remove();
    charts.push(chart);
  });

  let vars: Vars = {};
  const color = new Map<string, HTMLInputElement>();

  const line = h("input", { type: "range", min: "0.5", max: "4", step: "0.5", id: "line-width" });
  const lineOut = h("output", { for: "line-width" });
  const radius = h("input", { type: "range", min: "0", max: "12", step: "1", id: "bar-radius" });
  const radiusOut = h("output", { for: "bar-radius" });
  const font = h("select", { class: "select__input", id: "chart-font" }, ...Object.keys(FONTS).map((name) => h("option", {}, name)));

  function sync(): void {
    const theme = charts[0].theme;
    const card = getComputedStyle(charts[0].card);
    for (const [name, input] of color) {
      if (vars[name]) input.value = hex(vars[name]);
      else if (name === "--charts-background") input.value = hex(theme.bg);
      else if (name === "--charts-foreground") input.value = hex(theme.fg);
      else input.value = hex(card.getPropertyValue(name.replace("--charts", "--cc")).trim());
    }
    line.value = String(Number.parseFloat(vars["--charts-line-width"] ?? "1"));
    radius.value = String(Number.parseFloat(vars["--charts-bar-radius"] ?? "4"));
    lineOut.textContent = `${line.value}px`;
    radiusOut.textContent = `${radius.value}px`;
    font.value = Object.keys(FONTS).find((name) => FONTS[name] === (vars["--charts-font-family"] ?? "")) ?? "Page font";
    code.set(css(vars));
  }

  function apply(next: Vars): void {
    const stale = Object.keys(vars).filter((name) => !(name in next));
    for (const host of hosts) {
      for (const name of stale) host.style.removeProperty(name);
      for (const [name, value] of Object.entries(next)) host.style.setProperty(name, value);
    }
    vars = next;
    for (const chart of charts) chart.render();
    sync();
  }

  function set(name: string, value: string): void {
    const next = { ...vars };
    if (value) next[name] = value;
    else delete next[name];
    for (const input of form.querySelectorAll<HTMLInputElement>("[name=preset]")) input.checked = false;
    apply(next);
  }

  const presets = Object.entries(PRESETS).map(([name, preset], index) =>
    h(
      "label",
      { class: "presets__item" },
      h("input", { type: "radio", name: "preset", checked: index === 0, onchange: () => apply({ ...preset }) }),
      name,
      h(
        "span",
        { class: "presets__chips", "aria-hidden": "true" },
        ...[1, 2, 3, 4].map((n) => {
          const chip = h("span", { class: "presets__chip" });
          chip.style.background = preset[`--charts-series-${n}`] ?? ["#15c6e1", "#a473ee", "#2fcf8d", "#e9445c"][n - 1];
          return chip;
        }),
      ),
    ),
  );
  for (const [name, label] of SWATCHES) {
    color.set(
      name,
      h("input", {
        class: "swatch",
        type: "color",
        "aria-label": label,
        title: label,
        oninput: (event: Event) => set(name, (event.target as HTMLInputElement).value),
      }),
    );
  }
  line.addEventListener("input", () => set("--charts-line-width", `${line.value}px`));
  radius.addEventListener("input", () => set("--charts-bar-radius", `${radius.value}px`));
  font.addEventListener("change", () => set("--charts-font-family", FONTS[font.value]));

  form.append(
    h("div", { class: "group" }, h("p", { class: "group__label", id: "preset-label" }, "Start from"), h("div", { class: "presets", role: "radiogroup", "aria-labelledby": "preset-label" }, ...presets)),
    h("div", { class: "group" }, h("p", { class: "group__label" }, "Background, text, and the first four series"), h("div", { class: "swatches" }, ...color.values())),
    h(
      "div",
      { class: "group" },
      h("label", { class: "range", for: "line-width" }, "Line width", lineOut, line),
      h("label", { class: "range", for: "bar-radius" }, "Bar corners", radiusOut, radius),
    ),
    h("label", { class: "select" }, h("span", { class: "select__label" }, "Font"), font),
  );
  for (const chart of charts) chart.render();
  sync();
  // The page theme changes the defaults the controls show.
  new MutationObserver(() => {
    for (const chart of charts) chart.render();
    sync();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
