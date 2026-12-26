import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  crisp,
  rgba,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** One dot per category on a shared scale. Rows: `{ label, value }`. */
export class DotPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    const rowH = h / this.data.length;
    const axis = this.valueScale(data.map((d: Row) => d.value));
    this.drawRowNames(
      padLeft,
      PAD.top,
      h,
      data.map((d: Row) => d.label),
    );
    this.drawXGrid(padLeft, PAD.top, w, h, axis);
    const col = PALETTE[1];
    const radius = Math.min(6, Math.max(1.5, rowH * 0.42));
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const cy2 = PAD.top + rowH * i2 + rowH / 2;

      const x = padLeft + axis.at(data[i2].value) * w;
      if (!Number.isFinite(x)) continue;
      ctx.globalAlpha = this.focus(i2);
      const from = padLeft + axis.inside(0) * w;
      this.rule(from, cy2, x, cy2, rgba(col.a, 0.6));
      this.dot(x, crisp(cy2, 2), radius, col.a);
      ctx.globalAlpha = 1;
    }
  }
}
