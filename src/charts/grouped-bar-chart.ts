import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type HitResult,
  PALETTE,
  type Scale,
  type TooltipRow,
  barCorners,
  groupedBarLayout,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

export class GroupedBarChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Grouped Bar", "grouped", {
      maxPts: 6,
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";

    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((label) => ({
      label,
      values: [50, 120, 150, 90].map((base) => Math.round(Math.random() * 100 + base)),
    }));
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => row.values ?? []));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(item.values?.[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  override updateHover(): void {
    const { left, right, top, bottom } = this.pad;
    const w = this.w - left - right;
    const h = this.h - top - bottom;
    const n = this.data.length;
    const count = this.series.length;
    const axis = this.axis();
    const { slot, pad, bar, innerGap } = groupedBarLayout(w, n, count);
    this.hoverIdx = slotAt(this.mx, left, w, n);
    this.hit = null;
    if (this.hoverIdx < 0) return;
    const start = left + this.hoverIdx * slot + pad;
    const s = Math.min(count - 1, Math.max(0, Math.floor((this.mx - start) / (bar + innerGap))));
    const value = this.rows()[this.hoverIdx].values[s];
    const x = start + s * (bar + innerGap) + bar / 2;
    this.hitSeries("bar", x, 1, () => top + h - axis.inside(value) * h);
    if (this.hit) (this.hit as HitResult<Row>).seriesIndex = s;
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
    const count = this.series.length;
    const axis = this.axis();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const layout = groupedBarLayout(w, this.data.length, count);
    for (let i = 0; i < this.data.length; i++) {
      for (let s = 0; s < count; s++) {
        const col = PALETTE[s % PALETTE.length];
        const value = data[i].values?.[s];
        const by = PAD.top + h - axis.inside(Math.max(0, value)) * h;
        const bh = PAD.top + h - axis.inside(Math.min(0, value)) * h - by;
        if (!(bh > 0)) continue;
        const bx = PAD.left + i * layout.slot + layout.pad + s * (layout.bar + layout.innerGap);
        ctx.globalAlpha = this.focus(i);
        roundRect(
          ctx,
          bx,
          by,
          layout.bar,
          bh,
          barCorners(layout.bar, bh, this.barRadius, value < 0 ? "down" : "up"),
        );
        ctx.fillStyle = col.a;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
