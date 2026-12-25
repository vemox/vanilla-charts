import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  fillBox,
  maxOf,
  minOf,
  rgba,
} from "../core.ts";

type Row = Record<string, any>;

export class SparklineTableChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Sparkline Table", "sparklinetable", { streamable: true, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    const labels = ["Revenue", "Users", "Churn", "Latency"];
    this.data = [];
    for (let i = 0; i < labels.length; i++) {
      const series = [];
      let v = Math.random() * 50 + 30;
      for (let k = 0; k < 14; k++) {
        v = clamp(v + (Math.random() - 0.5) * 10, 10, 90);
        series.push(v);
      }
      this.data.push({ label: labels[i], values: series });
    }
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++) {
      const s = data[i].values;
      const last = s[s.length - 1];
      s.push(clamp(last + (Math.random() - 0.5) * 10, 10, 90));
      if (s.length > 18) s.shift();
    }
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), values: Array.isArray(row.values) ? row.values : [] };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.values[item.values.length - 1]), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const rowH = this.h / this.data.length;
    this.hoverIdx = clamp(Math.floor(this.my / rowH), 0, this.data.length - 1);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const rowH = this.h / this.data.length;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const col = this.tone(d);
      const y = rowH * i;
      if (this.lit(i) > 0) {
        ctx.fillStyle = rgba(this.highlight, 0.4 * this.lit(i));
        fillBox(ctx, 0, y, this.w, rowH);
      }
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(500, 12);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.32 - 12, ctx.font), 8, y + rowH / 2);
      const sx = this.w * 0.32,
        sw = this.w * 0.68 - 72;
      if (i > 0) this.rule(0, y, this.w, y, this.theme.grid);
      const maxY = maxOf(d.values),
        minY = minOf(d.values);
      const pts: Point[] = [];
      for (let k = 0; k < d.values.length; k++) {
        const x = sx + (k / Math.max(1, d.values.length - 1)) * sw;
        const yy = y + rowH * 0.76 - ((d.values[k] - minY) / (maxY - minY || 1)) * (rowH * 0.52);
        pts.push({ x: x, y: yy });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.stroke();
      if (pts.length > 0) this.dot(pts[pts.length - 1].x, pts[pts.length - 1].y, this.pointRadius, col.a);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 13);
      ctx.textAlign = "right";
      ctx.fillText(this.short(d.values[d.values.length - 1]), this.w - 8, y + rowH / 2);
    }
  }
}
