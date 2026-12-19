import {
  type Bin,
  sumOf,
  binValues,
  ChartBase,
  PALETTE,
  rgba,
  bandLayout,
  hitColumn,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

import type { HistogramOptions } from "./histogram-chart.ts";

export class HistogramNormalChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: HistogramOptions) {
    super(container, "Histogram + Normal Fit", "histogramnormal", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.nameSeries(["Frequency", "Normal fit"], [0, 7]);
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 300 }, () => {
      const z = Math.sqrt(-2 * Math.log(Math.random() || 0.0001)) * Math.cos(2 * Math.PI * Math.random());
      return { value: 50 + z * 15 };
    });
  }

  /**
   * Expected count per bin at `t` (0–1 across the plot). The curve has the mean
   * and spread of the rows, or of the bins when the rows are already binned.
   */
  private normal(): ((t: number) => number) | null {
    const bars = this.bars();
    const total = sumOf(bars.map((bar) => bar.count));
    const mean = sumOf(bars.map((bar, i) => bar.count * (i + 0.5))) / total;
    const sigma = Math.sqrt(sumOf(bars.map((bar, i) => bar.count * (i + 0.5 - mean) ** 2)) / total);
    if (!(sigma > 0)) return null;
    const peak = total / (sigma * Math.sqrt(2 * Math.PI));
    return (t) => peak * Math.exp(-0.5 * ((t * bars.length - mean) / sigma) ** 2);
  }

  /** Raw `value` rows are binned (`options.bins`). Rows with a `count` are ready-made bins. */
  private bars(): Array<{ label: string; count: number }> {
    const rows = this.rows();
    if (typeof rows[0]?.count === "number")
      return rows.map((row) => ({ label: row.label, count: row.count }));
    return this.raw().map((bin) => ({
      label: `${this.edge(bin.low)}–${this.edge(bin.high)}`,
      count: bin.count,
    }));
  }

  private raw(): Bin[] {
    return binValues(
      this.data.map((row) => row.value),
      (this.options as HistogramOptions).bins,
    );
  }

  private edge(value: number): string {
    return this.short(+value.toPrecision(3));
  }

  /** Raw rows get the bin edges as ticks. Ready-made bins get their labels. */
  private drawEdges(x0: number, y: number, w: number): void {
    const bins = typeof this.rows()[0]?.count === "number" ? [] : this.raw();
    if (bins.length === 0)
      return this.drawXLabels(
        x0,
        y,
        w,
        this.bars().map((bar) => bar.label),
        "slot",
      );
    this.drawXLabels(
      x0,
      y,
      w,
      [...bins.map((bin) => this.edge(bin.low)), this.edge(bins[bins.length - 1].high)],
      "point",
    );
  }

  override hoverCount(): number {
    return this.bars().length;
  }

  override tooltipTitle(): string {
    return this.bars()[this.hoverIdx]?.label ?? "";
  }

  override tooltipRows(): TooltipRow[] {
    const bar = this.bars()[this.hoverIdx];
    return bar ? [{ label: `${this.fmt(bar.count)} rows`, color: PALETTE[0].a }] : [];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.bars();
    if (data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.count),
      1.25,
    );
    this.hoverIdx = hitColumn(
      this.mx,
      this.my,
      PAD.left,
      PAD.top + h,
      w,
      data.length,
      (i: number) => PAD.top + h - axis.at(data[i].count) * h,
      0.9,
      1,
    );
  }

  override render(): void {
    const data = this.bars();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.count),
      1.25,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, data.length, 0.9);
    const col = PALETTE[0];
    for (let i = 0; i < data.length; i++) {
      const bh = axis.at(data[i].count) * h;
      const bx = PAD.left + i * band.slot + (band.slot - band.size) / 2,
        by = PAD.top + h - bh;
      const hov = i === this.hoverIdx;
      const grad = ctx.createLinearGradient(0, by, 0, PAD.top + h);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, rgba(col.b, 0.7));
      ctx.globalAlpha = hov ? 1 : 0.9;
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, band.size, bh);
      ctx.globalAlpha = 1;
    }
    const col2 = PALETTE[7];
    const normal = this.normal();
    const pts = normal
      ? Array.from({ length: 61 }, (_, i) => ({
          x: PAD.left + (i / 60) * w,
          y: PAD.top + h - axis.inside(normal(i / 60)) * h,
        }))
      : [];
    ctx.beginPath();
    for (let p = 0; p < pts.length; p++) {
      p === 0 ? ctx.moveTo(pts[p].x, pts[p].y) : ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.strokeStyle = col2.a;
    ctx.lineWidth = this.lineWidth * 1.1;
    ctx.stroke();
    this.drawEdges(PAD.left, PAD.top + h, w);
  }
}
