import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  bandLayout,
  barCorners,
  mixColor,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** One value per category, shaded across the ranking. Rows: `{ label, value }`. */
export class GradientBarChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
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
    const axis = this.valueScale(data.map((d: Row) => d.value));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.72);
    const barW = band.size;
    // One gradient for the whole plot: the higher a bar reaches, the warmer it gets.
    const heat = ctx.createLinearGradient(0, PAD.top + h, 0, PAD.top);
    heat.addColorStop(0, PALETTE[4].a);
    heat.addColorStop(0.55, mixColor(PALETTE[4].a, PALETTE[3].a, 0.5));
    heat.addColorStop(1, PALETTE[3].a);
    for (let i = 0; i < this.data.length; i++) {
      const top = PAD.top + h - axis.inside(Math.max(0, data[i].value)) * h;
      const end = PAD.top + h - axis.inside(Math.min(0, data[i].value)) * h;
      const bh = end - top;
      if (!(bh > 0)) continue;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2,
        by = top;
      ctx.globalAlpha = this.focus(i);
      roundRect(
        ctx,
        bx,
        by,
        barW,
        bh,
        barCorners(barW, bh, this.barRadius, data[i].value < 0 ? "down" : "up"),
      );
      ctx.fillStyle = heat;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
