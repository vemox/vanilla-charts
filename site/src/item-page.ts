import type { ChartBase, ChartDatum, ChartOptions } from "@vemox/vanilla-charts";
import guide from "../../docs/guide.md?raw";
import rowsDoc from "../../docs/charts.md?raw";
import type { Example, ItemPage, OptionRow, Values } from "../docs-kit/docs.js";
import { h } from "../docs-kit/dom.js";
import { theme } from "../docs-kit/theme.js";
import { chartHost, fileOf, items, type ChartItem } from "./items.ts";
import { inline } from "./markdown.ts";
import { SETTINGS } from "./studio/settings.ts";

const LISTED_ROWS = 4;

const TYPES: Record<string, string> = {
  data: "object[]",
  title: "string",
  description: "string",
  header: "boolean",
  series: "string[]",
  categories: "string[]",
  columns: "string[]",
  xDomain: "[number, number]",
  yDomain: "[number, number]",
  max: "number",
  format: "(value) => string",
  tooltip: "(row, index) => object",
  caption: "string",
  theme: '"dark" | "light" | object',
  padding: "object",
  showStats: "boolean",
  fontFamily: "string",
  fontSize: "number",
  maxDpr: "number",
  animation: "boolean | object",
  zoom: "boolean | object",
  onZoom: "(view) => void",
  seriesInteraction: "boolean | object",
  onSelect: "(selection) => void",
  arrays: "object",
  sample: "boolean",
  onError: "(error) => void",
};

const THEMED = new Set([
  "background",
  "foreground",
  "muted-color",
  "primary",
  "grid-color",
  "axis-color",
  "good",
  "bad",
  "series-1",
  "series-2",
  "series-3",
  "line-width",
  "bar-radius",
  "point-radius",
  "gap",
  "font-family",
  "font-size",
  "plot-height",
]);

const rowTexts = new Map([...rowsDoc.matchAll(/^\| [^|]+ \| `(\w+)` \| (.+?) \|/gm)].map(([, className, text]) => [className, text]));

const optionsPart = guide.slice(guide.indexOf("## Options"), guide.indexOf("A few charts have options"));
const sharedOptions = (): OptionRow[] =>
  [...optionsPart.matchAll(/^\| (`.+?`) \| (.+?) \| (.+?) \|$/gm)].flatMap(([, names, def, text]) =>
    names.split(", ").map((quoted) => {
      const name = quoted.replaceAll("`", "");
      return { name, def: def.replaceAll("`", ""), text: inline(text), type: TYPES[name] ?? "" };
    }),
  );

const method = (name: string, type: string, text: string): OptionRow => ({ name, type, text: inline(text) });

const methods = (zooms: boolean, legend: boolean, arrays: boolean): OptionRow[] => [
  method("setData(rows, { copy? })", "void", "Replace the rows. `copy: true` keeps a copy instead of your array."),
  method("appendData(rows, options?)", "{ accepted, dropped }", "Queue rows. They are applied in the next frame."),
  method("flushPending()", "number", "Apply the queue now and return how many rows it held."),
  method("update()", "void", "Draw again after rows were edited in place."),
  method("bumpData()", "void", "Call before `update()` after an edit in more than 5,000 rows."),
  method("clear()", "void", "Remove all rows, also the queued ones."),
  method("setTheme(theme)", "void", "`\"dark\"`, `\"light\"`, or an object with theme colors."),
  method("restyle()", "void", "Read the CSS variables again."),
  method("resize()", "void", "Measure the element again."),
  method("clearHover()", "void", "Remove the crosshair and the tooltip, as when the pointer leaves the chart."),
  ...(arrays
    ? [
        method("setArrays(arrays)", "void", "Draw a long series from number arrays: `{ y }`, `{ index, read }` or `{ count, read }`. `appendData` is not available then."),
        method("indexed", "Promise<boolean>", "Resolves `true` once every series has its exact index, `false` if the rows were replaced first or could not be read."),
      ]
    : []),
  method("replay()", "void", "Let the chart enter once more."),
  ...(zooms
    ? [method("zoomTo(from, to)", "void", "Show these rows, by index. Needs the `zoom` option."), method("resetZoom()", "void", "Show all rows.")]
    : []),
  ...(legend
    ? [
        method("select(entry)", "void", "Select a legend entry by name or place. `null` shows all again."),
        method("setSeriesInteraction(options)", "void", "Change what a click in the legend does."),
      ]
    : []),
  method("destroy()", "void", "Remove the chart and release everything."),
];

const isPublic = ([key]: [string, unknown]) => !key.startsWith("_");

