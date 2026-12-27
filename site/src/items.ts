import { CHART_REGISTRY, type RegistryEntry } from "@vemox/vanilla-charts";
import type { Clean, Item } from "../docs-kit/docs.js";
import { h } from "../docs-kit/dom.js";
import { theme } from "../docs-kit/theme.js";

export interface ChartItem extends Item {
  key: string;
  entry: RegistryEntry;
}

export const fileOf = (entry: RegistryEntry) => entry.file.replace(/^charts\/|\.js$/g, "");
const idOf = (entry: RegistryEntry) => fileOf(entry).replace(/-chart$/, "");

export const items: ChartItem[] = CHART_REGISTRY.map((entry) => ({
  id: idOf(entry),
  key: entry.key,
  name: entry.className,
  title: entry.title,
  group: entry.category,
  summary: entry.summary ?? "",
  keywords: [entry.className, ...(entry.aliases ?? []), ...(entry.tags ?? [])],
  href: `#/charts/${idOf(entry)}`,
  entry,
}));

export function chartHost(parent: HTMLElement, height?: string): HTMLElement {
  const el = h("div", { class: "chart-host" });
  if (height) el.style.setProperty("--charts-plot-height", height);
  parent.append(el);
  return el;
}

export function mountThumbnail(item: ChartItem, parent: HTMLElement): Clean {
  const el = chartHost(parent, "9.5rem");
  const chart = new item.entry.Ctor(el, {
    theme: theme.scheme,
    sample: true,
    header: false,
    seriesInteraction: false,
    padding: { top: 8, right: 8, bottom: 22, left: 34 },
  });
  return () => {
    chart.destroy();
    el.remove();
  };
}
