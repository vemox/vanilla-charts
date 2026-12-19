import { ChartBase, PALETTE, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class DotPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Dot Plot", "dotplot", { streamable: false, showStats: false, ...options });
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 7; i++)
      this.data.push({ label: "Region " + (i + 1), value: Math.round(Math.random() * 90 + 10) });
    this.data.sort((a, b) => b.value - a.value);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: PALETTE[1].a }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (!data.length) return;
    const padLeft = this.gutter(76),
      w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / data.length;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.15,
    );
    const i = Math.floor((this.my - PAD.top) / rowH);
    for (let k = i - 1; k <= i + 1; k++) {
      if (k < 0 || k >= data.length) continue;
      const cy = PAD.top + rowH * k + rowH / 2;
      const x = padLeft + axis.at(data[k].value) * w;
      if (Math.hypot(this.mx - x, this.my - cy) < 10) {
        this.hoverIdx = k;
        return;
      }
    }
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
    const padLeft = this.gutter(76);
    const w = this.w - padLeft - 24,
      h = this.h - PAD.top - PAD.bottom;
    const rowH = h / this.data.length;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.15,
    );
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = FONT;
    ctx.fillStyle = this.theme.muted;
    for (let i = 0; i < this.data.length; i++) {
      const cy = PAD.top + rowH * i + rowH / 2;
      ctx.fillText(this.cut(data[i].label, padLeft - 18), padLeft - 12, cy);
      ctx.strokeStyle = this.theme.grid;
      ctx.beginPath();
      ctx.moveTo(padLeft, cy);
      ctx.lineTo(padLeft + w, cy);
      ctx.stroke();
    }
    const col = PALETTE[1];
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const cy2 = PAD.top + rowH * i2 + rowH / 2;
      const hov = i2 === this.hoverIdx;
      const x = padLeft + axis.at(data[i2].value) * w;
      if (!Number.isFinite(x)) continue;
      ctx.beginPath();
      ctx.arc(x, cy2, hov ? 8 : 6, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(x, cy2, 0, x, cy2, hov ? 8 : 6);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
}
