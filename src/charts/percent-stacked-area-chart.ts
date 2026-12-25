import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  pointAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

export class PercentStackedAreaChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "100% Stacked Area", "pctstackedarea", {
      streamable: false,
      showStats: false,
      ...options,
    });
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
    this.drawGrid(PAD.left, PAD.top, w, h);
    this.drawYLabels(PAD.left, PAD.top, h, 100, 5, "", "%");
    this.openWipe({ x: PAD.left, w });
    const cum = data.map(() => 0);
    const count = this.series.length;
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const topPts: Point[] = [],
        botPts: Point[] = [];
      for (let i = 0; i < this.data.length; i++) {
        const total = data[i].total || 1;
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const base = cum[i];
        const fracVal = (data[i].values[s] / total) * 100;
        const yTop = PAD.top + h - ((base + fracVal) / 100) * h;
        const yBot = PAD.top + h - (base / 100) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        cum[i] = base + fracVal;
      }
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let p = 1; p < topPts.length; p++) ctx.lineTo(topPts[p].x, topPts[p].y);
      for (let q = botPts.length - 1; q >= 0; q--) ctx.lineTo(botPts[q].x, botPts[q].y);
      ctx.closePath();
      ctx.fillStyle = col.a;
      ctx.fill();
      if (s === count - 1) continue;
      ctx.strokeStyle = this.theme.marker;
      ctx.lineWidth = Math.max(0.01, this.css.gap / 2);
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
