import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  clamp,
  fixedScale,
  maxOf,
  minOf,
  niceScale,
  niceStep,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class DualAxisLineChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Dual-Axis Line", "dualaxis", { streamable: false, showStats: false, ...options });
    this.nameSeries(["Left axis", "Right axis"]);
    this.start();
  }

  override initData(): void {
    let revenue = 1000,
      rate = 3;
    this.data = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"].map((label) => {
      revenue = clamp(revenue + (Math.random() - 0.4) * 200, 300, 4000);
      rate = clamp(rate + (Math.random() - 0.5) * 1.2, 1, 9);
      return { label, values: [Math.round(revenue), +rate.toFixed(1)] };
    });
  }

  /** Left and right value axis. `yDomain` applies to the left one. */
  private axes(): [Scale, Scale] {
    const rows = this.rows();
    const right = rows.map((row) => row.values?.[1]);
    const left = this.valueScale(rows.map((row) => row.values?.[0]));
    const own = niceScale(Math.min(0, minOf(right)), Math.max(0, maxOf(right)));
    // Same number of steps as the left axis, so every grid line reads on both sides.
    let step = niceStep((own.hi - own.lo) / left.steps);
    for (let i = 0; i < 6 && own.lo + step * left.steps < own.hi - step * 1e-9; i++)
      step = niceStep(step * 1.3);
    const lo = Math.floor(own.lo / step + 1e-9) * step;
    return [
      left,
      lo + step * left.steps >= own.hi - step * 1e-9
        ? fixedScale(lo, lo + step * left.steps, left.steps)
        : own,
    ];
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series
      .slice(0, 2)
      .map((name, i) => ({ label: `${name}: ${this.fmt(item.values?.[i])}`, color: PALETTE[i].a }));
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right - 28, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;
    const FONT = this.font;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right - 28,
      h = this.h - PAD.top - PAD.bottom;
    const [left, right] = this.axes();
    this.drawYAxis(PAD.left, PAD.top, w, h, left);
    ctx.save();
    ctx.fillStyle = this.theme.muted;
    ctx.font = FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let g = 0; g <= right.steps; g++) {
      const v = right.lo + ((right.hi - right.lo) * g) / right.steps;
      ctx.fillText(
        this.tickText(v, (right.hi - right.lo) / right.steps),
        PAD.left + w + 10,
        PAD.top + h - (g / right.steps) * h,
      );
    }
    ctx.restore();
    const col1 = PALETTE[0],
      col2 = PALETTE[1];
    const pts1: Point[] = [],
      pts2: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      pts1.push({ x: x, y: PAD.top + h - left.at(data[i].values[0]) * h });
      pts2.push({ x: x, y: PAD.top + h - right.at(data[i].values[1]) * h });
    }
    ctx.beginPath();
    for (let p = 0; p < pts1.length; p++) {
      p === 0 ? ctx.moveTo(pts1[p].x, pts1[p].y) : ctx.lineTo(pts1[p].x, pts1[p].y);
    }
    ctx.strokeStyle = col1.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    ctx.beginPath();
    for (let p2 = 0; p2 < pts2.length; p2++) {
      p2 === 0 ? ctx.moveTo(pts2[p2].x, pts2[p2].y) : ctx.lineTo(pts2[p2].x, pts2[p2].y);
    }
    ctx.strokeStyle = col2.a;
    ctx.lineWidth = this.lineWidth;
    ctx.setLineDash(this.css.referenceDash);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let q = 0; q < this.data.length; q++) {
      const radius = this.swell(q);
      if (this.data.length > 40 && this.lit(q) === 0) continue;
      this.dot(pts1[q].x, pts1[q].y, radius, col1.a);
      this.dot(pts2[q].x, pts2[q].y, radius, col2.a);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
