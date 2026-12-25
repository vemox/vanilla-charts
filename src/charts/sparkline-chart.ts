import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  maxOf,
  minOf,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class SparklineChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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

  /** Green when the last value is at least the first, else red. */
  private get trend(): string {
    const rows = this.rows();
    return rows[rows.length - 1].y >= rows[0].y ? this.theme.good : this.theme.bad;
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: this.trend }];
  }

  override updateHover(): void {
    this.hoverIdx = pointAt(this.mx, 0, this.w, this.data.length);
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
    const tone = this.trend;
    const vals = data.map((d: Row) => d.y);
    const maxY = maxOf(vals),
      minY = minOf(vals);
    const last = data[this.data.length - 1].y,
      first = data[0].y;
    const delta = last - first;
    const pts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = (i / (this.data.length - 1)) * w;
      const y = 2 + h - 4 - ((data[i].y - minY) / (maxY - minY || 1)) * (h - 46);
      pts.push({ x: x, y: y });
    }
    const grad = this.washDown(tone, 0, h, 0.24);
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, h + 2);
    ctx.lineTo(pts[0].x, h + 2);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = tone;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 20);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(this.short(last), 2, 0);
    ctx.fillStyle = tone;
    ctx.font = this.textFont(600, 11);
    ctx.fillText(
      (delta >= 0 ? "\u2191" : "\u2193") +
        " " +
        Math.abs(Math.round((delta / (Math.abs(first) || 1)) * 100 || 0)) +
        "%",
      2,
      25,
    );
    const cursor = this.cursor();
    if (cursor) {
      const x = this.between(cursor.at, (i) => pts[i].x);
      this.drawCursorDot(
        x,
        this.between(cursor.at, (i) => pts[i].y),
        tone,
        cursor.alpha,
      );
    }
  }
}
