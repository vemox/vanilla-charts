import {
  ChartBase,
  PALETTE,
  roundRect,
  bandLayout,
  fitRadius,
  hitColumnSpan,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class WaterfallChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Waterfall Chart", "waterfall", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.setLegend([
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
      data.flatMap((d: Row) => [d.start, d.end]),
      1.15,
    );
    const yFor = (v: number) => PAD.top + h - axis.at(v) * h;
    this.hoverIdx = hitColumnSpan(
      this.mx,
      this.my,
      PAD.left,
      w,
      data.length,
      (i: number) => yFor(Math.max(data[i].start, data[i].end)),
      (i: number) => yFor(Math.min(data[i].start, data[i].end)),
      0.66,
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
      data.flatMap((d: Row) => [d.start, d.end]),
      1.15,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.66);
    const barW = band.size;
    const yFor = (v: any) => PAD.top + h - axis.at(v) * h;
    for (let i = 0; i < this.data.length; i++) {
      const d = data[i];
      const hov = i === this.hoverIdx;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2;
      const yTop = yFor(Math.max(d.start, d.end)),
        yBot = yFor(Math.min(d.start, d.end));
      const bh = Math.max(yBot - yTop, 1);
      const col = d.total ? PALETTE[6] : d.delta >= 0 ? PALETTE[2] : PALETTE[3];
      const grad = ctx.createLinearGradient(0, yTop, 0, yBot);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.globalAlpha = hov ? 1 : 0.9;
      roundRect(ctx, bx, yTop, barW, bh, fitRadius(barW, bh, this.barRadius));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (i < this.data.length - 1) {
        const nx = PAD.left + (i + 1) * band.slot + (band.slot - barW) / 2;
        ctx.strokeStyle = this.theme.hairline;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx + barW, yFor(d.end));
        ctx.lineTo(nx, yFor(d.end));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
