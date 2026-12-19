import {
  ChartBase,
  PALETTE,
  clamp,
  rgba,
  drawSmoothPath,
  fillSmoothBand,
  hitEvenRibbon,
  type ChartOptions,
  type TooltipRow,
} from "../core.ts";

type Row = Record<string, any>;

export class RangeAreaChart extends ChartBase<Row> {
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Range Area Chart", "rangearea", {
      streamable: true,
      showStats: false,
      maxPts: 20,
      ...options,
    });
    this.nameSeries(["Range", "Value"], [6, 7]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++) this.addData();
  }

  override addData(): void {
    const last = this.data[this.data.length - 1]?.value ?? 50;
    const value = Math.round(clamp(last + (Math.random() - 0.5) * 10, 25, 80));
    this.data.push({
      x: this.nextX(),
      value,
      low: Math.round(value - 6 - Math.random() * 10),
      high: Math.round(value + 6 + Math.random() * 10),
    });
    if (this.data.length > this.maxPts) this.data.shift();
  }

  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    const avg = base.value ?? (row.low + row.high) / 2;
    return { ...base, avg, min: row.low ?? avg, max: row.high ?? avg };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return [
      { label: this.fmt(item.avg), color: PALETTE[7].a },
      { label: `${this.fmt(item.min)} – ${this.fmt(item.max)}`, color: PALETTE[6].a },
    ];
  }

  override updateHover(): void {
    const PAD = this.pad;
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    if (this.data.length < 2 || !(w > 0) || !(h > 0)) {
      this.hoverIdx = -1;
      return;
    }
    const rows = this.rows();
    const axis = this.valueScale(
      rows.flatMap((d: Row) => [d.min, d.max]),
      1.1,
    );
    const base = PAD.top + h;
    this.hoverIdx = hitEvenRibbon(
      this.mx,
      this.my,
      rows.length,
      PAD.left,
      w,
      (i: number) => base - axis.at(rows[i].max) * h,
      (i: number) => base - axis.at(rows[i].min) * h,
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
      data.flatMap((d: Row) => [d.min, d.max]),
      1.1,
    );
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const col = PALETTE[6];
    const topPts = [],
      botPts = [],
      avgPts = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      topPts.push({ x: x, y: PAD.top + h - axis.at(data[i].max) * h });
      botPts.push({ x: x, y: PAD.top + h - axis.at(data[i].min) * h });
      avgPts.push({ x: x, y: PAD.top + h - axis.at(data[i].avg) * h });
    }
    fillSmoothBand(ctx, topPts, botPts);
    ctx.fillStyle = rgba(col.a, 0.22);
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, avgPts);
    ctx.strokeStyle = PALETTE[7].a;
    ctx.lineWidth = this.lineWidth * 1.1;
    ctx.stroke();
    if (this.hoverIdx >= 0 && this.hoverIdx < avgPts.length) {
      const hp = avgPts[this.hoverIdx];
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.bg;
      ctx.fill();
      ctx.strokeStyle = PALETTE[7].a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
