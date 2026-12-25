import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  meanOf,
  pointAt,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

export interface KpiOptions extends ChartOptions {
  /** Numbers above the trend. Default: latest, average, and total of the rows. */
  figures?: ReadonlyArray<{ label: string; value: number | string }>;
}

export class KpiChart extends ChartBase<Row> {
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: KpiOptions) {
    super(container, "KPI Summary", "kpi", { maxPts: 5, showStats: false, ...options });

    this.start();
  }

  override initData(): void {
    let y = 25;
    this.data = Array.from({ length: 8 }, (_, i) => {
      y = clamp(y + (Math.random() - 0.5) * 10, 10, 40);
      return { label: `Week ${i + 1}`, y: Math.round(y) };
    });
    this.maxPts = 8;
  }

  /** Headline numbers: `options.figures`, else the latest value, the average, and the total. */
  private figures(): Array<{ label: string; value: string }> {
    const given = (this.options as KpiOptions).figures;
    if (given) return given.map(({ label, value }) => ({ label, value: this.short(value) }));
    const values = this.rows().map((row) => row.y);
    return [
      { label: "Latest", value: this.short(values[values.length - 1]) },
      { label: "Average", value: this.short(meanOf(values)) },
      { label: "Total", value: this.short(sumOf(values)) },
    ];
  }

  override addData(): void {
    const last = this.data[this.data.length - 1];
    const week = Number(/\d+/.exec(last.label)?.[0]) + 1;
    this.data.push({
      label: `Week ${week}`,
      y: Math.round(clamp(last.y + (Math.random() - 0.5) * 10, 10, 40)),
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [{ label: this.fmt(item.y), color: PALETTE[6].a }];
  }

  override updateHover(): void {
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right, this.data.length);
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const kpis = this.figures();
    const segW = this.w / Math.max(1, kpis.length);
    ctx.textAlign = "center";
    for (let i = 0; i < kpis.length; i++) {
      const xC = segW * i + segW / 2;
      ctx.fillStyle = this.theme.muted;
      ctx.font = this.textFont(500, 11.5);
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(kpis[i].label, segW - 8, ctx.font), xC, 6);
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 22);
      ctx.fillText(kpis[i].value, xC, 23);
      if (i < kpis.length - 1) {
        this.rule(segW * (i + 1), 8, segW * (i + 1), 44, this.theme.gridStrong);
      }
    }
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const top = 66,
      bottom = this.h - 26;
    const w = this.w - PAD.left - PAD.right,
      h = bottom - top;
    const axis = this.valueScale(data.map((d: Row) => d.y));
    const col = PALETTE[6];
    const pts: Point[] = [];
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const x = PAD.left + (i2 / (this.data.length - 1)) * w;
      const y = top + h - axis.at(data[i2].y) * h;
      pts.push({ x: x, y: y });
    }
    const grad = this.washDown(col.a, top, bottom, 0.3);
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, bottom);
    ctx.lineTo(pts[0].x, bottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, pts);
    ctx.strokeStyle = col.a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    for (let p = 0; p < pts.length; p++) {
      if (pts.length <= 24 || this.lit(p) > 0) this.dot(pts[p].x, pts[p].y, this.swell(p), col.a);
    }
    this.rule(PAD.left, bottom, PAD.left + w, bottom, this.theme.gridStrong);
    this.drawRowLabels(PAD.left, bottom, w);
  }
}
