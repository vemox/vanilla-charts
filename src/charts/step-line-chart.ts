import { type Scale, ChartBase, PALETTE, clamp, type ChartOptions, type TooltipRow } from "../core.ts";
import { nearestStepHit } from "../lod.ts";

type Row = Record<string, any>;

export class StepLineChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Step Line Chart", "stepline", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [6]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    let v = 30;
    for (let i = 0; i < 12; i++) {
      v = clamp(v + (Math.random() - 0.5) * 20, 5, 80);
      this.data.push({ x: i + 1, y: v });
    }
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[6].a }];
  }

  private axis(): Scale {
    return this.valueScale(this.rows().map((row) => row.y));
  }

  override updateHover(): void {
    const PAD = this.pad;
    this.hit = null;
    const n = this.data.length;
    if (n < 1) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const rows = this.rows();
    const axis = this.axis();
    const hit = nearestStepHit(
      this.mx,
      this.my,
      n,
      (i: number) => PAD.left + (n === 1 ? 0 : (i / (n - 1)) * w),
      (i: number) => PAD.top + h - axis.at(rows[i].y) * h,
      12,
    );
    if (!hit) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = hit.sourceIndex;
    this.hit = {
      datum: rows[hit.sourceIndex],
      sourceIndex: hit.sourceIndex,
      markType: "step",
      distancePx: hit.dist,
      anchorX: hit.x,
      anchorY: hit.y,
    };
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.axis();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const col = PALETTE[6];
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      const y = PAD.top + h - axis.at(data[i].y) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let p = 1; p < pts.length; p++) {
      ctx.lineTo(pts[p].x, pts[p - 1].y);
      ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    for (let q = 0; q < pts.length; q++) {
      const hov = q === this.hoverIdx;
      ctx.beginPath();
      ctx.arc(pts[q].x, pts[q].y, hov ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = col.a;
      ctx.fill();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
