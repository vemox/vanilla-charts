import { type ChartBase, type RegistryEntry } from "@vemox/vanilla-charts";
import { currentTheme } from "./theme.js";

export function mountChart(entry: RegistryEntry, host: HTMLElement): ChartBase {
  return new entry.Ctor(host, { theme: currentTheme(), sample: true }) as unknown as ChartBase;
}

/** New sample rows in the same chart. */
export function shuffle(chart: ChartBase): void {
  chart.sample();
}
