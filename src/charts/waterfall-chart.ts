import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type TooltipRow,
  bandLayout,
  barCorners,
  fitRadius,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** How gains and losses lead from start to end. Rows: `{ label, value }` and `{ label, total }`. */
export class WaterfallChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Waterfall Chart", "waterfall", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.fixLegend([
      { label: "Increase", color: "var(--cc-series-3)" },
      { label: "Decrease", color: "var(--cc-series-4)" },
      { label: "Total", color: "var(--cc-series-7)" },
    ]);
    this.start();
  }

  override initData(): void {
    const steps = ["New", "Upsell", "Downgrade", "Churn"].map((label, i) => ({
      label,
      value: Math.round((Math.random() * 30 + 8) * (i < 2 ? 1 : -1)),
    }));
    this.data = [{ label: "Start", value: 100, total: true }, ...steps, { label: "End", total: true }];
  }

  /**
   * `value` is a change. A `total` row starts from zero: with a `value` it sets
   * the level, without one it shows the running sum.
   */
  protected override rows(): Row[] {
    let run = 0;
    return super.rows().map((row) => {
      const start = row.total ? 0 : run;
      run = row.total ? (Number.isFinite(row.value) ? row.value : run) : run + (Number(row.value) || 0);
      return { ...row, start, end: run, delta: run - start, total: !!row.total };
    });
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      {
        label: item.total ? this.fmt(item.end) : (item.delta > 0 ? "+" : "") + this.fmt(item.delta),
        color: PALETTE[item.total ? 6 : item.delta >= 0 ? 2 : 3].a,
      },
    ];
  }

  protected override seriesOf(index: number): number {
    return this.kind(this.rows()[index]);
  }

  private kind(row: Row | undefined): number {
    return row?.total ? 2 : row?.delta >= 0 ? 0 : 1;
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
    const axis = this.valueScale(data.flatMap((d: Row) => [d.start, d.end]));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.66);
    const barW = band.size;
    const yFor = (v: any) => PAD.top + h - axis.at(v) * h;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];

      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;
      const yTop = yFor(Math.max(d.start, d.end)),
        yBot = yFor(Math.min(d.start, d.end));
      const bh = Math.max(yBot - yTop, 1);
      const col = d.total ? PALETTE[6] : d.delta >= 0 ? PALETTE[2] : PALETTE[3];
      const s = this.kind(d);
      ctx.globalAlpha = this.focus(i);
      roundRect(
        ctx,
        bx,
        yTop,
        barW,
        bh,
        d.total ? barCorners(barW, bh, this.barRadius, d.end < 0 ? "down" : "up") : fitRadius(barW, bh, 2),
      );
      ctx.fillStyle = this.pale(col.a, s);
      if (this.strength(s) > 0) ctx.fill();
      ctx.globalAlpha = 1;
      if (i < this.data.length - 1) {
        const nx = PAD.left + (i + 1) * band.slot + (band.slot - barW) / 2;
        const y = yFor(d.end) - (d.end >= d.start ? 0 : 1);
        const next = this.kind(data[i + 1]);
        const ends = this.strength(s) < this.strength(next) ? s : next;
        if (this.strength(ends) > 0) this.rule(bx + barW, y, nx, y, this.pale(this.theme.hairline, ends));
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
