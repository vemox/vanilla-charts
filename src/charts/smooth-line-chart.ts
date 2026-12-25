import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  drawSmoothPath,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Entry `s` of `values`. A row without `values` is one series from `y` or `value`. */
function valueOf(row: Row, s: number): number {
  const v = row.values ? row.values[s] : s === 0 ? row.y : NaN;
  return typeof v === "number" ? v : NaN;
}

export class SmoothLineChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Smooth Trend Lines", "smooth", { streamable: false, showStats: false, ...options });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const wave = (i: number, phase: number, swing: number, base: number) =>
      Math.round(base + Math.sin((i / 12) * Math.PI * 2 + phase) * swing + Math.random() * 60);
    this.data = months.map((label, i) => ({
      label,
      values: [wave(i, 0, 350, 900), wave(i, 2, 300, 1100), wave(i, 4, 250, 700)],
    }));
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => row.values ?? [row.y]));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const values = item.values ?? [item.y];
    return this.series.map((name, i) => ({
      label: `${name}: ${this.fmt(values[i])}`,
      color: PALETTE[i % PALETTE.length].a,
    }));
  }

  private seriesCount(): number {
    return Math.max(1, this.series.length);
  }

  override updateHover(): void {
    const { left, right, top, bottom } = this.pad;
    const n = this.data.length;
    const w = this.w - left - right;
    const h = this.h - top - bottom;
    const rows = this.rows();
    const axis = this.axis();
    this.hoverIdx = pointAt(this.mx, left, w, n);
    this.hitSeries(
      "smooth",
      left + (this.hoverIdx / (n - 1)) * w,
      this.seriesCount(),
      (s) => top + h - axis.at(valueOf(rows[this.hoverIdx], s)) * h,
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
    const count = this.seriesCount();
    const axis = this.axis();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const pts: Point[] = [];
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const y = PAD.top + h - axis.at(valueOf(data[i], s)) * h;
        if (Number.isFinite(y)) pts.push({ x, y });
      }
      if (pts.length < 2) continue;
      ctx.save();
      ctx.beginPath();
      drawSmoothPath(ctx, pts);
      ctx.strokeStyle = col.a;
      ctx.lineWidth = this.lineWidth;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
      for (let s = 0; s < count; s++) {
        const y = this.between(cursor.at, (i) => PAD.top + h - axis.at(valueOf(data[i], s)) * h);
        this.drawCursorDot(x, y, PALETTE[s % PALETTE.length].a, cursor.alpha);
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
