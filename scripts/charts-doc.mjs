/** Write docs/charts.md from the registry and from the rows of each sample chart. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FakeElement } from "../test/dom.mjs";

const { CHART_CATEGORIES, CHART_REGISTRY } = await import("../src/index.ts");
const path = fileURLToPath(new URL("../docs/charts.md", import.meta.url));

/** What the sample row does not show. */
const NOTES = {
  area: "`value` works in place of `y`.",
  line: "A row with `y` or `value` and no `values` is one series.",
  stacked: "Negative values stack down from zero.",
  gauge: "Each row is an arc. `max` sets the full circle, `caption` the text in the center.",
  bubble: "`group` is optional. Bubble area follows `size`.",
  scatter: "`group` and `label` are optional.",
  candle: "`label`, `x`, or a `Date` in `x` puts labels on the axis.",
  ohlcchart: "`label`, `x`, or a `Date` in `x` puts labels on the axis.",
  heikinashi: "`label`, `x`, or a `Date` in `x` puts labels on the axis.",
  pricevolume: "The same rows as candles, with `volume`.",
  kpi: "`figures` replaces the three numbers above the trend.",
  nodegraph: "A row with `source` and `target` is a link. A row with `id` describes a node and is optional.",
  bullet: "`max` is optional. `target` too.",
  waterfall: "`value` is a change. `total: true` draws a full bar, with its own `value` or the running sum.",
  boxplot: "Or ready-made `min`, `q1`, `median`, `q3`, `max`.",
  histogram: "Raw rows are binned (`bins`). Rows with `label` and `count` are ready-made bins.",
  histogramnormal: "Raw rows are binned (`bins`). Rows with `label` and `count` are ready-made bins.",
  density: "Or a ready-made curve as `x` and `y`.",
  cdfplot: "Or a ready-made curve as `x` and `cum` in percent.",
  ridgeline: "Or a ready-made `curve` per row.",
  marimekko: "`width` replaces the row total as column width.",
  calendarheatmap: "Or `week` and `day` from 0. `date` may be a `Date`.",
  ganttchart: "`start` and `end` may be numbers, `Date` objects, or ISO dates.",
  timelinechart: "Or a number in `t`.",
  treediagram: "Or nested `children`.",
  sunburst: "Or nested `children`. Any depth.",
  circulartreemap: "Or `id` and `parent`. Two levels.",
  dendrogram: "`height` is where a cluster joins. Without it the joins are evenly spaced.",
  icicle: "A parent is as wide as its children.",
  controlchart: "`mean`, `sigma`, and `limits` (default 3) fix the lines.",
  renko: "`c`, `y`, and `value` work in place of `price`. `brickSize` sets the brick.",
  kagi: "`c`, `y`, and `value` work in place of `price`. `reversal` sets the turn.",
  pointfigure: "`c`, `y`, and `value` work in place of `price`. `boxSize` and `reversal` set the boxes.",
  volumeprofile: "`price` and `volume` are enough. `bins` and `valueArea` are options.",
  errorbar: "Or `value` and `error`.",
  winloss: "Or `value`: above zero is a win.",
  scattermatrix: "Every numeric field, up to six. `columns` picks them.",
  correlogram: "Every numeric field.",
  parallel: "`categories` names the axes.",
  radar: "`categories` names the axes.",
  bumpchart: "Rank 1 is at the top. `categories` names the periods.",
  bumparea: "`categories` names the periods.",
  alluvial: "`stage` 0 links the first two columns, 1 the next two.",
  cohortretention: "`value` is a share of `max` (default 100).",
  venn: "`ab` is the overlap. `series` names the sets.",
  euler: "`ab` is the overlap. Areas follow the values.",
  contourplot: "`weight` counts a row more than once.",
  statuslist: "`ok`, `fail`, or any other word for a warning.",
  smallmultiples: "Each panel has its own scale.",
};

let state = 20261219;
Math.random = () => (state = (state * 16807) % 2147483647) / 2147483647;

function show(value) {
  if (typeof value === "number") return String(+value.toFixed(1));
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value))
    return `[${value.slice(0, 4).map(show).join(", ")}${value.length > 4 ? ", …" : ""}]`;
  if (value && typeof value === "object") {
    return `{ ${Object.entries(value)
      .map(([key, item]) => `${key}: ${show(item)}`)
      .join(", ")} }`;
  }
  return String(value);
}

/** What a click in the legend selects. */
function legendOf(chart) {
  const names = chart.pickNames();
  if (names.length < 2) return "";
  if (chart.picks === "rows") return "Rows";
  if (["bubble", "scatter", "nodegraph", "circulartreemap"].includes(chart.key)) return "Groups";
  return names[0] === "Series 1" ? "Series" : names.join(", ");
}

/** One row per set of fields, at most two, and the legend. */
function lookAt(entry) {
  const chart = new entry.Ctor(new FakeElement("div"), { sample: true });
  const shapes = new Map(chart.data.map((row) => [Object.keys(row).join(), row]));
  const legend = legendOf(chart);
  chart.destroy();
  return { rows: [...shapes.values()].slice(-2).map((row) => `\`${show(row)}\``), legend };
}

const lines = [
  "# Charts and their rows",
  "",
  `All ${CHART_REGISTRY.length} charts with one example row each. Pass an array of such rows as \`data\` or to \`setData\`.`,
  "",
  "Every row may also have:",
  "",
  "- `label`: the name on the axis, in the tooltip, and in the legend. `category` and `name` work too. Without one, `x` is shown, then the row number.",
  "- `color`: any CSS color except `var()`, for charts that draw one mark per row.",
  "",
  "The last column says what you can click in the legend. See [Legend](guide.md#legend).",
  "",
  "Rows are drawn in the order you pass them, evenly spaced along the axis. Scatter, bubble, and the other charts with two value axes place `x` by its number.",
  "",
  "This file is generated with `npm run docs`.",
  "",
];
for (const category of CHART_CATEGORIES) {
  lines.push(`## ${category}`, "", "| Chart | Class | Row | Legend |", "|---|---|---|---|");
  for (const entry of CHART_REGISTRY.filter((item) => item.category === category)) {
    const note = NOTES[entry.key] ? ` ${NOTES[entry.key]}` : "";
    const { rows, legend } = lookAt(entry);
    lines.push(`| ${entry.title} | \`${entry.className}\` | ${rows.join(" and ")}.${note} | ${legend} |`);
  }
  lines.push("");
}
lines.push(
  "## Not included",
  "",
  "- **Maps.** A map needs shapes, a projection, and a hit test for polygons. A scatter of longitude and latitude is not a map.",
  "- **3D.** The library draws on Canvas 2D.",
  "- **Zoom on every chart.** `zoom` works where rows have an order along x. For the others, slice the rows.",
  "- **Statistics beyond the basics.** Histogram, density, box plot, control limits, and regression are computed from raw rows. For other models, compute the points and pass them to a line or scatter chart.",
  "",
);
const text = lines.join("\n");
if (readFileSync(path, "utf8") !== text) writeFileSync(path, text);
console.log(`docs/charts.md: ${CHART_REGISTRY.length} charts, ${text.length} characters`);
