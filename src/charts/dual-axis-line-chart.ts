import {
  niceScale,
  type Scale,
  minOf,
  ChartBase,
  PALETTE,
  clamp,
  hitEvenSeries,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class DualAxisLineChart extends ChartBase<Row> {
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
    return [
      this.valueScale(rows.map((row) => row.values?.[0])),
      niceScale(Math.min(0, minOf(right)), Math.max(0, maxOf(right)) * 1.1),
    ];
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.series
      .slice(0, 2)
      .map((name, i) => ({ label: `${name}: ${this.fmt(item.values?.[i])}`, color: PALETTE[i].a }));
  }

  override updateHover(): void {
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right - 40,
      h = this.h - PAD.top - PAD.bottom;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const [left, right] = this.axes();
    const base = PAD.top + h;
    this.hoverIdx = hitEvenSeries(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      2,
      (s: number, i: number) => base - (s === 0 ? left : right).at(rows[i].values[s]) * h,
      14,
    );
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
    const w = this.w - PAD.left - PAD.right - 40,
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
      ctx.fillText(this.short(v), PAD.left + w + 10, PAD.top + h - (g / right.steps) * h);
    }
    ctx.restore();
    const col1 = PALETTE[0],
      col2 = PALETTE[1];
    const pts1 = [],
      pts2 = [];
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
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let q = 0; q < this.data.length; q++) {
      const hov = q === this.hoverIdx;
      ctx.beginPath();
      ctx.arc(pts1[q].x, pts1[q].y, hov ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = col1.a;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pts2[q].x, pts2[q].y, hov ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = col2.a;
      ctx.fill();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
