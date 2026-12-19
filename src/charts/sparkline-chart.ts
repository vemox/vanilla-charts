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

export class SparklineChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Sparkline", "sparkline", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [];
    let v = 50;
    for (let i = 0; i < 24; i++) {
      v = clamp(v + (Math.random() - 0.5) * 14, 10, 90);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override addData(): void {
    const data = this.data;

    const last = data[this.data.length - 1].y;
    const v = clamp(last + (Math.random() - 0.5) * 14, 10, 90);
    this.data.push({ x: this.nextX(), y: v });
    if (this.data.length > 30) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[2].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    if (data.length < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w,
      h = this.h - 4;
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const span = maxY - minY || 1;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      data.length,
      0,
      w,
      (i: number) => 2 + h - 4 - ((data[i].y - minY) / span) * (h * 0.62),
      h + 2,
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
    const w = this.w,
      h = this.h - 4;
    const col = PALETTE[2];
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const last = data[this.data.length - 1].y,
      first = data[0].y;
    const delta = last - first;
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = (i / (this.data.length - 1)) * w;
      const y = 2 + h - 4 - ((data[i].y - minY) / (maxY - minY || 1)) * (h * 0.62);
      pts.push({ x: x, y: y });
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, rgba(col.a, 0.35));
    grad.addColorStop(1, rgba(col.a, 0));
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, h + 2);
    ctx.lineTo(pts[0].x, h + 2);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = delta >= 0 ? this.theme.good : this.theme.bad;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, 18);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(this.short(last), 6, 4);
    ctx.fillStyle = delta >= 0 ? this.theme.good : this.theme.bad;
    ctx.font = this.textFont(700, 11);
    ctx.fillText(
      (delta >= 0 ? "\u2191" : "\u2193") +
        " " +
        Math.abs(Math.round((delta / (Math.abs(first) || 1)) * 100 || 0)) +
        "%",
      6,
      24,
    );
    if (this.hoverIdx >= 0) {
      const hp = pts[this.hoverIdx];
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
