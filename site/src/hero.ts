import { StackedAreaChart } from "@vemox/vanilla-charts";
import { h } from "../docs-kit/dom.js";
import { theme } from "../docs-kit/theme.js";
import { chartHost } from "./items.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PRODUCT = [18, 22, 21, 28, 34, 33, 41, 46, 44, 52, 49, 58];
const SERVICES = [12, 14, 16, 15, 18, 22, 21, 24, 27, 26, 30, 32];
const SUPPORT = [8, 9, 8, 11, 10, 12, 13, 12, 14, 16, 15, 17];

/** The landing specimen. A stacked year, not the six-point line. */
export function spotlight() {
  const plot = h("div", { class: "hero-plot dk-specimen" });
  const chart = new StackedAreaChart(chartHost(plot, "24rem"), {
    theme: theme.scheme,
    header: false,
    title: "A year, three series",
    series: ["Product", "Services", "Support"],
    data: MONTHS.map((label, i) => ({ label, x: i + 1, values: [PRODUCT[i], SERVICES[i], SUPPORT[i]] })),
  });
  return {
    node: h("div", { class: "hero-chart" }, plot),
    destroy() {
      chart.destroy();
    },
  };
}
