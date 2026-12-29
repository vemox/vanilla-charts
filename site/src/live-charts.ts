import { Engine, type ChartBase, type ThemeName } from "@vemox/vanilla-charts";

export const liveCharts = () => [...Engine.charts] as unknown as ChartBase[];

export function repaint(scheme: ThemeName): void {
  document.documentElement.classList.toggle("charts-repaint");
  for (const chart of liveCharts()) chart.setTheme(scheme);
}
