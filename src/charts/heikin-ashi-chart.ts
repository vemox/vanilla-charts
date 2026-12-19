import {
  type Scale,
  ChartBase,
  genOhlcBar,
  heikinAshi,
  type ChartOptions,
  type OhlcBar,
  type TooltipRow,
} from "../core.ts";

type Row = OhlcBar;

/**
 * Heikin-Ashi candles. Each bar is the smoothed OHLC transform, not a copy of
 * the raw candlestick glyph.
 */
export class HeikinAshiChart extends ChartBase<Row> {
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Heikin-Ashi", "heikinashi", { maxPts: 24, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 20; i++) this.data.push(genOhlcBar(this, 8) as Row);
  }

  override addData(): void {
    this.data.push(genOhlcBar(this, 8) as Row);
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    const ha = this.transformed();
    const i = this.hoverIdx;
    const bar = ha[i];
    if (!bar) return "Heikin-Ashi";
    return bar.c >= bar.o ? "Smoothed up" : "Smoothed down";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const ha = this.transformed()[this.hoverIdx];
    if (!ha) return [];
    return [
      {
        label: `Open ${this.price(ha.o)}, close ${this.price(ha.c)}`,
        color: ha.c >= ha.o ? this.theme.good : this.theme.bad,
      },
      { label: `Raw, close ${this.price(item.c)}`, color: this.theme.muted },
    ];
  }

  override updateHover(): void {
    this.hoverIdx = -1;
    const bars = this.transformed();
    const n = bars.length;
    const pad = this.pad;
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    if (n === 0 || !(w > 0) || !(h > 0)) return;
    const slot = w / n;
    const i = Math.floor((this.mx - pad.left) / slot);
    if (i < 0 || i >= n) return;
    const { y } = this.scaler(bars, h);
    const bar = bars[i];
    const x = pad.left + i * slot + slot / 2;
    const bodyW = slot * 0.55;
    const top = Math.min(y(bar.o), y(bar.c));
    const bot = Math.max(y(bar.o), y(bar.c));
    const onWick = Math.abs(this.mx - x) <= 4 && this.my >= y(bar.h) - 2 && this.my <= y(bar.l) + 2;
    const onBody =
      this.mx >= x - bodyW / 2 && this.mx <= x + bodyW / 2 && this.my >= top && this.my <= bot + 2;
    if (onWick || onBody) this.hoverIdx = i;
  }

  override render(): void {
    const ctx = this.ctx;
    const pad = this.pad;
    ctx.clearRect(0, 0, this.w, this.h);
    const bars = this.transformed();
    if (bars.length === 0) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need OHLC rows");
      return;
    }
    const w = this.w - pad.left - pad.right;
    const h = this.h - pad.top - pad.bottom;
    const { axis, y } = this.scaler(bars, h);
    this.drawYAxis(pad.left, pad.top, w, h, axis);
    if (this.rows()[0].named) this.drawRowLabels(pad.left, pad.top + h, w, "slot");
    const slot = w / bars.length;
    const bodyW = Math.max(2, slot * 0.55);
    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i];
      const up = bar.c >= bar.o;
      const col = up ? this.theme.good : this.theme.bad;
      const x = pad.left + i * slot + slot / 2;
      const hot = i === this.hoverIdx;
      ctx.strokeStyle = col;
      ctx.lineWidth = hot ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y(bar.h));
      ctx.lineTo(x, y(bar.l));
      ctx.stroke();
      const top = Math.min(y(bar.o), y(bar.c));
      const bh = Math.max(1.5, Math.abs(y(bar.c) - y(bar.o)));
      ctx.globalAlpha = hot ? 1 : 0.9;
      ctx.fillStyle = col;
      ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
      ctx.globalAlpha = 1;
    }
  }

  private transformed(): OhlcBar[] {
    return heikinAshi(this.data);
  }

  private scaler(bars: OhlcBar[], h: number): { axis: Scale; y: (v: number) => number } {
    let lo = Infinity;
    let hi = -Infinity;
    for (const bar of bars) {
      lo = Math.min(lo, bar.l);
      hi = Math.max(hi, bar.h);
    }
    const axis = this.rangeScale(lo, hi);
    return { axis, y: (v) => this.pad.top + h - axis.at(v) * h };
  }
}
