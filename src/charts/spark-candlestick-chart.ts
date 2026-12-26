import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  clamp,
  genOhlcBar,
  measureText,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** A price run in a small space. Rows: `{ o, h, l, c }`. */
export class SparkCandlestickChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Candles", "sparkcandles", {
      streamable: true,
      showStats: false,
      mini: true,
      maxPts: 16,
      ...options,
    });

    this.start();
  }

  private genCandle() {
    return genOhlcBar(this, 6);
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 14; i++) this.data.push(this.genCandle());
  }

  override addData(): void {
    this.data.push(this.genCandle());
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    return item.c >= item.o ? "Up" : "Down";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.price(item.c), color: item.c >= item.o ? this.theme.good : this.theme.bad }];
  }

  /** Room for the last price, right of the candles. */
  private get side(): number {
    const last = this.rows()[this.data.length - 1]?.c;
    return measureText(this.ctx, this.textFont(700, 12), this.price(last)) + 10;
  }

  override updateHover(): void {
    this.hoverIdx = slotAt(this.mx, 0, this.w - this.side, this.data.length);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < this.data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const room = (hi - lo) * 0.04 || Math.abs(hi) * 0.01 || 1;
    lo -= room;
    hi += room;
    const slot = (this.w - this.side) / this.data.length;
    const h = this.h - 8;
    const yFor = (v: any) => 4 + h - ((v - lo) / (hi - lo || 1)) * h;
    const last = data[this.data.length - 1].c,
      first = data[0].o;
    ctx.fillStyle = last >= first ? this.theme.good : this.theme.bad;
    ctx.font = this.textFont(700, 12);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(this.price(last), this.w, clamp(yFor(last), 8, this.h - 8));
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = i2 * slot + slot / 2;
      const up = d.c >= d.o;
      const col = up ? this.theme.good : this.theme.bad;
      ctx.globalAlpha = this.focus(i2);
      this.candle(x, Math.max(3, slot * 0.6), yFor(d.h), yFor(d.l), yFor(d.o), yFor(d.c), col);
      ctx.globalAlpha = 1;
    }
  }
}
