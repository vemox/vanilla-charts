import { ChartBase, PALETTE, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class RangePlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Range Plot", "rangeplot", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 6; i++) {
      const low = Math.round(Math.random() * 30 + 5);
      this.data.push({ label: "City " + (i + 1), low, high: low + Math.round(Math.random() * 40 + 10) });
    }
  }

  override shape(row: Row, index: number): Row {
    return { ...super.shape(row, index), lo: row.low, hi: row.high };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: "Low: " + this.fmt(item.lo), color: PALETTE[6].a },
      { label: "High: " + this.fmt(item.hi), color: PALETTE[3].a },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padLeft = this.gutter(70),
      w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / data.length;
    const all = [];
    for (let i = 0; i < data.length; i++) {
      all.push(data[i].lo, data[i].hi);
    }
    const axis = this.valueScale(all, 1.1);
    const iRow = Math.floor((this.my - PAD.top) / rowH);
    if (iRow < 0 || iRow >= data.length) return;
    const cy = PAD.top + rowH * iRow + rowH / 2;
    if (Math.abs(this.my - cy) > 6) return;
    const x1 = padLeft + axis.at(data[iRow].lo) * w,
      x2 = padLeft + axis.at(data[iRow].hi) * w;
    if (this.mx >= Math.min(x1, x2) - 4 && this.mx <= Math.max(x1, x2) + 4) this.hoverIdx = iRow;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const padLeft = this.gutter(70);
    const w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / this.data.length;
    const all = [];
    for (let i = 0; i < this.data.length; i++) {
      all.push(data[i].lo, data[i].hi);
    }
    const axis = this.valueScale(all, 1.1);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const cy = PAD.top + rowH * i2 + rowH / 2;
      ctx.fillText(this.cut(data[i2].label, padLeft - 18), padLeft - 12, cy);
    }
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    for (let i3 = 0; i3 < this.data.length; i3++) {
      const d = data[i3];
      const cy2 = PAD.top + rowH * i3 + rowH / 2;
      const hov = i3 === this.hoverIdx;
      const x1 = padLeft + axis.at(d.lo) * w,
        x2 = padLeft + axis.at(d.hi) * w;
      if (!Number.isFinite(x1 + x2)) continue;
      const grad = ctx.createLinearGradient(x1, 0, x2, 0);
      grad.addColorStop(0, PALETTE[6].a);
      grad.addColorStop(1, PALETTE[3].a);
      ctx.lineWidth = hov ? 7 : 5;
      ctx.strokeStyle = grad;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, cy2);
      ctx.lineTo(x2, cy2);
      ctx.stroke();
      ctx.lineCap = "butt";
    }
  }
}
