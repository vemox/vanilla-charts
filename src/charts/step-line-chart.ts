import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  clamp,
  crisp,
  hair,
  stepAt,
} from "../core.ts";
import {} from "../lod.ts";

type Row = Record<string, any>;

export class StepLineChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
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
    const { left, right } = this.pad;
    this.hoverIdx = stepAt(this.mx, left, this.w - left - right, this.data.length);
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
    const pts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = crisp(PAD.left + (i / (this.data.length - 1)) * w, this.lineWidth);
      const y = crisp(PAD.top + h - axis.at(data[i].y) * h, this.lineWidth);
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let p = 1; p < pts.length; p++) {
      ctx.lineTo(pts[p].x, pts[p - 1].y);
      ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = hair(this.lineWidth);
    ctx.lineJoin = "miter";
    ctx.stroke();
    pts.forEach((point, i) => {
      if (pts.length > 60 && this.lit(i) === 0) return;
      if (Number.isFinite(point.y)) this.dot(point.x, point.y, this.swell(i), col.a);
    });
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
