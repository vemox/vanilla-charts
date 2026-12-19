import {
  meanOf,
  sumOf,
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  drawSmoothPath,
  hitEvenFill,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export interface KpiOptions extends ChartOptions {
  /** Numbers above the trend. Default: latest, average, and total of the rows. */
  figures?: ReadonlyArray<{ label: string; value: number | string }>;
}

export class KpiChart extends ChartBase<Row> {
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
    const PAD = this.pad;
    const top = 58,
      bottom = this.h - 24,
      w = this.w - PAD.left - PAD.right,
      h = bottom - top;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const axis = this.valueScale(
      rows.map((d: Row) => d.y),
      1.2,
    );
    this.hoverIdx = hitEvenFill(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => top + h - axis.at(rows[i].y) * h,
      bottom,
      8,
    );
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
      ctx.fillStyle = this.theme.fg;
      ctx.font = this.textFont(700, 12);
      ctx.textBaseline = "top";
      ctx.fillText(this.cut(kpis[i].label, segW - 8, ctx.font), xC, 6);
      ctx.fillStyle = PALETTE[6].a;
      ctx.font = this.textFont(800, 22);
      ctx.fillText(kpis[i].value, xC, 24);
      if (i < kpis.length - 1) {
        ctx.strokeStyle = this.theme.gridStrong;
        ctx.beginPath();
        ctx.moveTo(segW * (i + 1), 8);
        ctx.lineTo(segW * (i + 1), 46);
        ctx.stroke();
      }
    }
    if (this.data.length < 2) {
      this.drawEmpty(this.data.length === 0 ? "No data" : "Need at least two points");
      return;
    }
    const top = 58,
      bottom = this.h - 24;
    const w = this.w - PAD.left - PAD.right,
      h = bottom - top;
    const axis = this.valueScale(
      data.map((d: Row) => d.y),
      1.2,
    );
    const col = PALETTE[6];
    const pts = [];
    for (let i2 = 0; i2 < this.data.length; i2++) {
      const x = PAD.left + (i2 / (this.data.length - 1)) * w;
      const y = top + h - axis.at(data[i2].y) * h;
      pts.push({ x: x, y: y });
    }
    const grad = ctx.createLinearGradient(0, top, 0, bottom);
    grad.addColorStop(0, rgba(col.a, 0.4));
    grad.addColorStop(1, rgba(col.a, 0));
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
      const hov = p === this.hoverIdx;
      ctx.beginPath();
      ctx.arc(pts[p].x, pts[p].y, hov ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = hov ? this.theme.bg : col.a;
      ctx.fill();
      if (hov) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = col.a;
        ctx.stroke();
      }
    }
    this.drawRowLabels(PAD.left, bottom - 2, w);
  }
}
