import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  clamp,
  drawSmoothPath,
  fillSmoothBand,
  pointAt,
} from "../core.ts";

type Row = Record<string, any>;

export class RangeAreaChart extends ChartBase<Row> {
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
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
    const { left, right } = this.pad;
    this.hoverIdx = pointAt(this.mx, left, this.w - left - right, this.data.length);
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
    const axis = this.valueScale(data.flatMap((d: Row) => [d.min, d.max]));
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const col = PALETTE[6];
    const topPts: Point[] = [],
      botPts: Point[] = [],
      avgPts: Point[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const x = PAD.left + (i / (this.data.length - 1)) * w;
      topPts.push({ x: x, y: PAD.top + h - axis.at(data[i].max) * h });
      botPts.push({ x: x, y: PAD.top + h - axis.at(data[i].min) * h });
      avgPts.push({ x: x, y: PAD.top + h - axis.at(data[i].avg) * h });
    }
    fillSmoothBand(ctx, topPts, botPts);
    ctx.fillStyle = this.wash(col.a, 0.22);
    ctx.fill();
    ctx.beginPath();
    drawSmoothPath(ctx, avgPts);
    ctx.strokeStyle = PALETTE[7].a;
    ctx.lineWidth = this.lineWidth;
    ctx.stroke();
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
      const y = this.between(cursor.at, (i) => avgPts[i].y);
      this.drawCursorDot(x, y, PALETTE[7].a, cursor.alpha);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
