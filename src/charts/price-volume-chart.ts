import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  candleBox,
  fillBox,
  genOhlcBar,
  maxOf,
  mixColor,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Candles with traded volume below. Rows: `{ o, h, l, c, volume }`. */
export class PriceVolumeChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Price / Volume", "pricevolume", {
      streamable: true,
      showStats: false,
      maxPts: 20,
      ...options,
    });
    this.fixLegend([
      { label: "Up", color: "var(--cc-good)" },
      { label: "Down", color: "var(--cc-bad)" },
    ]);

    this.start();
  }

  private genBar() {
    const bar: Record<string, number> = genOhlcBar(this, 8) as unknown as Record<string, number>;
    bar.volume = Math.random() * 80 + 20;
    return bar;
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), vol: Number(row.volume ?? row.vol) || 0 };
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++) this.data.push(this.genBar());
  }

  override addData(): void {
    this.data.push(this.genBar());
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "Candle";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: `Close ${this.price(item.c)}`, color: item.c >= item.o ? this.theme.good : this.theme.bad },
      { label: "Volume " + this.fmt(item.vol), color: PALETTE[6].a },
    ];
  }

  protected override seriesOf(index: number): number {
    const row = this.rows()[index];
    return row && row.c >= row.o ? 0 : 1;
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = slotAt(this.mx, left, this.w - left - right, this.data.length);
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
    const w = this.w - PAD.left - PAD.right;
    const priceH = (this.h - PAD.top - PAD.bottom) * 0.68,
      volH = (this.h - PAD.top - PAD.bottom) * 0.22;
    const volTop = PAD.top + priceH + 14;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < this.data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const axis = this.rangeScale(lo, hi, 4);
    this.drawYAxis(PAD.left, PAD.top, w, priceH, axis);
    if (data[0].named) this.drawRowLabels(PAD.left, volTop + volH, w, "slot");
    this.rule(PAD.left, volTop + volH, PAD.left + w, volTop + volH, this.theme.gridStrong);
    const slot = w / this.data.length;
    const yFor = (v: any) => PAD.top + priceH - axis.at(v) * priceH;
    const maxVol = maxOf(data.map((d: Row) => d.vol)) || 1;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = PAD.left + i2 * slot + slot / 2;
      const s = d.c >= d.o ? 0 : 1;
      if (this.strength(s) === 0) continue;
      const col = this.pale(s === 0 ? this.theme.good : this.theme.bad, s);
      ctx.globalAlpha = this.focus(i2);
      this.candle(x, slot * 0.6, yFor(d.h), yFor(d.l), yFor(d.o), yFor(d.c), col);
      const vh = (d.vol / maxVol) * volH;
      const bar = candleBox(x, Math.min(this.css.candleMaxWidth, slot * 0.6), this.css.ruleWidth);
      ctx.fillStyle = mixColor(this.theme.marker, col, 0.55);
      fillBox(ctx, bar.x, volTop + volH - vh, bar.w, vh);
      ctx.globalAlpha = 1;
    }
  }
}
