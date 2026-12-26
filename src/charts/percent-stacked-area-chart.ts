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

/** Shares over time, always 100%. Rows: `{ label, values }`. */
export class PercentStackedAreaChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "100% Stacked Area", "pctstackedarea", {
      streamable: false,
      showStats: false,
      ...options,
    });
    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"].map((label) => ({
      label,
      values: [0, 1, 2].map(() => Math.round(Math.random() * 40 + 10)),
    }));
  }

  /** Values as shares of the row total. Negative values count as zero. */
  override shape(row: Row, index: number): Row {
    const base = super.shape(row, index);
    const values = this.series.map((_, i) => Math.max(0, Number(base.values[i]) || 0));
    return { ...base, values, total: sumOf(values) };
  }

  override tooltipRows(item: Row): TooltipRow[] {
    const share = (value: number) => Math.round((value / (item.total || 1)) * 100);
    return this.valueRows(item.values, (value) => `${this.fmt(value)} (${share(value)}%)`);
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
    this.drawGrid(PAD.left, PAD.top, w, h);
    this.drawYLabels(PAD.left, PAD.top, h, 100, 5, "", "%");
    this.openWipe({ x: PAD.left, w });
    const cum = data.map(() => 0);
    const count = this.series.length;
    for (let s = 0; s < count; s++) {
      if (this.strength(s) === 0) continue;
      const col = PALETTE[s % PALETTE.length];
      const topPts: Point[] = [],
        botPts: Point[] = [];
      for (let i = 0; i < this.data.length; i++) {
        const total = data[i].total || 1;
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const base = cum[i];
        const fracVal = (data[i].values[s] / total) * 100 * this.presence(s);
        const yTop = PAD.top + h - ((base + fracVal) / 100) * h;
        const yBot = PAD.top + h - (base / 100) * h;
        topPts.push({ x: x, y: yTop });
        botPts.push({ x: x, y: yBot });
        cum[i] = base + fracVal;
      }
      fillArea(ctx, topPts, botPts, this.pale(col.a, s));
      if (s < count - 1) strokeLine(ctx, topPts, this.theme.marker, Math.max(0.01, this.css.gap / 2));
    }
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
