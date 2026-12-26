import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  densityOf,
  drawSmoothPath,
  maxOf,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

/** A smooth estimate of one distribution. Rows: `{ value }`. */
export class DensityPlotChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Density Plot", "density", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [6]);
    // No value axis: a density has no unit a reader would look up.
    if (options?.padding?.left == null) this.pad.left = 16;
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
    const all = this.rows();
    return this.derived(all, `${domain}`, () => {
      const values = all.map((row) => row.value);
      const shape = densityOf(values, 80, domain?.[0], domain?.[1]);
      if (!shape) return [];
      return shape.curve.map((y, i) => ({ x: shape.lo + (i / 79) * (shape.hi - shape.lo), y }));
    });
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
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right, this.curve().length);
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
    const axis = this.valueScale(data.map((d: Row) => d.y));
    this.rule(PAD.left, PAD.top + h, PAD.left + w, PAD.top + h, this.theme.gridStrong);
    const col = PALETTE[6];
    const pts: Point[] = [];
    for (let i = 0; i < data.length; i++) {
      const x = PAD.left + (i / (data.length - 1)) * w;
      const y = PAD.top + h - axis.at(data[i].y) * h;
      pts.push({ x: x, y: y });
    }
    const grad = this.washDown(col.a, PAD.top, PAD.top + h, 0.36);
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
    this.drawRoundX(PAD.left, PAD.top + h, w, data[0].x, last.x);
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
      this.drawCursorDot(
        x,
        this.between(cursor.at, (i) => pts[i].y),
        col.a,
        cursor.alpha,
      );
    }
  }
}
