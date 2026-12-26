import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type TooltipRow,
  bandLayout,
  barCorners,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Ranked categories with room for long names. Rows: `{ label, value }`. */
export class HorizontalBarChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    const { top, bottom } = this.pad;
    this.hoverIdx = slotAt(this.my, top, this.h - top - bottom, this.data.length);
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
    const padLeft = this.gutter(24);
    const w = this.w - padLeft - 16,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(data.map((d: Row) => d.value));
    const band = bandLayout(h, this.data.length, 0.62);
    this.drawRowNames(
      padLeft,
      PAD.top,
      h,
      data.map((d: Row) => d.label),
    );
    this.drawXGrid(padLeft, PAD.top, w, h, axis);
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const col = this.tone(data[i2]);
      const x0 = padLeft + axis.inside(Math.min(0, data[i2].value)) * w;
      const bw = padLeft + axis.inside(Math.max(0, data[i2].value)) * w - x0;
      const bh2 = band.size;
      const by2 = PAD.top + band.slot * i2 + (band.slot - bh2) / 2;
      if (!(bw > 0)) continue;
      ctx.globalAlpha = this.focus(i2);
      roundRect(
        ctx,
        x0,
        by2,
        bw,
        bh2,
        barCorners(bw, bh2, this.barRadius, data[i2].value < 0 ? "left" : "right"),
      );
      ctx.fillStyle = col.a;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
