import {
  type Bin,
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  barCorners,
  binEdges,
  binValues,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

export interface HistogramOptions extends ChartOptions {
  /** Number of bins for raw rows. Default: Sturges' rule, 5 to 40. */
  bins?: number;
}

/** How often values fall into each bin. Rows: `{ value }`. */
export class HistogramChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    return bar ? [{ label: `${this.fmt(bar.count)} rows`, color: PALETTE[0].a }] : [];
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
    const col = PALETTE[0];
    for (let i = 0; i < data.length; i++) {
      const bh = axis.at(data[i].count) * h;
      const bin = binEdges(w, data.length, i);
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = col.a;
      roundRect(ctx, PAD.left + bin.x, PAD.top + h - bh, bin.size, bh, barCorners(bin.size, bh, 2, "up"));
      if (bh > 0) ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.drawEdges(PAD.left, PAD.top + h, w);
  }
}
