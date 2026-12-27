import { items } from "./items.ts";
import benchmark from "./data/benchmark.json";

const machine = benchmark.machine.replace(/ on a /, ", ");

export const facts = [
  { label: "Chart types", value: String(items.length), source: "entries in CHART_REGISTRY" },
  { label: "Runtime dependencies", value: String(__DEPENDENCIES__), source: "dependencies in package.json" },
  {
    label: "One line chart",
    value: __LINE_CHART_SIZE__,
    source: `gzipped with the core, measured when this page was built from ${__VERSION__}`,
  },
  {
    label: "First draw, 1 million rows",
    value: `${Math.round(benchmark.results["Line-1000000"].first)} ms`,
    source: `site/src/data/benchmark.json: ${machine}`,
  },
  {
    label: "First draw, 100 million values",
    value: `${Math.round(benchmark.results["Line, arrays-100000000"].first)} ms`,
    source: "same benchmark, passed as arrays",
  },
];
