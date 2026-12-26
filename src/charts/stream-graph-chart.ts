import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type TooltipRow,
  fillArea,
  maxOf,
  pointAt,
  strokeLine,
} from "../core.ts";

type Row = Record<string, any>;

/** Stacked series around a floating center. Rows: `{ x, values }`. */
export class StreamGraphChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "reveal";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Stream Graph", "streamgraph", { streamable: false, showStats: false, ...options });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = [];
    for (let i = 0; i < 16; i++)
      this.data.push({
        x: i + 1,
        values: [0, 1, 2, 3].map(() => Math.round(Math.random() * 30 + 5)),
      });
  }

  /** Negative and missing values count as zero. */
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
      h = this.h - PAD.top - PAD.bottom - 6;
    const sums = data.map((d: Row) =>
      d.values.reduce((sum: number, v: number, s: number) => sum + v * this.presence(s), 0),
    );
    const maxSum = maxOf(sums) || 1;
    let baselines = sums.map((sum) => -sum / 2);
    const count = this.series.length;
    for (let s2 = 0; s2 < count; s2++) {
      if (this.strength(s2) === 0) continue;
      const col = PALETTE[s2 % PALETTE.length];
      const topPts: Point[] = [],
        botPts: Point[] = [];
      const base = baselines.slice();
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const val = data[i].values[s2] * this.presence(s2);
        const yBot = PAD.top + h / 2 - (base[i] / maxSum) * h;
        const yTop = PAD.top + h / 2 - ((base[i] + val) / maxSum) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        base[i] += val;
      }
      baselines = base;
      fillArea(ctx, topPts, botPts, this.pale(col.a, s2), "smooth");
      // The seam between two layers is a line of the card.
      const seam = Math.max(0.01, this.css.gap / 2);
      strokeLine(ctx, topPts, this.theme.marker, seam, "smooth");
      strokeLine(ctx, botPts, this.theme.marker, seam, "smooth");
    }
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
    }
    this.drawRowLabels(PAD.left, PAD.top + h + 6, w);
  }
}
