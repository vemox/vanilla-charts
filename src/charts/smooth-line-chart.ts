import {
  type Scale,
  ChartBase,
  PALETTE,
  drawSmoothPath,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";
import { nearestSmoothSeries, nearestSeriesSegment, decimateUnion } from "../lod.ts";

type Row = Record<string, any>;

/** Entry `s` of `values`. A row without `values` is one series from `y` or `value`. */
function valueOf(row: Row, s: number): number {
  const v = row.values ? row.values[s] : s === 0 ? row.y : NaN;
  return typeof v === "number" ? v : NaN;
}

export class SmoothLineChart extends ChartBase<Row> {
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
    return this.valueScale(
      this.rows().flatMap((row) => row.values ?? [row.y]),
      1.05,
    );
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
    const PAD = this.pad;
    this.hit = null;
    const n = this.data.length;
    if (n < 2) {
      this.hoverIdx = -1;
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const rows = this.rows();
    const count = this.seriesCount();
    const axis = this.axis();
    const xAt = (i: number) => PAD.left + (i / (n - 1)) * w;
    const yAt = (s: number, i: number) => PAD.top + h - axis.at(valueOf(rows[i], s)) * h;
    const hit =
      n <= 64
        ? nearestSmoothSeries(this.mx, this.my, n, xAt, yAt, count, 16)
        : nearestSeriesSegment(
            this.mx,
            this.my,
            decimateUnion(
              n,
              count,
              (s: number, i: number) => valueOf(rows[i], s),
              Math.max(8, Math.ceil(w * 2)),
            ),
            xAt,
            yAt,
            count,
            14,
          );
    if (!hit) {
      this.hoverIdx = -1;
      return;
    }
    this.hoverIdx = hit.sourceIndex;
    this.hit = {
      datum: rows[hit.sourceIndex],
      sourceIndex: hit.sourceIndex,
      seriesIndex: hit.seriesIndex,
      sourceRange: [hit.left, hit.right],
      markType: "smooth",
      distancePx: hit.dist,
      anchorX: hit.x,
      anchorY: hit.y,
      aggregated: hit.right - hit.left > 1,
      aggregateCount: hit.right - hit.left + 1,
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
    const count = this.seriesCount();
    const axis = this.axis();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    for (let s = 0; s < count; s++) {
      const col = PALETTE[s % PALETTE.length];
      const pts = [];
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
      ctx.lineWidth = this.lineWidth * 1.2;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
      if (this.hoverIdx >= 0) {
        const hp = {
          x: PAD.left + (this.hoverIdx / (this.data.length - 1)) * w,
          y: PAD.top + h - axis.at(valueOf(data[this.hoverIdx], s)) * h,
        };
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = this.theme.bg;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = col.a;
        ctx.stroke();
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
