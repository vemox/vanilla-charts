import {
  niceScale,
  type Scale,
  fixedScale,
  ChartBase,
  PALETTE,
  nearestSeriesSegment,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class CDFChart extends ChartBase<Row> {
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
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.curve();
    const axis = this.axis(rows);
    const idx: number[] = [];
    for (let i = 0; i < rows.length; i++) idx.push(i);
    const base = PAD.top + h;
    const hit = nearestSeriesSegment(
      this.mx,
      this.my,
      idx,
      (i: number) => PAD.left + axis.at(rows[i].x) * w,
      (_s: number, i: number) => base - (rows[i].cum / 100) * h,
      1,
      14,
    );
    this.hoverIdx = hit ? hit.sourceIndex : -1;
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
    const col = PALETTE[5];
    const pts = [];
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
    this.drawXAxis(PAD.left, PAD.top + h, w, axis);
  }
}