function literal(value: unknown): string {
  if (typeof value === "number") return String(Number(value.toFixed(1)));
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.slice(0, 6).map(literal).join(", ")}${value.length > 6 ? ", …" : ""}]`;
  if (value && typeof value === "object") {
    const fields = Object.entries(value)
      .filter(isPublic)
      .map(([key, one]) => `${key}: ${literal(one)}`);
    return `{ ${fields.join(", ")} }`;
  }
  return String(value);
}

interface Probe {
  rows: ChartDatum[];
  zooms: boolean;
  legend: boolean;
  arrays: boolean;
}

const probes = new Map<string, Probe>();

function probe(item: ChartItem): Probe {
  const known = probes.get(item.id);
  if (known) return known;
  const el = h("div", { style: { position: "absolute", visibility: "hidden", width: "400px" } });
  document.body.append(el);
  const chart = new item.entry.Ctor(el, { sample: true, animation: false }) as unknown as ChartBase & { zooms?: string };
  const found: Probe = {
    rows: chart.data.map((row) => Object.fromEntries(Object.entries(row).filter(isPublic)) as ChartDatum),
    zooms: chart.zooms !== undefined && chart.zooms !== "none",
    legend: Boolean(el.querySelector("button.cc-legend-item, .cc-key")),
    arrays: "setArrays" in chart,
  };
  chart.destroy();
  el.remove();
  probes.set(item.id, found);
  return found;
}

export function itemPage(item: ChartItem): ItemPage {
  const { rows, zooms, legend, arrays } = probe(item);
  const start = { title: item.title };

  const code = (values: Values): string => {
    const options = Object.entries({ ...start, ...values })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`);
    const listed = rows.slice(0, LISTED_ROWS).map((row) => `    ${literal(row)},`);
    const rest = rows.length > LISTED_ROWS ? [`    // ${rows.length - LISTED_ROWS} more rows`] : [];
    return [`const chart = new ${item.name}(element, {`, ...options, "  data: [", ...listed, ...rest, "  ],", "});"].join("\n");
  };

  const draw = (parent: HTMLElement, values: ChartOptions, height?: string) => {
    const el = chartHost(parent, height);
    const chart = new item.entry.Ctor(el, { theme: theme.scheme, ...start, ...values, data: rows });
    return () => {
      chart.destroy();
      el.remove();
    };
  };

  const withOptions = (title: string, text: string, options: ChartOptions): Example => ({
    title,
    text,
    code: code(options as Values),
    render: (parent) => draw(parent, options, "15rem"),
  });

  const withCss = (title: string, text: string, variables: Record<string, string>): Example => ({
    title,
    text,
    code: [".chart {", ...Object.entries(variables).map(([name, value]) => `  ${name}: ${value};`), "}"].join("\n"),
    render(parent) {
      for (const [name, value] of Object.entries(variables)) parent.style.setProperty(name, value);
      return draw(parent, {}, "15rem");
    },
  });

  return {
    knobs: [
      { name: "title", kind: "text", value: item.title },
      { name: "header", kind: "boolean", value: true },
      { name: "showStats", kind: "boolean", value: false },
      { name: "animation", kind: "boolean", value: true },
      ...(zooms ? [{ name: "zoom", kind: "boolean" as const, value: false }] : []),
      ...(legend ? [{ name: "seriesInteraction", kind: "boolean" as const, value: true }] : []),
    ],
    code,
    render: (parent, values) => draw(parent, values as ChartOptions),
    install: [
      {
        label: "This chart only",
        code: `import { ${item.name} } from "${__PACKAGE__}/charts/${fileOf(item.entry)}";\nimport "${__PACKAGE__}/style.css";`,
      },
      { label: "The whole library", code: `import { ${item.name} } from "${__PACKAGE__}";\nimport "${__PACKAGE__}/style.css";` },
    ],
    usage: {
      code: [
        "const rows = [",
        ...rows.slice(0, 3).map((row) => `  ${literal(row)},`),
        "];",
        "",
        `const chart = new ${item.name}(document.querySelector("#chart"), { data: rows });`,
        "",
        "chart.setData(nextRows);",
        "chart.destroy();",
      ].join("\n"),
    },
    variants: [
      ...(zooms ? [withOptions("With zoom", "Drag over a part of the chart, or use the strip below it.", { zoom: true })] : []),
      withOptions("With statistics", "Count, average and maximum below the plot.", { showStats: true }),
      withCss("Styled from CSS", "The canvas reads these variables from any parent element.", {
        "--charts-line-width": "2.5",
        "--charts-bar-radius": "0",
        "--charts-grid-dash": "2 4",
        "--charts-series-1": "var(--charts-series-3)",
      }),
    ],
    api: [
      { title: "Rows", rows: [{ name: "data", type: "object[]", text: inline(rowTexts.get(item.name) ?? "") }] },
      { title: "Options of every chart", rows: sharedOptions() },
      { title: "Methods", rows: methods(zooms, legend, arrays) },
    ],
    tokens: () =>
      SETTINGS.filter(({ name }) => THEMED.has(name)).map(({ name, note, label }) => ({ name: `--charts-${name}`, text: note || label })),
    themingText:
      "The canvas and the card read CSS variables from the nearest parent that sets them. On this site they point at the shared theme.",
    a11y: {
      text: "The canvas has the title as its accessible name and the description after it. Rows can be read one by one from the keyboard, with the same text as the tooltip.",
      keys: [
        ["Tab", "Move to the chart"],
        ["Arrow keys", "Read the next or the previous row"],
        ["Escape", "Close the tooltip"],
        ...(legend ? [["Enter / Space on a legend entry", "Bring that series to the front"] as [string, string]] : []),
      ],
    },
    related: items.filter((one) => one.group === item.group && one !== item).slice(0, 5),
  };
}
