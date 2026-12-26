import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  bandLayout,
  barCorners,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** A row of wins and losses. Rows: `{ win }`. */
export class WinLossChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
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
      h = this.h;
    const mid = Math.round(h / 2) + 8;
    const band = bandLayout(w, this.data.length, 0.66);
    const wins = data.filter((d: Row) => d.win).length;
    ctx.fillStyle = this.theme.fg;
    ctx.font = this.textFont(600, 12);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(wins + "W / " + (this.data.length - wins) + "L", 4, 2);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const bx = i * band.slot + (band.slot - band.size) / 2;
      const bh = Math.round(h * 0.3);
      const col = d.win ? this.theme.good : this.theme.bad;
      ctx.fillStyle = col;
      ctx.globalAlpha = this.focus(i);
      const by = d.win ? mid - bh - 1 : mid + 2;
      roundRect(
        ctx,
        bx,
        by,
        band.size,
        bh,
        barCorners(band.size, bh, this.barRadius * 0.5, d.win ? "up" : "down"),
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.rule(0, mid, w, mid, this.theme.gridStrong);
  }
}
