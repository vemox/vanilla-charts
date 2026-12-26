import { type ChartOptions, clamp } from "../core.ts";
import { SeriesChart } from "../series-chart.ts";

type Row = Record<string, any>;

/** One series with its volume under the line. Rows: `{ x, y }`. */
export class AreaChart extends SeriesChart {
  protected override smooth = true;
  protected override filled = true;

  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Area Chart", "area", { maxPts: 31, ...options });
    this.nameSeries([], [0]);
    this.start();
  }

  override initData(): void {
    let v = 20;
    for (let i = 0; i < this.maxPts; i++) {
      v = clamp(v + (Math.random() - 0.45) * 12, 4, 55);
      this.data.push({ x: i + 1, y: v });
    }
    this.updateStats();
  }

  override addData(): void {
    const last = this.data.length > 0 ? this.data[this.data.length - 1].y : 25;
    this.data.push({ x: this.nextX(), y: clamp(last + (Math.random() - 0.45) * 12, 4, 55) });
    if (this.data.length > this.maxPts) this.data.shift();
    this.bumpData();
  }

  protected override count(): number {
    return 1;
  }

  /** `y`, or `value` when a row has no `y`. */
  protected override pick(row: Row | undefined): number {
    const y = row?.y ?? row?.value;
    return typeof y === "number" && Number.isFinite(y) ? y : NaN;
  }
}
