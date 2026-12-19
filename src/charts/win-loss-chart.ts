import {
  ChartBase,
  rgba,
  bandLayout,
  roundRect,
  fitRadius,
  hitColumnSpan,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class WinLossChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Win / Loss", "winloss", { streamable: true, showStats: false, mini: true, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 24; i++) this.data.push({ win: Math.random() > 0.42 });
  }

  override addData(): void {
    this.data.push({ win: Math.random() > 0.42 });
    if (this.data.length > 28) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    return item.win ? "Win" : "Loss";
  }

  /** `win` as a boolean, or the sign of `value`. */
  override shape(row: Row, index: number): Row {
    return {
      ...super.shape(row, index),
      win: typeof row.win === "boolean" ? row.win : Number(row.value) > 0,
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const data = this.rows();

    const wins = data.filter((d: Row) => d.win).length;
    const rate = this.fmt((wins / this.data.length) * 100);
    return [{ label: `${rate}% wins overall`, color: item.win ? this.theme.good : this.theme.bad }];
  }

  override updateHover(): void {
    const data = this.rows();
    if (!data.length) {
      this.hoverIdx = -1;
      return;
    }
    const h = this.h,
      mid = h / 2,
      bh = h * 0.28;
    this.hoverIdx = hitColumnSpan(
      this.mx,
      this.my,
      0,
      this.w,
      data.length,
      (i: number) => (data[i].win ? mid - bh - 2 : mid + 2),
      (i: number) => (data[i].win ? mid - 2 : mid + 2 + bh),
      0.66,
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
      h = this.h;
    const mid = h / 2;
    const band = bandLayout(w, this.data.length, 0.66);
    const wins = data.filter((d: Row) => d.win).length;
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(700, 11);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(wins + "W / " + (this.data.length - wins) + "L", 4, 2);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const bx = i * band.slot + (band.slot - band.size) / 2;
      const bh = h * 0.28;
      const col = d.win ? this.theme.good : this.theme.bad;
      ctx.fillStyle = hov ? col : rgba(col, 0.75);
      const by = d.win ? mid - bh - 2 : mid + 2;
      roundRect(ctx, bx, by, band.size, bh, fitRadius(band.size, bh, this.barRadius * 0.5));
      ctx.fill();
    }
    ctx.strokeStyle = this.theme.gridStrong;
    ctx.beginPath();
    ctx.moveTo(0, mid);
    ctx.lineTo(w, mid);
    ctx.stroke();
  }
}
