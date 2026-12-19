import {
  ChartBase,
  clamp,
  rgba,
  drawSmoothPath,
  maxOf,
  minOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SparklineTableChart extends ChartBase<Row> {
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
      const hov = i === this.hoverIdx;
      const col = this.tone(d);
      const y = rowH * i;
      if (hov) {
        ctx.fillStyle = rgba(this.highlight, 0.4);
        ctx.fillRect(0, y, this.w, rowH);
      }
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(600, 11);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(this.cut(d.label, this.w * 0.4 - 12, ctx.font), 8, y + rowH / 2);
      const sx = this.w * 0.42,
        sw = this.w * 0.36;
      const maxY = maxOf(d.values),
        minY = minOf(d.values);
      const pts = [];
      for (let k = 0; k < d.values.length; k++) {
        const x = sx + (k / Math.max(1, d.values.length - 1)) * sw;
        const yy = y + rowH * 0.82 - ((d.values[k] - minY) / (maxY - minY || 1)) * (rowH * 0.55);
        pts.push({ x: x, y: yy });
      }
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth * 0.75;
      ctx.stroke();
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 12);
      ctx.textAlign = "right";
      ctx.fillText(this.short(d.values[d.values.length - 1]), this.w - 8, y + rowH / 2);
    }
  }
}
