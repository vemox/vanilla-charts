import { ChartBase, PALETTE, rgba, hitEvenFill, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class StackedAreaChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stacked Area Chart", "stackedarea", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 10; i++)
      this.data.push({
        x: i + 1,
        values: [10, 20, 15].map((base) => Math.round(Math.random() * 40 + base)),
      });
  }

  /** Stacking needs values of one sign. Negative and missing values count as zero. */
  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    return {
      ...base,
      values: this.series.map((_, i) => Math.max(0, Number(base.values[i]) || 0)),
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const sums = rows.map((d: Row) => d.values.reduce((a: number, b: number) => a + b, 0));
    const axis = this.valueScale(sums, 1.15);
    const base = PAD.top + h;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => base - axis.at(sums[i]) * h,
      base,
      8,
    );
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const sums = data.map((d: Row) => d.values.reduce((a: any, b: any) => a + b, 0));
    const axis = this.valueScale(sums, 1.15);
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const cum = data.map(() => 0);
    const count = this.series.length;
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const topPts = [],
        botPts = [];
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const base = cum[i];
        const val = data[i].values[s];
        const yTop = PAD.top + h - axis.at(base + val) * h;
        const yBot = PAD.top + h - axis.at(base) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        cum[i] = base + val;
      }
      const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
      grad.addColorStop(0, rgba(col.a, 0.75));
      grad.addColorStop(1, rgba(col.a, 0.25));
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let p = 1; p < topPts.length; p++) ctx.lineTo(topPts[p].x, topPts[p].y);
      for (let q = botPts.length - 1; q >= 0; q--) ctx.lineTo(botPts[q].x, botPts[q].y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let p2 = 0; p2 < topPts.length; p2++) {
        p2 === 0 ? ctx.moveTo(topPts[p2].x, topPts[p2].y) : ctx.lineTo(topPts[p2].x, topPts[p2].y);
      }
      ctx.stroke();
    }
    if (this.hoverIdx >= 0) {
      const x2 = PAD.left + (this.hoverIdx / (this.data.length - 1)) * w;
      ctx.strokeStyle = this.theme.hairline;
      ctx.beginPath();
      ctx.moveTo(x2, PAD.top);
      ctx.lineTo(x2, PAD.top + h);
      ctx.stroke();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
