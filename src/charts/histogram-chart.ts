import {
  type Bin,
  binValues,
  ChartBase,
  PALETTE,
  rgba,
  bandLayout,
  hitColumn,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export interface HistogramOptions extends ChartOptions {
  /** Number of bins for raw rows. Default: Sturges' rule, 5 to 40. */
  bins?: number;
}

export class HistogramChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: HistogramOptions) {
    super(container, "Histogram", "histogram", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 300 }, () => ({
      value: ((Math.random() + Math.random() + Math.random()) / 3) * 100,
    }));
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
      1.2,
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
      1.2,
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
    this.drawEdges(PAD.left, PAD.top + h, w);
  }
}
