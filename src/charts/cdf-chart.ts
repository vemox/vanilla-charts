import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  fixedScale,
  niceScale,
} from "../core.ts";

type Row = Record<string, any>;

/** The share of values at or below each point. Rows: `{ value }`. */
export class CDFChart extends ChartBase<Row> {
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "CDF Plot", "cdfplot", { streamable: false, showStats: false, ...options });
    this.nameSeries([], [5]);
    this.start();
  }

  override initData(): void {
    this.data = Array.from({ length: 200 }, () => ({
      value: ((Math.random() + Math.random() + Math.random()) / 3) * 100,
    }));
  }

  /** Raw `value` rows, or `x` with a ready-made `cum` in percent. */
  private curve(): Array<{ x: number; cum: number }> {
    const rows = this.data as Row[];
    if (typeof rows[0]?.cum === "number") return rows.map((row) => ({ x: row.x, cum: row.cum }));
    const xs = rows
      .map((row) => row.value ?? row.x)
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);
    return xs.map((x, i) => ({ x, cum: ((i + 1) / xs.length) * 100 }));
  }

  private axis(points: ReadonlyArray<{ x: number }>): Scale {
    const domain = this.options.xDomain;
    if (domain) return fixedScale(domain[0], domain[1]);
    return niceScale(points[0]?.x, points[points.length - 1]?.x);
  }

  override tooltipTitle(): string {
    const point = this.curve()[this.hoverIdx];
    return point ? `≤ ${this.fmt(point.x)}` : "";
  }

  override tooltipRows(): TooltipRow[] {
    const point = this.curve()[this.hoverIdx];
    return point ? [{ label: `${Math.round(point.cum)}% of values`, color: PALETTE[5].a }] : [];
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    const w = this.w - left - right;
    const rows = this.curve();
    const axis = this.axis(rows);
    this.hoverIdx = -1;
    if (this.mx < left - 12 || this.mx > left + w + 12) return;
    let near = Infinity;
    rows.forEach((row, i) => {
      const gap = Math.abs(this.mx - left - axis.at(row.x) * w);
      if (gap < near) {
        near = gap;
        this.hoverIdx = i;
      }
    });
  }

  override render(): void {
    const data = this.curve();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const axis = this.axis(data);
    this.drawGrid(PAD.left, PAD.top, w, h);
    this.drawYLabels(PAD.left, PAD.top, h, 100, 5, "", "%");
    this.openWipe({ x: PAD.left, w });
    const col = PALETTE[5];
    const pts: Point[] = [];
    for (let i = 0; i < data.length; i++) {
      const x = PAD.left + axis.at(data[i].x) * w;
      const y = PAD.top + h - (data[i].cum / 100) * h;
      pts.push({ x: x, y: y });
    }
    ctx.beginPath();
    for (let p = 0; p < pts.length; p++) {
      p === 0 ? ctx.moveTo(pts[p].x, pts[p].y) : ctx.lineTo(pts[p].x, pts[p].y);
    }
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const cursor = this.cursor();
    if (cursor) {
      const x = this.between(cursor.at, (i) => pts[i].x);
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
      this.drawCursorDot(
        x,
        this.between(cursor.at, (i) => pts[i].y),
        col.a,
        cursor.alpha,
      );
    }
    this.drawXAxis(PAD.left, PAD.top + h, w, axis);
  }
}
