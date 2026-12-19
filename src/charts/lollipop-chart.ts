import { ChartBase, PALETTE, rgba, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class LollipopChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Lollipop Chart", "lollipop", { streamable: false, ...options });
    this.labelMode = "slot";
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 8; i++)
      this.data.push({ label: "Item " + (i + 1), value: Math.round(Math.random() * 80 + 20) });
  }

  override statValues(): number[] {
    const data = this.rows();
    return data.map((d: Row) => d.value);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: PALETTE[0].a }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    this.hoverIdx = -1;
    if (data.length === 0) return;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.2,
    );
    const slot = w / data.length;
    const base = PAD.top + h - axis.inside(0) * h;
    let best = -1,
      bestD = 12;
    for (let i = 0; i < data.length; i++) {
      const x = PAD.left + slot * i + slot / 2;
      const y = PAD.top + h - axis.at(data[i].value) * h;
      const d = Math.hypot(this.mx - x, this.my - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      } else if (
        Math.abs(this.mx - x) < 5 &&
        this.my >= Math.min(y, base) - 2 &&
        this.my <= Math.max(y, base) + 2 &&
        best < 0
      )
        best = i;
    }
    this.hoverIdx = best;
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
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.2,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const slot = w / this.data.length;
    const col = PALETTE[0];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + slot * i + slot / 2;
      const y = PAD.top + h - axis.at(data[i].value) * h;
      if (!Number.isFinite(y)) continue;
      const hov = i === this.hoverIdx;
      ctx.strokeStyle = rgba(col.a, 0.6);
      ctx.lineWidth = this.lineWidth;
      ctx.beginPath();
      ctx.moveTo(x, PAD.top + h - axis.inside(0) * h);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, hov ? 8 : 6, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, hov ? 8 : 6);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
