import { ChartBase, genOhlcBar, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class OHLCChart extends ChartBase<Row> {
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "OHLC Chart", "ohlcchart", {
      streamable: true,
      showStats: false,
      maxPts: 24,
      ...options,
    });
    this.setLegend([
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

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (data.length === 0) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) return;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const axis = this.rangeScale(lo, hi);
    lo = axis.lo;
    hi = axis.hi;
    const slot = w / data.length;
    const iSlot = Math.floor((this.mx - PAD.left) / slot);
    if (iSlot < 0 || iSlot >= data.length) return;
    const d = data[iSlot];
    const yFor = (v: number) => PAD.top + h - ((v - lo) / (hi - lo || 1)) * h;
    const x = PAD.left + iSlot * slot + slot / 2;
    const yH = yFor(d.h),
      yL = yFor(d.l),
      yO = yFor(d.o),
      yC = yFor(d.c);
    const onWick =
      Math.abs(this.mx - x) <= 4 && this.my >= Math.min(yH, yL) - 2 && this.my <= Math.max(yH, yL) + 2;
    const onOpen = Math.abs(this.my - yO) <= 4 && this.mx >= x - 7 && this.mx <= x + 2;
    const onClose = Math.abs(this.my - yC) <= 4 && this.mx >= x - 2 && this.mx <= x + 7;
    if (onWick || onOpen || onClose) this.hoverIdx = iSlot;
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
    lo = axis.lo;
    hi = axis.hi;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    if (data[0].named) this.drawRowLabels(PAD.left, PAD.top + h, w, "slot");
    const slot = w / this.data.length;
    const yFor = (v: any) => PAD.top + h - ((v - lo) / (hi - lo)) * h;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = PAD.left + i2 * slot + slot / 2;
      const up = d.c >= d.o;
      const col = up ? this.theme.good : this.theme.bad;
      const hov = i2 === this.hoverIdx;
      ctx.strokeStyle = col;
      ctx.lineWidth = hov ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, yFor(d.h));
      ctx.lineTo(x, yFor(d.l));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 5, yFor(d.o));
      ctx.lineTo(x, yFor(d.o));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, yFor(d.c));
      ctx.lineTo(x + 5, yFor(d.c));
      ctx.stroke();
    }
  }
}
