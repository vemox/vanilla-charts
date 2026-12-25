import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  fillBox,
  maxOf,
  minOf,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class SparkRangeChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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
    this.hoverIdx = pointAt(this.mx, 4, this.w - 10, this.data.length);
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
      h = this.h - 30;
    ctx.fillStyle = this.wash(PALETTE[1].a, 0.12);
    fillBox(ctx, 0, 20, w, h + 8);
    const pts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = 4 + (i / (this.data.length - 1)) * (w - 10);
      const y = 24 + h - ((data[i].y - minY) / (maxY - minY || 1)) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = PALETTE[1].a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const last = data[this.data.length - 1];
    const lastY = 24 + h - ((last.y - minY) / (maxY - minY || 1)) * h;
    this.dot(w - 6, lastY, this.pointRadius, PALETTE[1].a);
    const cursor = this.cursor();
    if (cursor) {
      const x = this.between(cursor.at, (i) => pts[i].x);
      this.drawCursorDot(
        x,
        this.between(cursor.at, (i) => pts[i].y),
        PALETTE[1].a,
        cursor.alpha,
      );
    }
    ctx.fillStyle = this.theme.muted;
    ctx.font = this.textFont(500, 11);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`Low ${this.short(minY)}, high ${this.short(maxY)}`, 2, 0);
  }
}
