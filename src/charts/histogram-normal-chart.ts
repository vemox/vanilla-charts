import {
  type Bin,
  ChartBase,
  type Entrance,
  PALETTE,
  type TooltipRow,
  barCorners,
  binEdges,
  binValues,
  roundRect,
  slotAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

import type { HistogramOptions } from "./histogram-chart.ts";

/** A histogram against the normal curve. Rows: `{ value }`. */
export class HistogramNormalChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: HistogramOptions) {
    super(container, "Histogram + Normal Fit", "histogramnormal", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.nameSeries(["Frequency", "Normal fit"], [0, 4]);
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
    const { bins } = this.options as HistogramOptions;
    const rows = this.rows();
    return this.derived(rows, `${bins}`, () =>
      binValues(
        rows.map((row) => row.value),
        bins,
      ),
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
    return bar && !this.hides(0) ? [{ label: `${this.fmt(bar.count)} rows`, color: PALETTE[0].a }] : [];
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.bars().length);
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
    const axis = this.valueScale(data.map((d: Row) => d.count));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const barColor = this.pale(PALETTE[0].a, 0);
    for (let i = 0; i < data.length; i++) {
      const bh = axis.at(data[i].count) * h;
      const bin = binEdges(w, data.length, i);
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = barColor;
      roundRect(ctx, PAD.left + bin.x, PAD.top + h - bh, bin.size, bh, barCorners(bin.size, bh, 2, "up"));
      if (bh > 0 && this.strength(0) > 0) ctx.fill();
      ctx.globalAlpha = 1;
    }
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
    ctx.strokeStyle = this.pale(PALETTE[4].a, 1);
    ctx.lineWidth = this.lineWidth;
    if (this.strength(1) > 0) ctx.stroke();
    this.drawEdges(PAD.left, PAD.top + h, w);
  }
}
