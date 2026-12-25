import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type OhlcBar,
  type Scale,
  type TooltipRow,
  genOhlcBar,
  heikinAshi,
  slotAt,
} from "../core.ts";

type Row = OhlcBar;

/**
 * Heikin-Ashi candles. Each bar is the smoothed OHLC transform, not a copy of
 * the raw candlestick glyph.
 */
export class HeikinAshiChart extends ChartBase<Row> {
  protected override entrance: Entrance = "wipe";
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
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.transformed().length);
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

    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i];
      const up = bar.c >= bar.o;
      const col = up ? this.theme.good : this.theme.bad;
      const x = pad.left + i * slot + slot / 2;
      ctx.globalAlpha = this.focus(i);
      this.candle(x, slot * 0.6, y(bar.h), y(bar.l), y(bar.o), y(bar.c), col);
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
