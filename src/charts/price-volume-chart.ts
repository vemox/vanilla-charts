import { ChartBase, PALETTE, genOhlcBar, maxOf, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class PriceVolumeChart extends ChartBase<Row> {
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Price / Volume", "pricevolume", {
      streamable: true,
      showStats: false,
      maxPts: 20,
      ...options,
    });
    this.setLegend([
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

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (data.length === 0) return;
    const w = this.w - PAD.left - PAD.right;
    const priceH = (this.h - PAD.top - PAD.bottom) * 0.68,
      volH = (this.h - PAD.top - PAD.bottom) * 0.22;
    const volTop = PAD.top + priceH + 14;
    if (!(w > 0)) return;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const axis = this.rangeScale(lo, hi, 4);
    lo = axis.lo;
    hi = axis.hi;
    const slot = w / data.length;
    const iSlot = Math.floor((this.mx - PAD.left) / slot);
    if (iSlot < 0 || iSlot >= data.length) return;
    const d = data[iSlot];
    const yFor = (v: number) => PAD.top + priceH - ((v - lo) / (hi - lo || 1)) * priceH;
    const x = PAD.left + iSlot * slot + slot / 2;
    const bw = slot * 0.5;
    const yH = yFor(d.h),
      yL = yFor(d.l);
    const top = Math.min(yFor(d.o), yFor(d.c)),
      bh = Math.max(1.5, Math.abs(yFor(d.c) - yFor(d.o)));
    const maxVol = maxOf(data.map((row: Row) => row.vol)) * 1.2 || 1;
    const vh = (d.vol / maxVol) * volH;
    const onWick =
      Math.abs(this.mx - x) <= 4 && this.my >= Math.min(yH, yL) - 2 && this.my <= Math.max(yH, yL) + 2;
    const onBody = this.mx >= x - bw / 2 && this.mx <= x + bw / 2 && this.my >= top && this.my <= top + bh;
    const onVol =
      this.mx >= x - bw / 2 &&
      this.mx <= x + bw / 2 &&
      this.my >= volTop + volH - vh &&
      this.my <= volTop + volH;
    if (onWick || onBody || onVol) this.hoverIdx = iSlot;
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
    lo = axis.lo;
    hi = axis.hi;
    this.drawYAxis(PAD.left, PAD.top, w, priceH, axis);
    if (data[0].named) this.drawRowLabels(PAD.left, volTop + volH, w, "slot");
    const slot = w / this.data.length;
    const yFor = (v: any) => PAD.top + priceH - ((v - lo) / (hi - lo)) * priceH;
    const maxVol = maxOf(data.map((d: Row) => d.vol)) * 1.2 || 1;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = PAD.left + i2 * slot + slot / 2;
      const up = d.c >= d.o;
      const col = up ? this.theme.good : this.theme.bad;
      const hov = i2 === this.hoverIdx;
      ctx.strokeStyle = col;
      ctx.lineWidth = hov ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yFor(d.h));
      ctx.lineTo(x, yFor(d.l));
      ctx.stroke();
      const yO = yFor(d.o),
        yC = yFor(d.c);
      const top = Math.min(yO, yC),
        bh = Math.max(1.5, Math.abs(yC - yO));
      const bw = slot * 0.5;
      ctx.fillStyle = col;
      ctx.fillRect(x - bw / 2, top, bw, bh);
      const vh = (d.vol / maxVol) * volH;
      ctx.globalAlpha = hov ? 1 : 0.7;
      ctx.fillRect(x - bw / 2, volTop + volH - vh, bw, vh);
      ctx.globalAlpha = 1;
    }
  }
}
