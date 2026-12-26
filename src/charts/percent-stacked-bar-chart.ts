import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  bandLayout,
  fillStackedColumn,
  slotAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Parts of a whole, every bar at 100%. Rows: `{ label, values }`. */
export class PercentStackedBarChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "100% Stacked Bar", "pctstackedbar", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"].map((label) => ({
      label,
      values: [0, 1, 2].map(() => Math.round(Math.random() * 40 + 10)),
    }));
  }

  /** Values as shares of the row total. Negative values count as zero. */
  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    const values = this.series.map((_, i) => Math.max(0, Number(base.values[i]) || 0));
    return { ...base, values, total: sumOf(values) };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const share = (value: number) => Math.round((value / (item.total || 1)) * 100);
    return this.valueRows(item.values, (value) => `${this.fmt(value)} (${share(value)}%)`);
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    this.drawGrid(PAD.left, PAD.top, w, h);
    this.drawYLabels(PAD.left, PAD.top, h, 100, 5, "", "%");
    const slotBand = bandLayout(w, this.data.length, 0.72);
    const barW = slotBand.size;
    const colors = this.series.map((_, s) => this.pale(PALETTE[s % PALETTE.length].a, s));
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];

      let total = 0;
      for (let t = 0; t < d.values.length; t++) if (d.values[t] > 0) total += d.values[t];
      if (!(total > 0)) continue;
      const bx = PAD.left + i * slotBand.slot + (slotBand.slot - barW) / 2;
      const pieces = [];
      for (let s = 0; s < d.values.length; s++) {
        pieces.push({
          size: (Math.max(0, d.values[s]) / total) * h * this.growth * this.presence(s),
          fillStyle: colors[s],
        });
      }
      ctx.globalAlpha = this.focus(i);
      fillStackedColumn(ctx, bx, PAD.top + h, barW, pieces, this.barRadius);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
