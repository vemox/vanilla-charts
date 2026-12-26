import type { RegistryEntry } from "./types.ts";

/** Words that apply to every chart in a category. New registry rows inherit them. */
const CATEGORY_TERMS: Record<string, readonly string[]> = {
  "Time series": ["time series", "timeseries", "trend", "streaming", "real time", "realtime"],
  Comparison: ["comparison", "compare"],
  Composition: ["composition", "part to whole", "hierarchical"],
  Distribution: ["distribution", "statistical", "statistics"],
  Flow: ["flow", "relationship", "network", "hierarchical"],
  Radial: ["radial", "circular"],
  Widgets: ["kpi", "sparkline", "progress", "dashboard"],
};

/**
 * Extra words for charts that already exist. A new chart does not need an entry
 * here: title, key, category, aliases, tags, and summary are enough.
 */
const KEY_TERMS: Record<string, readonly string[]> = {
  line: ["large datasets", "multi-line"],
  area: ["large datasets"],
  smooth: ["spline", "large datasets"],
  stackedarea: ["large datasets"],
  scatter: ["large datasets"],
  candle: ["financial", "ohlc", "candlestick"],
  ohlcchart: ["financial", "ohlc"],
  pricevolume: ["financial", "volume"],
  sparkcandles: ["financial"],
  histogram: ["distribution"],
  cdfplot: ["ecdf"],
  treemap: ["hierarchical"],
  sunburst: ["hierarchical"],
  icicle: ["hierarchical"],
  dendrogram: ["hierarchical"],
  circlepack: ["hierarchical"],
  ganttchart: ["timeline", "schedule"],
  timelinechart: ["timeline", "events"],
};

/** Everything `searchCharts` looks through for one chart, in lower case. */
export function chartSearchText(entry: RegistryEntry): string {
  return [
    entry.key,
    entry.title,
    entry.className,
    entry.category,
    ...(entry.aliases ?? []),
    ...(entry.tags ?? []),
    entry.summary ?? "",
    ...(CATEGORY_TERMS[entry.category] ?? []),
    ...(KEY_TERMS[entry.key] ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

/** Every token must match. Ranking prefers the title, then the key. */
export function searchCharts(entries: readonly RegistryEntry[], query: string): RegistryEntry[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return entries.slice();
  const scored: { entry: RegistryEntry; score: number }[] = [];
  for (const entry of entries) {
    const text = chartSearchText(entry);
    const title = entry.title.toLowerCase();
    let score = 0;
    let matched = true;
    for (const token of tokens) {
      if (!text.includes(token)) {
        matched = false;
        break;
      }
      if (title.startsWith(token)) score += 8;
      else if (title.includes(token)) score += 5;
      else if (entry.key.includes(token)) score += 4;
      else score += 1;
    }
    if (matched) scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return scored.map((row) => row.entry);
}
