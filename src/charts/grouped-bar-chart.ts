import {
  ChartBase,
  type ChartOptions,
  type Entrance,
  type HitResult,
  PALETTE,
  type Scale,
  type TooltipRow,
  barCorners,
  clamp,
  groupedBarLayout,
  roundRect,
  slotAt,
} from "../core.ts";

type Row = Record<string, any>;

/** Several series side by side in each group. Rows: `{ label, values }`. */
export class GroupedBarChart extends ChartBase<Row> {
  protected override picks = "series" as const;
  protected override refits = true;
  protected override zooms = "rows" as const;
  protected override entrance: Entrance = "grow";
  constructor(container: HTMLElement, options?: ChartOptions) {
    super(container, "Grouped Bar", "grouped", {
      maxPts: 6,
      streamable: false,
      showStats: false,
      ...options,
    });
    this.labelMode = "slot";

    this.nameSeries("values");
    this.start();
  }

  override initData(): void {
    this.data = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((label) => ({
      label,
      values: [50, 120, 150, 90].map((base) => Math.round(Math.random() * 100 + base)),
    }));
  }

  private axis(): Scale {
    return this.valueScale(this.rows().flatMap((row) => this.unhidden(row.values ?? [])));
  }

  override tooltipRows(item: Row): TooltipRow[] {
    return this.valueRows(item.values);
  }

  override updateHover(): void {
    const { left, right, top, bottom } = this.pad;
    const w = this.w - left - right;
    const h = this.h - top - bottom;
    const n = this.data.length;
    const count = this.series.length;
    const axis = this.axis();
    const group = groupedBarLayout(w, n, count);
    const alone = groupedBarLayout(w, n, 1);
    this.hoverIdx = slotAt(this.mx, left, w, n);
    this.hit = null;
    if (this.hoverIdx < 0) return;
    const start = left + this.hoverIdx * group.slot;
    const under = clamp(
      Math.floor((this.mx - start - group.pad) / (group.bar + group.innerGap)),
      0,
      count - 1,
    );
    const s = this.hides(under) ? (this.selected?.index ?? under) : under;
    const value = this.rows()[this.hoverIdx].values[s];
    const place = this.groupedBar(s, count, group, alone);
    const x = start + place.x + place.w / 2;
    this.hitSeries("bar", x, 1, () => top + h - axis.inside(value) * h);
    if (this.hit) (this.hit as HitResult<Row>).seriesIndex = s;
  }

  override render(): void {
    const data = this.rows();
    const PAD = this.pad;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.data.length === 0) {
      this.drawEmpty();
      return;
    }
    const w = this.w - PAD.left - PAD.right,
      h = this.h - PAD.top - PAD.bottom;
    const count = this.series.length;
    const axis = this.axis();
    this.drawYAxis(PAD.left, PAD.top, w, h, axis);
    const layout = groupedBarLayout(w, this.data.length, count);
    const alone = groupedBarLayout(w, this.data.length, 1);
    const colors = Array.from({ length: count }, (_, s) => this.pale(PALETTE[s % PALETTE.length].a, s));
    const places = colors.map((_, s) => this.groupedBar(s, count, layout, alone));
    const order: number[] = [];
    this.inOrder(count, (s) => order.push(s));
    for (let i = 0; i < this.data.length; i++) {
      for (const s of order) {
        const { x, w: bar } = places[s];
        const value = data[i].values?.[s];
        const by = PAD.top + h - axis.inside(Math.max(0, value)) * h;
        const bh = PAD.top + h - axis.inside(Math.min(0, value)) * h - by;
        if (!(bh > 0)) continue;
        const bx = PAD.left + i * layout.slot + x;
        ctx.globalAlpha = this.focus(i);
        roundRect(ctx, bx, by, bar, bh, barCorners(bar, bh, this.barRadius, value < 0 ? "down" : "up"));
        ctx.fillStyle = colors[s];
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    this.drawRowLabels(PAD.left, PAD.top + h, w);
  }
}
