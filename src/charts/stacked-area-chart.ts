import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  fillArea,
  pointAt,
  strokeLine,
  sumOf,
} from "../core.ts";

type Row = Record<string, any>;

/** Series stacked into a moving total. Rows: `{ x, values }`. */
export class StackedAreaChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override refits = true;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stacked Area Chart", "stackedarea", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 10; i++)
      this.data.push({
        x: i + 1,
        values: [10, 20, 15].map((base) => Math.round(Math.random() * 40 + base)),
      });
  }

  /** Stacking needs values of one sign. Negative and missing values count as zero. */
  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    return {
      ...base,
      values: this.series.map((_, i) => Math.max(0, Number(base.values[i]) || 0)),
    };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.valueRows(item.values);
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
    const sums = data.map((d: Row) => sumOf(this.unhidden(d.values)));
    const axis = this.valueScale(sums);
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const cum = data.map(() => 0);
    const count = this.series.length;
    for (let s = 0; s < count; s++) {
      if (this.strength(s) === 0) continue;
      const col = PALETTE[s % PALETTE.length];
      const topPts: Point[] = [],
        botPts: Point[] = [];
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const base = cum[i];
        const val = data[i].values[s] * this.presence(s);
        const yTop = PAD.top + h - axis.at(base + val) * h;
        const yBot = PAD.top + h - axis.at(base) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        cum[i] = base + val;
      }
      fillArea(ctx, topPts, botPts, this.wash(col.a, 0.55 * this.strength(s)));
      strokeLine(ctx, topPts, this.pale(col.a, s), this.lineWidth);
    }
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
