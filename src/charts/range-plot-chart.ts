import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** The span from low to high for each category. Rows: `{ label, low, high }`. */
export class RangePlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "grow";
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
    const all = [];
    for (let i = 0; i < this.data.length; i++) {
      all.push(data[i].lo, data[i].hi);
    }
    const axis = this.valueScale(all);
    this.drawRowNames(
      padLeft,
      PAD.top,
      h,
      data.map((d: Row) => d.label),
    );
    this.drawXGrid(padLeft, PAD.top, w, h, axis);
    this.drawXAxis(padLeft, PAD.top + h, w, axis);
    const size = Math.min(10, Math.max(1, rowH * 0.7));
    for (let i3 = 0; i3 < this.data.length; i3++) {
      const d = data[i3];
      const cy2 = PAD.top + rowH * i3 + rowH / 2;
      const x1 = padLeft + axis.at(d.lo) * w,
        x2 = padLeft + axis.at(d.hi) * w;
      if (!Number.isFinite(x1 + x2)) continue;
      ctx.globalAlpha = this.focus(i3);
      const bar = ctx.createLinearGradient(x1, 0, Math.max(x2, x1 + 1), 0);
      bar.addColorStop(0, PALETTE[6].a);
      bar.addColorStop(1, PALETTE[3].a);
      roundRect(ctx, Math.min(x1, x2), cy2 - size / 2, Math.abs(x2 - x1), size, size / 2);
      ctx.fillStyle = bar;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
