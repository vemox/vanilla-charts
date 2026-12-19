import { ChartBase, genOhlcBar, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class CandleChart extends ChartBase<Row> {
  last = 100;
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Candlestick", "candle", { maxPts: 24, showStats: false, ...options });
    this.setLegend([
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

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    this.hoverIdx = -1;
    const rows = this.rows();
    if (rows.length === 0) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) return;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < rows.length; i++) {
      lo = Math.min(lo, rows[i].l);
      hi = Math.max(hi, rows[i].h);
    }
    const axis = this.rangeScale(lo, hi);
    lo = axis.lo;
    hi = axis.hi;
    const span = hi - lo || 1;
    const slot = w / rows.length;
    const iSlot = Math.floor((this.mx - PAD.left) / slot);
    if (iSlot < 0 || iSlot >= rows.length) return;
    const d = rows[iSlot];
    const yFor = (v: number) => PAD.top + h - ((v - lo) / span) * h;
    const yH = yFor(d.h),
      yL = yFor(d.l);
    const cx = PAD.left + iSlot * slot + slot / 2;
    const bodyW = slot * 0.5;
    const top = Math.min(yFor(d.o), yFor(d.c));
    const bh = Math.max(2, Math.abs(yFor(d.c) - yFor(d.o)));
    const onWick = Math.abs(this.mx - cx) <= 4 && this.my >= yH - 2 && this.my <= yL + 2;
    const onBody =
      this.mx >= cx - bodyW / 2 && this.mx <= cx + bodyW / 2 && this.my >= top && this.my <= top + bh;
    if (!onWick && !onBody) return;
    this.hoverIdx = iSlot;
    this.hit = {
      datum: d,
      sourceIndex: iSlot,
      markType: "candle",
      distancePx: Math.abs(this.mx - cx),
      anchorX: cx,
      anchorY: (yH + yL) / 2,
    };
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
    const bodyW = slot * 0.5;
    const yFor = (v: any) => PAD.top + h - ((v - lo) / (hi - lo)) * h;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = PAD.left + i2 * slot + slot / 2;
      const up = d.c >= d.o;
      const col = up ? this.theme.good : this.theme.bad;
      const hov = i2 === this.hoverIdx;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, yFor(d.h));
      ctx.lineTo(x, yFor(d.l));
      ctx.stroke();
      const yO = yFor(d.o),
        yC = yFor(d.c);
      const top = Math.min(yO, yC),
        bh = Math.max(2, Math.abs(yC - yO));
      ctx.globalAlpha = hov ? 1 : 0.9;
      ctx.fillStyle = col;
      ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
      ctx.globalAlpha = 1;
    }
  }
}
