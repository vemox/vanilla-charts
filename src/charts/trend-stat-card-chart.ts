import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  maxOf,
  minOf,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class TrendStatCardChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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
    this.hoverIdx = pointAt(this.mx, 2, this.w - 4, this.data.length);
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
    const pts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = 2 + (i / (this.data.length - 1)) * (this.w - 4);
      const y = this.h - 3 - ((data[i].y - minY) / (maxY - minY || 1)) * (this.h * 0.45 - 6);
      pts.push({ x: x, y: y });
    }
    const grad = this.washDown(col, this.h * 0.55, this.h, 0.22);
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, this.h);
    ctx.lineTo(pts[0].x, this.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = col;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const cursor = this.cursor();
    if (cursor) {
      const x = this.between(cursor.at, (i) => pts[i].x);
      this.drawCursorDot(
        x,
        this.between(cursor.at, (i) => pts[i].y),
        col,
        cursor.alpha,
      );
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(500, 11.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (this.options.caption) ctx.fillText(this.cut(this.options.caption, this.w - 12, ctx.font), 6, 4);
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 26);
    ctx.fillText(this.short(last), 6, this.options.caption ? 19 : 12);
    ctx.fillStyle = col;
    ctx.font = this.textFont(700, 12);
    ctx.fillText(
      (up ? "\u2191" : "\u2193") + " " + Math.abs(Math.round(delta || 0)) + "%",
      6,
      this.options.caption ? 50 : 43,
    );
  }
}
