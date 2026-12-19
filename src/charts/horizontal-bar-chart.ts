import {
  crisp,
  ChartBase,
  roundRect,
  bandLayout,
  fitRadius,
  hitRowBar,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class HorizontalBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Horizontal Bar", "hbar", {
      maxPts: 4,
      streamable: false,
      showStats: false,
      ...options,
    });
    this.start();
  }

  override initData(): void {
    this.data = [
      ["Search", 68000],
      ["Social", 50000],
      ["Direct", 42000],
      ["Referral", 70000],
    ].map(([label, value]) => ({
      label,
      value: Math.round(Number(value) * (0.8 + Math.random() * 0.4)),
    }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.short(item.value), color: this.tone(item).a }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const padLeft = this.gutter(64);
    const w = this.w - padLeft - 30,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.15,
    );
    this.hoverIdx = hitRowBar(
      this.mx,
      this.my,
      PAD.top,
      padLeft + axis.inside(0) * w,
      h,
      data.length,
      (i: number) => padLeft + axis.at(data[i].value) * w,
      0.62,
    );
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
    const padLeft = this.gutter(64);
    const w = this.w - padLeft - 30,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.15,
    );
    const band = bandLayout(h, this.data.length, 0.62);
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i < this.data.length; i++) {
      const cy = PAD.top + band.slot * i + band.slot / 2;
      ctx.fillText(this.cut(data[i].label, padLeft - 18), padLeft - 12, cy);
    }
    ctx.restore();
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = this.gridWidth;
    ctx.beginPath();
    for (let g = 0; g <= axis.steps; g++) {
      const gx = crisp(padLeft + (g / axis.steps) * w);
      ctx.moveTo(gx, PAD.top);
      ctx.lineTo(gx, PAD.top + h);
    }
    ctx.stroke();
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const col = this.tone(data[i2]);
      const x0 = padLeft + axis.inside(Math.min(0, data[i2].value)) * w;
      const bw = padLeft + axis.inside(Math.max(0, data[i2].value)) * w - x0;
      const bh2 = band.size;
      const by2 = PAD.top + band.slot * i2 + (band.slot - bh2) / 2;
      if (!(bw > 0.5)) continue;
      const grad = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.globalAlpha = i2 === this.hoverIdx ? 1 : 0.9;
      roundRect(ctx, x0, by2, bw, bh2, fitRadius(bw, bh2, this.barRadius));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
