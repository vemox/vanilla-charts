import {
  sumOf,
  ChartBase,
  PALETTE,
  roundRect,
  bandLayout,
  fitRadius,
  hitColumn,
  nearestSeriesSegment,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class ParetoChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Pareto Chart", "paretochart", { streamable: false, showStats: false, ...options });
    this.labelMode = "slot";
    this.nameSeries(["Value", "Running share"], [0, 7]);
    this.start();
  }

  override initData(): void {
    this.data = ["Scratch", "Dent", "Wrong part", "Missing screw", "Color", "Other"].map((label) => ({
      label,
      value: Math.round(Math.random() ** 2 * 80 + 6),
    }));
  }

  /** Largest first, with the running share of the total. */
  protected override rows(): Row[] {
    const sorted = [...super.rows()].sort((a, b) => b.value - a.value);
    const total = sumOf(sorted.map((row) => row.value)) || 1;
    let sum = 0;
    return sorted.map((row) => ({ ...row, cumPct: ((sum += row.value) / total) * 100 }));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: this.fmt(item.value), color: PALETTE[0].a },
      { label: Math.round(item.cumPct) + "% so far", color: PALETTE[7].a },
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
      data.map((d: Row) => d.value),
      1.2,
    );
    const band = bandLayout(w, data.length, 0.7);
    const bar = hitColumn(
      this.mx,
      this.my,
      PAD.left,
      PAD.top + h,
      w,
      data.length,
      (i: number) => PAD.top + h - axis.at(data[i].value) * h,
      0.7,
    );
    if (bar >= 0) {
      this.hoverIdx = bar;
      return;
    }
    const idx = [];
    for (let i = 0; i < data.length; i++) idx.push(i);
    const line = nearestSeriesSegment(
      this.mx,
      this.my,
      idx,
      (i: number) => PAD.left + i * band.slot + band.slot / 2,
      (_s: number, i: number) => PAD.top + h - (data[i].cumPct / 100) * h,
      1,
      10,
    );
    this.hoverIdx = line ? line.sourceIndex : -1;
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
      1.2,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const band = bandLayout(w, this.data.length, 0.7);
    const barW = band.size;
    const col = PALETTE[0];
    for (let i = 0; i < this.data.length; i++) {
      const bh = axis.at(data[i].value) * h;
      const bx = PAD.left + i * band.slot + (band.slot - barW) / 2,
        by = PAD.top + h - bh;
      if (!Number.isFinite(bh)) continue;
      const hov = i === this.hoverIdx;
      const grad = ctx.createLinearGradient(0, by, 0, PAD.top + h);
      grad.addColorStop(0, col.a);
      grad.addColorStop(1, col.b);
      ctx.globalAlpha = hov ? 1 : 0.9;
      roundRect(ctx, bx, by, barW, bh, fitRadius(barW, bh, this.barRadius * 0.75));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const col2 = PALETTE[7];
    const pts = [];
    for (let j = 0; j < this.data.length; j++) {
      const x = PAD.left + j * band.slot + band.slot / 2;
      const y = PAD.top + h - (data[j].cumPct / 100) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      k === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.strokeStyle = col2.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    for (let m = 0; m < pts.length; m++) {
      const hov2 = m === this.hoverIdx;
      ctx.beginPath();
      ctx.arc(pts[m].x, pts[m].y, hov2 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = col2.a;
      ctx.fill();
    }
    const y80 = PAD.top + h - (80 / 100) * h;
    ctx.strokeStyle = this.theme.hairline;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(PAD.left, y80);
    ctx.lineTo(PAD.left + w, y80);
    ctx.stroke();
    ctx.setLineDash([]);
    this.drawXLabels(
      PAD.left,
      PAD.top + h,
      w,
      data.map((d) => d.label),
    );
  }
}
