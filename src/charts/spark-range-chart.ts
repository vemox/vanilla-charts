import {
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  drawSmoothPath,
  nearestSmoothSeries,
  maxOf,
  minOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SparkRangeChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Range", "sparkrange", {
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
    for (let i = 0; i < 20; i++) {
      v = clamp(v + (Math.random() - 0.5) * 10, 20, 80);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override addData(): void {
    const data = this.data;

    const last = data[this.data.length - 1].y;
    const v = clamp(last + (Math.random() - 0.5) * 10, 20, 80);
    this.data.push({ x: this.nextX(), y: v });
    if (this.data.length > 24) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[1].a }];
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
    const w = this.w,
      h = this.h - 4;
    const span = maxY - minY || 1;
    const hit = nearestSmoothSeries(
      this.mx,
      this.my,
      data.length,
      (i: number) => (i / (data.length - 1)) * w,
      (_s: number, i: number) => 2 + h - ((data[i].y - minY) / span) * h,
      1,
      10,
    );
    this.hoverIdx = hit ? hit.sourceIndex : -1;
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const w = this.w,
      h = this.h - 4;
    ctx.fillStyle = rgba(PALETTE[1].a, 0.12);
    ctx.fillRect(0, 2, w, h);
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = (i / (this.data.length - 1)) * w;
      const y = 2 + h - ((data[i].y - minY) / (maxY - minY || 1)) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = PALETTE[1].a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const last = data[this.data.length - 1];
    const lastY = 2 + h - ((last.y - minY) / (maxY - minY || 1)) * h;
    ctx.beginPath();
    ctx.arc(w - 4, lastY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE[1].a;
    ctx.fill();
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(600, 9);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`Low ${this.short(minY)}, high ${this.short(maxY)}`, 4, 4);
  }
}
