import type { ChartOptions } from "../core.ts";
import { SeriesChart } from "../series-chart.ts";

type Row = Record<string, any>;

/** One or more series. Keeps spikes at a million rows. Rows: `{ label, values }`. */
export class LineChart extends SeriesChart {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Multi-Series Line", "line", { maxPts: 8, streamable: false, ...options });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 8; i++) {
      this.data.push({
        label: `P${i + 1}`,
        values: [150, 180, 90].map((top) => Math.round(top - Math.random() * 60)),
      });
    }
  }

  protected override count(): number {
    return Math.max(1, this.series.length);
  }

  /** Entry `s` of `values`. A row without `values` is one series from `y` or `value`. */
  protected override pick(row: Row | undefined, s: number): number {
    const v = row?.values ? row.values[s] : s === 0 ? (row?.y ?? row?.value) : NaN;
    return typeof v === "number" && Number.isFinite(v) ? v : NaN;
  }
}
