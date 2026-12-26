import { ChartBase, type ChartOptions, type Entrance, type TooltipRow, genOhlcBar, slotAt } from "../core.ts";

type Row = Record<string, any>;

/** Open, high, low, and close per period. Rows: `{ o, h, l, c }`. */
export class CandleChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Candlestick", "candle", { maxPts: 24, showStats: false, ...options });
    this.fixLegend([
      { label: "Up", color: "var(--cc-good)" },
      { label: "Down", color: "var(--cc-bad)" },
    ]);

    this.start();
  }

  private genCandle() {
    return genOhlcBar(this, 8);
  }

  override initData(): void {
    for (let i = 0; i < 20; i++) this.data.push(this.genCandle());
  }

  override addData(): void {
    this.data.push(this.genCandle());
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "Candle";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const up = item.c >= item.o;
    return [
      { label: `Open: ${this.price(item.o)}`, color: this.theme.muted },
      { label: `Close: ${this.price(item.c)}`, color: up ? this.theme.good : this.theme.bad },
      { label: "High: " + this.price(item.h), color: this.theme.muted },
      { label: "Low: " + this.price(item.l), color: this.theme.muted },
    ];
  }

  protected override seriesOf(index: number): number {
    const row = this.rows()[index];
    return row && row.c >= row.o ? 0 : 1;
  }

  override updateHover(): void {
    const { left, right, top, bottom } = this.pad;
    const w = this.w - left - right;
    const n = this.data.length;
    this.hoverIdx = slotAt(this.mx, left, w, n);
    this.hitSeries("candle", left + ((this.hoverIdx + 0.5) / n) * w, 1, () => (top + this.h - bottom) / 2);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < this.data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const axis = this.rangeScale(lo, hi);
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    if (data[0].named) this.drawRowLabels(PAD.left, PAD.top + h, w, "slot");
    const slot = w / this.data.length;

    const yFor = (v: any) => PAD.top + h - axis.at(v) * h;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = PAD.left + i2 * slot + slot / 2;
      const s = d.c >= d.o ? 0 : 1;
      if (this.strength(s) === 0) continue;
      const col = this.pale(s === 0 ? this.theme.good : this.theme.bad, s);

      ctx.globalAlpha = this.focus(i2);
      this.candle(x, slot * 0.6, yFor(d.h), yFor(d.l), yFor(d.o), yFor(d.c), col);
      ctx.globalAlpha = 1;
    }
  }
}
