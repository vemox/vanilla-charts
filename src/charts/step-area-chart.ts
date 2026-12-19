import { ChartBase, PALETTE, clamp, rgba, hitEvenStep, type ChartOptions, type TooltipRow } from "../core.ts";

type Row = Record<string, any>;

export class StepAreaChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Step Area Chart", "steparea", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [2]);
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
    return [{ label: this.fmt(item.y), color: PALETTE[2].a }];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const data = this.rows();
    if (data.length < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.y),
      1.15,
    );
    this.hoverIdx = hitEvenStep(
      this.mx,
      this.my,
      data.length,
      PAD.left,
      w,
      (i: number) => PAD.top + h - axis.at(data[i].y) * h,
      PAD.top + h - axis.inside(0) * h,
      8,
    );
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
    const axis = this.valueScale(
      data.map((d: Row) => d.y),
      1.15,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const col = PALETTE[2];
    const pts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      const y = PAD.top + h - axis.at(data[i].y) * h;
      pts.push({ x: x, y: y });
    }
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
    grad.addColorStop(0, rgba(col.a, 0.4));
    grad.addColorStop(1, rgba(col.a, 0));
    ctx.beginPath();
    const base = PAD.top + h - axis.inside(0) * h;
    ctx.moveTo(pts[0].x, base);
    ctx.lineTo(pts[0].x, pts[0].y);
    for (let p = 1; p < pts.length; p++) {
      ctx.lineTo(pts[p].x, pts[p - 1].y);
      ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.lineTo(pts[pts.length - 1].x, base);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let p2 = 1; p2 < pts.length; p2++) {
      ctx.lineTo(pts[p2].x, pts[p2 - 1].y);
      ctx.lineTo(pts[p2].x, pts[p2].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    if (this.hoverIdx >= 0) {
      const hp = pts[this.hoverIdx];
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
