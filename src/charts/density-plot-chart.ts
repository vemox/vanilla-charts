import {
  densityOf,
  fixedScale,
  ChartBase,
  PALETTE,
  rgba,
  drawSmoothPath,
  hitEvenFill,
  maxOf,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class DensityPlotChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Density Plot", "density", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [6]);
    this.start();
  }

  override initData(): void {
    const centers = [35 + Math.random() * 10, 65 + Math.random() * 10];
    this.data = Array.from({ length: 160 }, (_, i) => ({
      value: centers[i % 5 < 3 ? 0 : 1] + (Math.random() + Math.random() + Math.random() - 1.5) * 18,
    }));
  }

  /** Raw `value` rows become a kernel density. Rows with `x` and `y` are drawn as they are. */
  private curve(): Array<{ x: number; y: number }> {
    const rows = this.data as Row[];
    if (typeof rows[0]?.y === "number") return rows.map((row, i) => ({ x: Number(row.x ?? i), y: row.y }));
    const domain = this.options.xDomain;
    const shape = densityOf(
      rows.map((row) => row.value),
      80,
      domain?.[0],
      domain?.[1],
    );
    if (!shape) return [];
    return shape.curve.map((y, i) => ({ x: shape.lo + (i / 79) * (shape.hi - shape.lo), y }));
  }

  override hoverCount(): number {
    return this.curve().length;
  }

  override tooltipTitle(): string {
    const point = this.curve()[this.hoverIdx];
    return point ? this.fmt(+point.x.toPrecision(4)) : "";
  }

  override tooltipRows(): TooltipRow[] {
    const points = this.curve();
    const peak = maxOf(points.map((p) => p.y)) || 1;
    const point = points[this.hoverIdx];
    return point
      ? [{ label: `${Math.round((point.y / peak) * 100)}% of the peak`, color: PALETTE[6].a }]
      : [];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (!(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.curve();
    const axis = this.valueScale(
      rows.map((d: Row) => d.y),
      1.15,
    );
    const base = PAD.top + h;
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => base - axis.at(rows[i].y) * h,
      base,
      8,
    );
  }

  override render(): void {
    const data = this.curve();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (data.length < 2) {
      this.drawEmpty(data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.valueScale(
      data.map((d: Row) => d.y),
      1.15,
    );
    this.drawGrid(PAD.left, PAD.top, w, h, axis.steps);
    const col = PALETTE[6];
    const pts = [];
    for (let i = 0; i < data.length; i++) {
      const x = PAD.left + (i / (data.length - 1)) * w;
      const y = PAD.top + h - axis.at(data[i].y) * h;
      pts.push({ x: x, y: y });
    }
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + h);
    grad.addColorStop(0, rgba(col.a, 0.5));
    grad.addColorStop(1, rgba(col.a, 0));
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, PAD.top + h);
    ctx.lineTo(pts[0].x, PAD.top + h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const last = data[data.length - 1];
    this.drawXAxis(PAD.left, PAD.top + h, w, fixedScale(data[0].x, last.x));
    if (this.hoverIdx >= 0 && this.hoverIdx < pts.length) {
      const hp = pts[this.hoverIdx];
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.strokeStyle = col.a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
