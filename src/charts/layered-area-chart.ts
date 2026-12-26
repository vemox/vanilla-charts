import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  PALETTE,
  type Point,
  type Scale,
  type TooltipRow,
  fillArea,
  pointAt,
  strokeLine,
} from "../core.ts";

type Row = Record<string, any>;

/** Series in front of each other, not stacked. Rows: `{ label, values }`. */
export class LayeredAreaChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override refits = true;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "wipe";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Layered Area", "layered", { streamable: false, showStats: false, ...options });

    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => ({
      label,
      values: [
        Math.round(Math.random() * 140 + 330),
        Math.round(Math.random() * 180 + 180),
        Math.round(Math.random() * 160 + 30),
      ],
    }));
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => this.unhidden(row.values ?? [])));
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
    const axis = this.axis();
    const count = this.series.length;
    const base = PAD.top + h - axis.inside(0) * h;
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    // The first series is usually the largest, so it goes to the back.
    this.inOrder(count, (s) => {
      const col = PALETTE[s % PALETTE.length];
      const pts: Point[] = [];
      for (let i = 0; i < this.data.length; i++) {
        const x = PAD.left + (i / (this.data.length - 1)) * w;
        const y = PAD.top + h - axis.at(data[i].values?.[s] ?? 0) * h;
        pts.push({ x: x, y: y });
      }
      fillArea(ctx, pts, base, this.washDown(col.a, PAD.top, PAD.top + h, 0.32 * this.strength(s)));
      strokeLine(ctx, pts, this.pale(col.a, s), this.lineWidth);
    });
    const cursor = this.cursor();
    if (cursor) {
      const x = PAD.left + (cursor.at / (data.length - 1)) * w;
      this.drawCursor(x, PAD.top, PAD.top + h, cursor.alpha);
      for (let s = 0; s < count; s++) {
        const y = this.between(cursor.at, (i) => PAD.top + h - axis.at(data[i].values?.[s] ?? 0) * h);
        this.drawCursorDot(x, y, PALETTE[s % PALETTE.length].a, cursor.alpha * this.strength(s));
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
