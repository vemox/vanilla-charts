import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  barCorners,
  maxOf,
  minOf,
  roundRect,
  slotAt,
  strokeLine,
} from "../core.ts";

type Row = Record<string, any>;

/** Volume bars with a price line. Rows: `{ x, values }`. */
export class SparkComboChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Spark Combo", "sparkcombo", {
      streamable: true,
      showStats: false,
      mini: true,
      ...options,
    });
    this.nameSeries(["Bars", "Line"], [6, 4]);
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++)
      this.data.push({
        x: i + 1,
        values: [Math.round(Math.random() * 60 + 20), Math.round(Math.random() * 40 + 40)],
      });
  }

  override addData(): void {
    this.data.push({
      x: this.nextX(),
      values: [Math.round(Math.random() * 60 + 20), Math.round(Math.random() * 40 + 40)],
    });
    if (this.data.length > 20) this.data.shift();
  }

  override shape(row: Row, index: number): Row {
    return {
      ...super.shape(row, index),
      bar: Math.max(0, Number(row.values?.[0]) || 0),
      line: Number(row.values?.[1]) || 0,
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.unhidden([
      { label: `${this.series[0]} ${this.fmt(item.bar)}`, color: PALETTE[6].a },
      { label: `${this.series[1]} ${this.fmt(item.line)}`, color: PALETTE[4].a },
    ]);
  }

  override updateHover(): void {
    this.hoverIdx = slotAt(this.mx, 0, this.w, this.data.length);
  }

  override render(): void {
    const data = this.rows();

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w,
      h = this.h;
    const maxBar = maxOf(data.map((d: Row) => d.bar)) * 1.2 || 1;
    const slot = w / this.data.length;
    const barW = Math.max(1, Math.floor(slot * 0.62));
    for (let i = 0; i < this.data.length; i++) {
      const bh = (data[i].bar / maxBar) * h * 0.6;
      ctx.globalAlpha = this.focus(i);
      ctx.fillStyle = this.wash(PALETTE[6].a, 0.6 * this.strength(0));
      const left = i * slot + (slot - barW) / 2;
      roundRect(ctx, left, h - bh, barW, bh, barCorners(barW, bh, 2, "up"));
      if (bh > 0 && this.strength(0) > 0) ctx.fill();
    }
    ctx.globalAlpha = 1;
    const vals = data.map((d: Row) => d.line);
    const maxL = maxOf(vals),
      minL = minOf(vals);
    const pts: Point[] = [];
    for (let j = 0; j < this.data.length; j++) {
      const x = j * slot + slot / 2;
      const y = 4 + h * 0.5 - ((data[j].line - minL) / (maxL - minL || 1)) * (h * 0.45);
      pts.push({ x: x, y: y });
    }
    if (this.strength(1) === 0) return;
    strokeLine(ctx, pts, this.pale(PALETTE[4].a, 1), this.lineWidth, "smooth");
    pts.forEach((point, i) =>
      this.drawCursorDot(point.x, point.y, PALETTE[4].a, this.lit(i) * this.strength(1)),
    );
  }
}
