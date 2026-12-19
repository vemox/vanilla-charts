import {
  sumOf,
  ChartBase,
  PALETTE,
  fillStackedColumn,
  bandLayout,
  hitColumn,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class PercentStackedBarChart extends ChartBase<Row> {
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
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values[i])} (${Math.round((item.values[i] / (item.total || 1)) * 100)}%)`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    this.hoverIdx = hitColumn(
      this.mx,
      this.my,
      PAD.left,
      PAD.top + h,
      w,
      data.length,
      (i: number) => {
        let total = 0;
        const vals = data[i].values || [];
        for (let t = 0; t < vals.length; t++) if (vals[t] > 0) total += vals[t];
        return total > 0 ? PAD.top : NaN;
      },
      0.72,
    );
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
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      let total = 0;
      for (let t = 0; t < d.values.length; t++) if (d.values[t] > 0) total += d.values[t];
      if (!(total > 0)) continue;
      const bx = PAD.left + i * slotBand.slot + (slotBand.slot - barW) / 2;
      const pieces = [];
      for (let s = 0; s < d.values.length; s++) {
        const col = PALETTE[s % PALETTE.length];
        pieces.push({ size: (Math.max(0, d.values[s]) / total) * h, fillStyle: col.a });
      }
      ctx.globalAlpha = hov ? 1 : 0.92;
      fillStackedColumn(ctx, bx, PAD.top + h, barW, pieces, this.barRadius);
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
