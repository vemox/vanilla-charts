import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class StackedAreaChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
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
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right, this.data.length);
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
    const axis = this.valueScale(sums);
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const cum = data.map(() => 0);
    const count = this.series.length;
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const topPts: Point[] = [],
        botPts: Point[] = [];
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
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let p = 1; p < topPts.length; p++) ctx.lineTo(topPts[p].x, topPts[p].y);
      for (let q = botPts.length - 1; q >= 0; q--) ctx.lineTo(botPts[q].x, botPts[q].y);
      ctx.closePath();
      ctx.fillStyle = this.wash(col.a, 0.55);
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.beginPath();
      for (let p2 = 0; p2 < topPts.length; p2++) {
        p2 === 0 ? ctx.moveTo(topPts[p2].x, topPts[p2].y) : ctx.lineTo(topPts[p2].x, topPts[p2].y);
      }
      ctx.stroke();
    }
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
