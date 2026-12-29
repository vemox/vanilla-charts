import { build, slugOf, valueOf } from "../../docs-kit/studio/model.js";
import { TOKEN } from "../../docs-kit/studio/tokens.js";
import { SETTINGS } from "./settings.ts";
import { chartValues, NAMES, seriesOf } from "./part.ts";
import { ADAPTER } from "./palette.ts";
import type { Scheme, Scoped, ThemeState, Values } from "./types.ts";

const SCHEMES: Scheme[] = ["light", "dark"];

const lines = (values: Values, pad = "  ") =>
  Object.entries(values)
    .map(([name, value]) => `${pad}${name}: ${value};`)
    .join("\n");
const rule = (selector: string, values: Values, pad = "") =>
  Object.keys(values).length ? `${pad}${selector} {\n${lines(values, `${pad}  `)}\n${pad}}` : "";
const ordered = (values: Values): Values =>
  Object.fromEntries(SETTINGS.filter(({ name }) => name in values).map(({ name }) => [`--charts-${name}`, values[name]]));

function resolved(state: ThemeState): Scoped {
  const built = build(state);
  const values = chartValues(state, built);
  const out: Scoped = { all: {}, light: {}, dark: {} };
  for (const [name, source] of Object.entries(ADAPTER)) {
    if (!TOKEN.get(source).scheme) out.all[name.slice(9)] = valueOf(built, source);
    else for (const scheme of SCHEMES) out[scheme][name.slice(9)] = valueOf(built, source, scheme);
  }
  for (const scheme of SCHEMES) {
    seriesOf(values, scheme).forEach((colour, i) => {
      out[scheme][NAMES[i]] = colour;
    });
    Object.assign(out[scheme], values[scheme]);
  }
  Object.assign(out.all, values.all);
  return out;
}

export function toCss(state: ThemeState): string {
  const { all, light, dark } = resolved(state);
  const where = state.selector;
  const each = (prefix: string) =>
    where
      .split(",")
      .map((one) => (one.trim() === ":root" ? prefix.trim() : `${prefix}${one.trim()}`))
      .join(", ");
  const parts = [`/* ${state.name}, a theme for @vemox/vanilla-charts. Load it after the library styles. */`];
  if (state.mode === "light" || state.mode === "dark")
    parts.push(rule(where, ordered({ ...all, ...(state.mode === "dark" ? dark : light) })));
  else if (state.mode === "system")
    parts.push(rule(where, ordered({ ...all, ...light })), `@media (prefers-color-scheme: dark) {\n${rule(where, ordered(dark), "  ")}\n}`);
  else
    parts.push(
      rule(where, ordered(all)),
      rule(where === ":root" ? ':root, [data-theme="light"]' : each('[data-theme="light"] '), ordered(light)),
      rule(each('[data-theme="dark"] '), ordered(dark)),
    );
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

export function toSetup(state: ThemeState): string {
  const scheme =
    state.mode === "light" || state.mode === "dark"
      ? `"${state.mode}"`
      : state.mode === "system"
        ? 'matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"'
        : 'document.documentElement.dataset.theme === "dark" ? "dark" : "light"';
  return `import { Engine, LineChart } from "@vemox/vanilla-charts";\nimport "@vemox/vanilla-charts/style.css";\nimport "./${slugOf(state.name)}.css";\n\nconst scheme = () => ${scheme};\n\nnew LineChart(document.querySelector("#sales"), { theme: scheme(), data: rows });\n\nfunction repaint() {\n  document.documentElement.classList.toggle("charts-repaint");\n  for (const chart of Engine.charts) chart.setTheme(scheme());\n}\n`;
}

export const toJson = (state: ThemeState) => `${JSON.stringify({ name: state.name, ...resolved(state) }, null, 2)}\n`;
