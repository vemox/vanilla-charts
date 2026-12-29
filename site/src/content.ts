import type { DocsContent } from "../docs-kit/docs.js";
import { currentAddress } from "./addresses.ts";
import { calls } from "./calls.ts";
import { facts } from "./facts.ts";
import { guides } from "./guides.ts";
import { itemPage } from "./item-page.ts";
import { items, mountThumbnail } from "./items.ts";
import { releases } from "./releases.ts";
import { speedBench } from "./live/speed.ts";
import { plugin } from "./studio/plugin.ts";

const usage = `import { LineChart } from "${__PACKAGE__}";
import "${__PACKAGE__}/style.css";

const chart = new LineChart(document.querySelector("#sales"), {
  title: "Sales",
  series: ["Online", "Store"],
  data: [
    { label: "Mon", values: [12, 18] },
    { label: "Tue", values: [14, 11] },
  ],
});

chart.appendData({ label: "Wed", values: [19, 16] });`;

export const content: DocsContent = {
  path: "charts",
  verb: "draws",
  noun: { one: "chart", many: "charts" },
  tagline: "canvas charts in plain JavaScript",
  items,
  featured: [
    "line",
    "candle",
    "heatmap",
    "donut",
    "sankey",
    "grouped-bar",
    "ridgeline",
    "node-graph",
    "treemap",
    "radar",
    "stream-graph",
    "violin-plot",
    "calendar-heatmap",
    "gauge",
    "sunburst",
    "scatter-plot",
  ],
  mount: mountThumbnail,
  page: itemPage,
  calls,
  guides,
  releases,
  facts,
  install: `npm install ${__PACKAGE__}`,
  claim: `${items.length} canvas charts in plain JavaScript. Pass rows, and every line and colour comes from your CSS.`,
  galleryTitle: "All of them, drawn live",
  usage: {
    title: "Use one",
    text: "Give it an element and rows. It fills the width it gets, and it reads the theme from CSS.",
    code: usage,
  },
  colourText:
    "One colour goes in. Light and dark values for text, lines, controls and chart series come out, checked for contrast and colour vision.",
  benchTitle: "From one thousand rows to one billion",
  bench: speedBench,
  sister: {
    title: "The sister library",
    text: "Vanilla UI has 300 components as plain functions. It has its own docs in the same design.",
  },
  plugin,
  legacy: currentAddress,
};
