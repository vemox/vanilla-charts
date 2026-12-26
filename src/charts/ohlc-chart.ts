import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  candleBox,
  genOhlcBar,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Open and close as ticks on a high-low bar. Rows: `{ o, h, l, c }`. */
export class OHLCChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "OHLC Chart", "ohlcchart", {
      streamable: true,
      showStats: false,
      maxPts: 24,
      ...options,
    });
    this.fixLegend([
      { label: "Up", color: "var(--cc-good)" },
      { label: "Down", color: "var(--cc-bad)" },
    ]);

    this.start();
  }

  private genBar() {
    return genOhlcBar(this, 8);
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 20; i++) this.data.push(this.genBar());
  }

  override addData(): void {
    this.data.push(this.genBar());
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipTitle(item: Row): string {
    return item.named ? item.label : "Bar";
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: `O ${this.price(item.o)}  C ${this.price(item.c)}`,
        color: item.c >= item.o ? this.theme.good : this.theme.bad,
      },
      { label: `H ${this.price(item.h)}  L ${this.price(item.l)}`, color: this.theme.muted },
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
      const { mid } = candleBox(x, 1, this.css.ruleWidth);
      const arm = Math.max(3, Math.min(8, Math.round(slot * 0.32)));
      this.rule(mid, yFor(d.h), mid, yFor(d.l), col);
      this.rule(mid - arm, yFor(d.o), mid, yFor(d.o), col);
      this.rule(mid, yFor(d.c), mid + arm, yFor(d.c), col);
      ctx.globalAlpha = 1;
    }
  }
}
