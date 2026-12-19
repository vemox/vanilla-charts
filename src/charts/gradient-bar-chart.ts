import {
  ChartBase,
  PALETTE,
  mixColor,
  roundRect,
  bandLayout,
  fitRadius,
  hitColumn,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class GradientBarChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Gradient Bar", "gradbar", { maxPts: 16, ...options });
    this.labelMode = "slot";
    this.start();
  }

  private made = 0;

  override initData(): void {
    this.data = [];
    this.made = 0;
    for (let i = 0; i < 16; i++) this.addData();
  }

  override addData(): void {
    this.data.push({ label: `C${++this.made}`, value: Math.round(Math.random() * 2200 + 500) });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.value), color: PALETTE[4].a }];
  }

  override statValues(): number[] {
    const data = this.rows();
    return data.map((d: Row) => d.value);
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.value),
      1.15,
    );
    this.hoverIdx = hitColumn(
      this.mx,
      this.my,
      PAD.left,
      PAD.top + h - axis.inside(0) * h,
      w,
      data.length,
      (i: number) => PAD.top + h - axis.inside(data[i].value) * h,
      0.72,
    );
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
      1.15,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.72);
    const barW = band.size;
    const low = PALETTE[4],
      high = PALETTE[3];
    for (let i = 0; i < this.data.length; i++) {
      const t = i / (this.data.length - 1 || 1);
      const stops = [
        [low.a, low.b],
        [mixColor(low.b, high.a, 0.35), mixColor(low.b, high.a, 0.7)],
        [high.a, high.b],
      ];
      const seg = t < 0.5 ? stops[0] : t < 0.8 ? stops[1] : stops[2];
      const top = PAD.top + h - axis.inside(Math.max(0, data[i].value)) * h;
      const end = PAD.top + h - axis.inside(Math.min(0, data[i].value)) * h;
      const bh = end - top;
      if (!(bh > 0)) continue;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2,
        by = top;
      const grad = ctx.createLinearGradient(0, by, 0, end);
      grad.addColorStop(0, seg[0]);
      grad.addColorStop(1, seg[1]);
      ctx.globalAlpha = i === this.hoverIdx ? 1 : 0.92;
      roundRect(ctx, bx, by, barW, bh, fitRadius(barW, bh, this.barRadius));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
