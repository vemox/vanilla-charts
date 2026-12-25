import { BY_NAME, GROUPS, SETTINGS } from "./settings.js";
import { allowed, clean, empty, isColor, type Style, type Vars } from "./state.js";

export type Mode = "system" | "attribute" | "dark" | "light";

export const MODES: readonly (readonly [Mode, string])[] = [
  ["system", "Follow the system"],
  ["attribute", "data-theme on <html>"],
  ["dark", "Dark only"],
  ["light", "Light only"],
];

export interface CssOptions {
  selector: string;
  mode: Mode;
  /** Headings such as "Lines" between the variables. */
  notes: boolean;
}

/** In the order of the studio, so related variables stand together. */
function lines(vars: Vars, notes: boolean, indent: string): string {
  const out: string[] = [];
  for (const group of GROUPS) {
    const own = SETTINGS.filter(({ name, group: id }) => id === group.id && name in vars);
    if (own.length === 0) continue;
    if (notes) out.push(`${out.length > 0 ? "\n" : ""}${indent}/* ${group.name} */`);
    for (const { name } of own) out.push(`${indent}--charts-${name}: ${vars[name]};`);
  }
  return out.join("\n");
}

/** Colors that are the same in both schemes need to be written once. */
function split(style: Style): { shared: Vars; dark: Vars; light: Vars } {
  const shared: Vars = { ...style.all };
  const dark = { ...style.dark };
  const light = { ...style.light };
  for (const name of Object.keys(dark)) {
    if (dark[name] !== light[name]) continue;
    shared[name] = dark[name];
    delete dark[name];
    delete light[name];
  }
  return { shared, dark, light };
}

export function toCss(style: Style, { selector, mode, notes }: CssOptions): string {
  const where = selector.trim() || ".charts";
  const rule = (at: string, vars: Vars, indent = "") =>
    Object.keys(vars).length > 0 ? `${indent}${at} {\n${lines(vars, notes, `${indent}  `)}\n${indent}}` : "";
  if (mode === "dark" || mode === "light") {
    const vars = { ...style.all, ...style[mode] };
    return rule(where, vars) || `/* Nothing is changed yet. */\n${where} {\n}`;
  }
  const { shared, dark, light } = split(style);
  const parts = [rule(where, shared)];
  for (const [scheme, vars] of [["dark", dark], ["light", light]] as const) {
    if (Object.keys(vars).length === 0) continue;
    if (mode === "attribute") {
      const each = where.split(",").map((one) => `[data-theme="${scheme}"] ${one.trim()}`);
      parts.push(rule(each.join(",\n"), vars));
    } else parts.push(`@media (prefers-color-scheme: ${scheme}) {\n${rule(where, vars, "  ")}\n}`);
  }
  return parts.filter(Boolean).join("\n\n") || `/* Nothing is changed yet. */\n${where} {\n}`;
}

/** How the page picks the theme that fills in what the CSS leaves open. */
export function toCode({ selector, mode }: CssOptions): string {
  const where = selector.split(",")[0].trim() || ".charts";
  const make = (theme: string) => `const chart = new LineChart(document.querySelector("${where}"), {
  theme: ${theme},
  data: rows,
});`;
  const head = `import { LineChart } from "@vemox/vanilla-charts";
import "@vemox/vanilla-charts/style.css";
import "./charts.css"; // the CSS from the other tab
`;
  if (mode === "dark" || mode === "light") return `${head}\n${make(`"${mode}"`)}`;
  if (mode === "system")
    return `${head}
const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => (dark.matches ? "dark" : "light");

${make("theme()")}

dark.addEventListener("change", () => chart.setTheme(theme()));`;
  return `${head}
const root = document.documentElement;
const theme = () => (root.dataset.theme === "light" ? "light" : "dark");

${make("theme()")}

// After your page changes data-theme:
chart.setTheme(theme());`;
}

export function toJson(style: Style): string {
  return JSON.stringify(style, null, 2);
}

export interface Import {
  style: Style;
  used: number;
  /** Variables that do not exist or have a value that is not allowed. */
  refused: string[];
}

/** Read CSS or the JSON of this page. Rules for a light or a dark scheme are told apart by their selector. */
export function fromText(text: string): Import {
  const source = text.trim();
  if (source.startsWith("{")) {
    const style = clean(JSON.parse(source));
    return { style, used: count(style), refused: [] };
  }
  const style = empty();
  style.name = "Imported style";
  const refused = new Set<string>();
  const plain = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const open: string[] = [];
  let used = 0;
  // A selector before `{`, the end of a block, or one declaration.
  for (const [, selector, end, name, value] of plain.matchAll(/([^{};]+)\{|(\})|--charts-([\w-]+)\s*:\s*([^;}]+)/g)) {
    if (selector !== undefined) open.push(selector.trim());
    else if (end) open.pop();
    else if (name) {
      const given = value.trim();
      if (!allowed(name, given)) {
        refused.add(`--charts-${name}`);
        continue;
      }
      used++;
      if (!isColor(name)) style.all[name] = given;
      else {
        const scope = open.join(" ");
        if (!/light/i.test(scope)) style.dark[name] = given;
        if (!/dark/i.test(scope)) style.light[name] = given;
      }
    }
  }
  return { style, used, refused: [...refused] };
}

const count = ({ all, dark, light }: Style) => new Set([...Object.keys(all), ...Object.keys(dark), ...Object.keys(light)]).size;

/** `--charts-line-width` */
export const property = (name: string): string => `--charts-${name}`;
export const known = (name: string): boolean => BY_NAME.has(name);
