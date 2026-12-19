import {
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  drawSmoothPath,
  hitEvenFill,
  maxOf,
  minOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class TrendStatCardChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stat Card", "statcard", { streamable: true, showStats: false, mini: true, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    let v = 1200;
    for (let i = 0; i < 20; i++) {
      v = clamp(v + (Math.random() - 0.45) * 120, 300, 3000);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override addData(): void {
    const data = this.data;

    const last = data[this.data.length - 1].y;
    const v = clamp(last + (Math.random() - 0.45) * 120, 300, 3000);
    this.data.push({ x: this.nextX(), y: v });
    if (this.data.length > 24) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.short(item.y), color: PALETTE[6].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    if (data.length < 2) {
      this.hoverIdx = -1;
      return;
    }
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const span = maxY - minY || 1;
    const H = this.h,
      W = this.w;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      data.length,
      0,
      W,
      (i: number) => H - ((data[i].y - minY) / span) * H * 0.7,
      H,
      8,
    );
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const last = data[this.data.length - 1].y,
      prev = data[0].y;
    const delta = ((last - prev) / (Math.abs(prev) || 1)) * 100;
    const up = delta >= 0;
    const col = up ? this.theme.good : this.theme.bad;
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = (i / (this.data.length - 1)) * this.w;
      const y = this.h - ((data[i].y - minY) / (maxY - minY || 1)) * this.h * 0.7;
      pts.push({ x: x, y: y });
    }
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, rgba(col, 0.22));
    grad.addColorStop(1, rgba(col, 0));
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, this.h);
    ctx.lineTo(pts[0].x, this.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = rgba(col, 0.55);
    ctx.lineWidth = this.lineWidth * 0.8;
    ctx.stroke();
    if (this.hoverIdx >= 0 && this.hoverIdx < pts.length) {
      const hp = pts[this.hoverIdx];
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = col;
      ctx.stroke();
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(600, 10);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (this.options.caption) ctx.fillText(this.cut(this.options.caption, this.w - 12, ctx.font), 6, 4);
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, 24);
    ctx.fillText(this.short(last), 6, 18);
    ctx.fillStyle = col;
    ctx.font = this.textFont(700, 12);
    ctx.fillText((up ? "\u2191" : "\u2193") + " " + Math.abs(Math.round(delta || 0)) + "%", 6, 44);
  }
}
