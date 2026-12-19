import { ChartBase, genOhlcBar, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class SparkCandlestickChart extends ChartBase<Row> {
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

  override updateHover(): void {
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < data.length; i++) {
      lo = Math.min(lo, data[i].l);
      hi = Math.max(hi, data[i].h);
    }
    const room = (hi - lo) * 0.04 || Math.abs(hi) * 0.01 || 1;
    lo -= room;
    hi += room;
    const slot = this.w / data.length,
      h = this.h - 16;
    const yFor = (v: number) => 4 + h - ((v - lo) / (hi - lo || 1)) * h;
    const iSlot = Math.floor(this.mx / slot);
    if (iSlot < 0 || iSlot >= data.length) return;
    const d = data[iSlot],
      x = iSlot * slot + slot / 2,
      bw = slot * 0.4;
    const top = Math.min(yFor(d.o), yFor(d.c)),
      bh = Math.max(1.5, Math.abs(yFor(d.c) - yFor(d.o)));
    const onWick = Math.abs(this.mx - x) <= 4 && this.my >= yFor(d.h) - 2 && this.my <= yFor(d.l) + 2;
    const onBody = this.mx >= x - bw / 2 && this.mx <= x + bw / 2 && this.my >= top && this.my <= top + bh;
    if (onWick || onBody) this.hoverIdx = iSlot;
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
    const slot = this.w / this.data.length;
    const h = this.h - 16;
    const yFor = (v: any) => 4 + h - ((v - lo) / (hi - lo || 1)) * h;
    const last = data[this.data.length - 1].c,
      first = data[0].o;
    ctx.fillStyle = last >= first ? this.theme.good : this.theme.bad;
    ctx.font = this.textFont(700, 12);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(this.price(last), 4, this.h);
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const d = data[i2];
      const x = i2 * slot + slot / 2;
      const up = d.c >= d.o;
      const col = up ? this.theme.good : this.theme.bad;
      const hov = i2 === this.hoverIdx;
      ctx.strokeStyle = col;
      ctx.lineWidth = hov ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yFor(d.h));
      ctx.lineTo(x, yFor(d.l));
      ctx.stroke();
      const bw = slot * 0.4;
      const yO = yFor(d.o),
        yC = yFor(d.c);
      const top = Math.min(yO, yC),
        bh = Math.max(1.5, Math.abs(yC - yO));
      ctx.fillStyle = col;
      ctx.fillRect(x - bw / 2, top, bw, bh);
    }
  }
}
