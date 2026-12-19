import {
  type Scale,
  ChartBase,
  PALETTE,
  rgba,
  roundRect,
  groupedBarLayout,
  fitRadius,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class GroupedBarChart extends ChartBase<Row> {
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
    const PAD = this.pad;
    this.hit = null;
    if (this.data.length === 0) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const count = this.series.length;
    const axis = this.axis();
    const layout = groupedBarLayout(w, this.data.length, count);
    this.hoverIdx = -1;
    for (let g = 0; g < rows.length; g++) {
      const gvals = rows[g].values || [];
      for (let k = 0; k < gvals.length; k++) {
        const by = PAD.top + h - axis.inside(Math.max(0, gvals[k])) * h;
        const bh = PAD.top + h - axis.inside(Math.min(0, gvals[k])) * h - by;
        const bx = PAD.left + g * layout.slot + layout.pad + k * (layout.bar + layout.innerGap);
        if (this.mx >= bx && this.mx <= bx + layout.bar && this.my >= by && this.my <= by + bh) {
          this.hoverIdx = g;
          this.hit = {
            datum: rows[g],
            sourceIndex: g,
            seriesIndex: k,
            markType: "bar",
            distancePx: 0,
            anchorX: bx + layout.bar / 2,
            anchorY: by + bh / 2,
          };
          return;
        }
      }
    }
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
      const hovGroup = i === this.hoverIdx;
      for (let s = 0; s < count; s++) {
        const col = PALETTE[s % PALETTE.length];
        const value = data[i].values?.[s];
        const by = PAD.top + h - axis.inside(Math.max(0, value)) * h;
        const bh = PAD.top + h - axis.inside(Math.min(0, value)) * h - by;
        if (!(bh > 0)) continue;
        const bx = PAD.left + i * layout.slot + layout.pad + s * (layout.bar + layout.innerGap);
        const grad = ctx.createLinearGradient(0, by, 0, by + bh);
        grad.addColorStop(0, col.a);
        grad.addColorStop(1, rgba(col.b, 0.75));
        ctx.globalAlpha = hovGroup ? 1 : 0.88;
        roundRect(ctx, bx, by, layout.bar, bh, fitRadius(layout.bar, bh, this.barRadius));
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
