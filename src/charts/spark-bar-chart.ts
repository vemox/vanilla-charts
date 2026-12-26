import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  bandLayout,
  barCorners,
  maxOf,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Small bars for a table or a card. Rows: `{ x, y }`. */
export class SparkBarChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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
    this.hoverIdx = slotAt(this.mx, 0, this.w, this.data.length);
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
      h = this.h - 30;
    const col = PALETTE[6];
    const maxY = maxOf(data.map((d: Row) => Math.abs(d.y))) || 1;
    const band = bandLayout(w, this.data.length, 0.7);
    let sum = 0;
    for (let k = 0; k < this.data.length; k++) sum += data[k].y;
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 18);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(this.short(sum / this.data.length), 2, 0);
    for (let i = 0; i < this.data.length; i++) {
      const bh = (Math.abs(data[i].y) / maxY) * h;
      const bx = i * band.slot + (band.slot - band.size) / 2,
        by = this.h - bh;
      const tint = data[i].y < 0 ? this.theme.bad : col.a;
      ctx.fillStyle = tint;
      roundRect(ctx, bx, by, band.size, bh, barCorners(band.size, bh, this.barRadius * 0.5, "up"));
      ctx.globalAlpha = this.focus(i);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
