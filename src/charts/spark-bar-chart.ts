import {
  ChartBase,
  PALETTE,
  rgba,
  maxOf,
  bandLayout,
  roundRect,
  fitRadius,
  hitColumn,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class SparkBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Bar", "sparkbar", { streamable: true, showStats: false, mini: true, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 20; i++) this.data.push({ x: i + 1, y: Math.round(Math.random() * 80 + 10) });
  }

  override addData(): void {
    this.data.push({ x: this.nextX(), y: Math.round(Math.random() * 80 + 10) });
    if (this.data.length > 24) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[6].a }];
  }

  override updateHover(): void {
    const data = this.rows();
    if (!data.length) {
      this.hoverIdx = -1;
      return;
    }
    const h = this.h - 20;
    const H = this.h;
    const maxY = maxOf(data.map((d: Row) => Math.abs(d.y))) * 1.1 || 1;
    this.hoverIdx = hitColumn(
      this.mx,
      this.my,
      0,
      H,
      this.w,
      data.length,
      (i: number) => H - (Math.abs(data[i].y) / maxY) * h,
      0.7,
      2,
    );
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w,
      h = this.h - 20;
    const col = PALETTE[6];
    const maxY = maxOf(data.map((d: Row) => Math.abs(d.y))) * 1.1 || 1;
    const band = bandLayout(w, this.data.length, 0.7);
    let sum = 0;
    for (let k = 0; k < this.data.length; k++) sum += data[k].y;
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(800, 16);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(this.short(sum / this.data.length), 4, 2);
    for (let i = 0; i < this.data.length; i++) {
      const bh = (Math.abs(data[i].y) / maxY) * h;
      const bx = i * band.slot + (band.slot - band.size) / 2,
        by = this.h - bh;
      const hov = i === this.hoverIdx;
      const tint = data[i].y < 0 ? this.theme.bad : col.a;
      ctx.fillStyle = hov ? tint : rgba(tint, 0.7);
      roundRect(ctx, bx, by, band.size, bh, fitRadius(band.size, bh, this.barRadius * 0.5));
      ctx.fill();
    }
  }
}
