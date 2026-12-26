import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  barCorners,
  clamp,
  groupedBarLayout,
  maxOf,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Now against before, per day. Rows: `{ label, values }`. */
export class ComparisonBarsMiniChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Comparison Bars", "comparisonbars", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.nameSeries(["Previous", "Current"], [7, 0]);
    this.start();
  }

  override initData(): void {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    this.data = [];
    for (let i = 0; i < labels.length; i++)
      this.data.push({ label: labels[i], values: [Math.random() * 60 + 20, Math.random() * 60 + 20] });
  }

  override shape(row: Row, index: number): Row {
    return {
      ...super.shape(row, index),
      prev: Number(row.values?.[0]) || 0,
      curr: Number(row.values?.[1]) || 0,
    };
  }

  override addData(): void {
    const data = this.data;

    for (let i = 0; i < this.data.length; i++)
      data[i].values[1] = clamp(data[i].values[1] + (Math.random() - 0.5) * 14, 10, 90);
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.unhidden([
      { label: `${this.series[0]} ${this.fmt(item.prev)}`, color: this.theme.muted },
      { label: `${this.series[1]} ${this.fmt(item.curr)}`, color: PALETTE[0].a },
    ]);
  }

  override updateHover(): void {
    this.hoverIdx = slotAt(this.mx, 0, this.w, this.data.length);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const maxV = maxOf(data.map((d: Row) => Math.max(d.prev, d.curr))) || 1;
    const layout = groupedBarLayout(this.w, this.data.length, 2);
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      ctx.globalAlpha = this.focus(i);
      const x0 = i * layout.slot + layout.pad;
      const ph = (d.prev / maxV) * (this.h - 22),
        ch2 = (d.curr / maxV) * (this.h - 22);
      ctx.fillStyle = this.pale(this.theme.faint, 0);
      roundRect(ctx, x0, this.h - 18 - ph, layout.bar, ph, barCorners(layout.bar, ph, this.barRadius, "up"));
      if (this.strength(0) > 0) ctx.fill();
      ctx.fillStyle = this.pale(PALETTE[0].a, 1);
      roundRect(
        ctx,
        x0 + layout.bar + layout.innerGap,
        this.h - 18 - ch2,
        layout.bar,
        ch2,
        barCorners(layout.bar, ch2, this.barRadius, "up"),
      );
      if (this.strength(1) > 0) ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.drawXLabels(
      0,
      this.h - 21,
      this.w,
      data.map((d: Row) => d.label),
      "slot",
    );
  }
}
